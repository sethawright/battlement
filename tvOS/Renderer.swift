import CoreGraphics
import CoreText
import Foundation
import JavaScriptCore

@objc private protocol Drawing: JSExport {
    func save()
    func restore()
    func translate(_ x: Double, _ y: Double)
    func rotate(_ angle: Double)
    func scale(_ x: Double, _ y: Double)
    func clip(_ x: Double, _ y: Double, _ w: Double, _ h: Double)
    func shape(_ x: Double, _ y: Double, _ w: Double, _ h: Double, _ css: String,
               _ line: Double, _ circle: Bool, _ alpha: Double)
    func blit(_ source: Surface, _ x: Double, _ y: Double, _ w: Double, _ h: Double)
    func label(_ text: String, _ x: Double, _ y: Double, _ size: Double,
               _ maxWidth: Double, _ css: String, _ line: Double)
}

private final class Surface: NSObject, Drawing {
    let context: CGContext
    private var colors: [String: CGColor] = [:]

    init(_ width: Int32, _ height: Int32) {
        context = CGContext(data: nil, width: Int(width), height: Int(height),
                            bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(),
                            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
        context.translateBy(x: 0, y: CGFloat(height))
        context.scaleBy(x: 1, y: -1)
        context.interpolationQuality = .none
    }

    private func color(_ css: String) -> CGColor {
        if let known = colors[css] { return known }
        let channels: [CGFloat]
        if css.hasPrefix("rgb(") {
            channels = css.dropFirst(4).dropLast().split(separator: ",").map { CGFloat(Int($0) ?? 0) / 255 } + [1]
        } else {
            var hex = css == "white" ? "ffffff" : String(css.dropFirst())
            if hex.count <= 4 { hex = hex.map { "\($0)\($0)" }.joined() }
            if hex.count == 6 { hex += "ff" }
            let rgba = UInt32(hex, radix: 16) ?? 0
            channels = [24,16,8,0].map { CGFloat((rgba >> $0) & 255) / 255 }
        }
        let value = CGColor(red: channels[0], green: channels[1], blue: channels[2], alpha: channels[3])
        colors[css] = value
        return value
    }

    func save() { context.saveGState() }
    func restore() { context.restoreGState() }
    func translate(_ x: Double, _ y: Double) { context.translateBy(x: x, y: y) }
    func scale(_ x: Double, _ y: Double) { context.scaleBy(x: x, y: y) }
    func rotate(_ angle: Double) { context.rotate(by: angle) }
    func clip(_ x: Double, _ y: Double, _ w: Double, _ h: Double) {
        context.clip(to: CGRect(x: x, y: y, width: w, height: h))
    }

    func shape(_ x: Double, _ y: Double, _ w: Double, _ h: Double, _ css: String,
               _ line: Double, _ circle: Bool, _ alpha: Double) {
        let area = CGRect(x: x, y: y, width: w, height: h)
        if alpha != 1 { context.setAlpha(alpha) }
        if line > 0 {
            context.setLineWidth(line)
            context.setStrokeColor(color(css))
            if circle { context.strokeEllipse(in: area) } else { context.stroke(area) }
        } else {
            context.setFillColor(color(css))
            if circle { context.fillEllipse(in: area) } else { context.fill(area) }
        }
        if alpha != 1 { context.setAlpha(1) }
    }

    func blit(_ source: Surface, _ x: Double, _ y: Double, _ w: Double, _ h: Double) {
        guard let image = source.context.makeImage() else { return }
        save()
        translate(x,y+h)
        scale(1,-1)
        context.draw(image, in: CGRect(x: 0, y: 0, width: w, height: h))
        restore()
    }

    func label(_ text: String, _ x: Double, _ y: Double, _ size: Double,
               _ maxWidth: Double, _ css: String, _ line: Double) {
        let font = CTFontCreateWithName("Menlo-Bold" as CFString, size * 0.88, nil)
        let attributes: [NSAttributedString.Key:Any] = [
            NSAttributedString.Key(kCTFontAttributeName as String): font,
            NSAttributedString.Key(kCTForegroundColorFromContextAttributeName as String): true
        ]
        let glyphs = CTLineCreateWithAttributedString(NSAttributedString(string: text, attributes: attributes))
        let width = CTLineGetTypographicBounds(glyphs, nil, nil, nil)
        save()
        translate(x,y)
        scale(maxWidth > 0 && width > maxWidth ? maxWidth/width : 1,-1)
        context.textMatrix = .identity
        context.textPosition = CGPoint(x: -width/2, y: 0)
        context.setFillColor(color(css))
        context.setStrokeColor(color(css))
        context.setTextDrawingMode(line > 0 ? .stroke : .fill)
        if line > 0 { context.setLineWidth(line) }
        CTLineDraw(glyphs, context)
        restore()
    }
}

enum DisplayError: LocalizedError {
    case message(String)
    var errorDescription: String? {
        switch self { case .message(let reason): return reason }
    }
}

// Kept off the main thread. JavaScriptCore retains the cached landscape and
// battle bitmap across server frames, just as the browser does.
actor Renderer {
    private let js: JSContext
    private let surface = Surface(1296,720)
    private let draw: JSValue
    private let resources: URL
    private var soundtrack: Soundtrack?
    private var audioFailed = false

    func silence() {
        soundtrack?.stop()
        soundtrack = nil
        audioFailed = false
    }

    func audio(_ frame: String?, music: Bool, effects: Bool) {
        #if os(tvOS)
        guard let frame, music || effects else { silence(); return }
        guard !audioFailed, !Task.isCancelled else { return }
        do {
            if soundtrack == nil { soundtrack = try Soundtrack(resources: resources) }
            try soundtrack?.update(frame, music: music, effects: effects)
        } catch {
            silence()
            audioFailed = true
            NSLog("Game audio unavailable: %@", error.localizedDescription)
        }
        #endif
    }

    init(resources: URL) throws {
        self.resources = resources
        func source(_ name: String) throws -> String {
            try String(contentsOf: resources.appendingPathComponent(name), encoding: .utf8)
        }
        let context = JSContext()!
        let make: @convention(block) (Int32,Int32) -> Surface = { Surface($0,$1) }
        context.setObject(make, forKeyedSubscript: "makeSurface" as NSString)
        // Load the two ES modules as scripts in separate scopes. The TV
        // supplies a canvas directly, bypassing the browser's Phaser setup.
        let rules = try source("rules.js").replacingOccurrences(of: "export ", with: "")
        let view = try source("view.js").components(separatedBy: "\n")
            .filter { !$0.hasPrefix("import ") }.joined(separator: "\n")
            .replacingOccurrences(of: "export ", with: "")
        let adapter = try source("Canvas.js")
        let program = "\(rules)\n;(() => {\n\(view)\n\(adapter)\nreturn render\n})()"
        guard let render = context.evaluateScript(program), context.exception == nil else {
            throw DisplayError.message(context.exception?.toString() ?? "Could not load the battlefield.")
        }
        js = context
        draw = render
    }

    func image(_ message: String) throws -> CGImage {
        js.exception = nil
        draw.call(withArguments: [surface, message])
        if let error = js.exception { throw DisplayError.message(error.toString()) }
        guard let image = surface.context.makeImage() else { throw DisplayError.message("Could not draw frame.") }
        return image
    }
}
