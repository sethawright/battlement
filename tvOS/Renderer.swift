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
    func clip(_ path: [Any])
    func trace(_ path: [Any], _ css: String, _ line: Double, _ cap: String, _ join: String, _ alpha: Double)
    func gradient(_ path: [Any], _ shape: [Any], _ stops: [Any], _ line: Double, _ alpha: Double)
    func measure(_ text: String, _ size: Double, _ face: String) -> Double
    func shape(_ x: Double, _ y: Double, _ w: Double, _ h: Double, _ css: String,
               _ line: Double, _ circle: Bool, _ alpha: Double)
    func blit(_ source: Surface, _ x: Double, _ y: Double, _ w: Double, _ h: Double)
    func label(_ text: String, _ x: Double, _ y: Double, _ size: Double,
               _ maxWidth: Double, _ css: String, _ line: Double, _ align: String,
               _ face: String, _ alpha: Double)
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
        if css.hasPrefix("rgb"), let open = css.firstIndex(of: "(") {
            let parts = css[css.index(after: open)...].dropLast().split(separator: ",")
                .map { CGFloat(Double($0.trimmingCharacters(in: .whitespaces)) ?? 0) }
            channels = parts.prefix(3).map { $0 / 255 } + [parts.count > 3 ? parts[3] : 1]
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
    func clip(_ path: [Any]) {
        context.addPath(outline(path))
        context.clip()
    }

    // Canvas.js sends each path as operation codes followed by their numbers.
    private func outline(_ steps: [Any]) -> CGPath {
        let v = steps.map { CGFloat(($0 as? NSNumber)?.doubleValue ?? 0) }
        let path = CGMutablePath()
        var i = 0
        func point(_ at: Int) -> CGPoint { CGPoint(x: v[i+at], y: v[i+at+1]) }
        let counts = [2,2,4,6,0,4,4,6,7,5]
        while i < v.count, counts.indices.contains(Int(v[i])), i + counts[Int(v[i])] < v.count {
            let code = Int(v[i])
            i += 1
            switch code {
            case 0: path.move(to: point(0))
            case 1: path.addLine(to: point(0))
            case 2: path.isEmpty ? path.move(to: point(0)) : (); path.addQuadCurve(to: point(2), control: point(0))
            case 3: path.isEmpty ? path.move(to: point(0)) : (); path.addCurve(to: point(4), control1: point(0), control2: point(2))
            case 4: if !path.isEmpty { path.closeSubpath() }
            case 5: path.addRect(CGRect(x: v[i], y: v[i+1], width: v[i+2], height: v[i+3]))
            case 6: path.addEllipse(in: CGRect(x: v[i], y: v[i+1], width: v[i+2], height: v[i+3]))
            case 7: path.addArc(center: point(0), radius: max(0,v[i+2]), startAngle: v[i+3], endAngle: v[i+4], clockwise: v[i+5] == 1)
            case 8:
                let turn = CGAffineTransform(translationX: v[i], y: v[i+1]).rotated(by: v[i+4]).scaledBy(x: v[i+2], y: v[i+3])
                if abs(v[i+6]-v[i+5]) >= 2 * .pi {
                    path.addEllipse(in: CGRect(x: -1, y: -1, width: 2, height: 2), transform: turn)
                } else {
                    path.addArc(center: .zero, radius: 1, startAngle: v[i+5], endAngle: v[i+6], clockwise: false, transform: turn)
                }
            default:
                let area = CGRect(x: v[i], y: v[i+1], width: v[i+2], height: v[i+3])
                if area.width > 0 && area.height > 0 {
                    path.addRoundedRect(in: area, cornerWidth: v[i+4], cornerHeight: v[i+4])
                }
            }
            i += counts[code]
        }
        return path
    }

    func trace(_ path: [Any], _ css: String, _ line: Double, _ cap: String, _ join: String, _ alpha: Double) {
        if alpha != 1 { context.setAlpha(alpha) }
        context.addPath(outline(path))
        if line > 0 {
            context.setLineWidth(line)
            context.setLineCap(cap == "round" ? .round : cap == "square" ? .square : .butt)
            context.setLineJoin(join == "round" ? .round : join == "bevel" ? .bevel : .miter)
            context.setStrokeColor(color(css))
            context.strokePath()
        } else {
            context.setFillColor(color(css))
            context.fillPath()
        }
        if alpha != 1 { context.setAlpha(1) }
    }

    func gradient(_ path: [Any], _ shape: [Any], _ stops: [Any], _ line: Double, _ alpha: Double) {
        let at = shape.map { CGFloat(($0 as? NSNumber)?.doubleValue ?? 0) }
        let locations = stride(from: 0, to: stops.count, by: 2).map { CGFloat((stops[$0] as? NSNumber)?.doubleValue ?? 0) }
        let shades = stride(from: 1, to: stops.count, by: 2).map { color(stops[$0] as? String ?? "#000") }
        guard at.count == 4 || at.count == 6,
              let blend = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: shades as CFArray, locations: locations) else { return }
        context.saveGState()
        context.setAlpha(alpha)
        context.addPath(outline(path))
        if line > 0 {
            context.setLineWidth(line)
            context.replacePathWithStrokedPath()
        }
        context.clip()
        let reach: CGGradientDrawingOptions = [.drawsBeforeStartLocation, .drawsAfterEndLocation]
        if at.count == 4 {
            context.drawLinearGradient(blend, start: CGPoint(x: at[0], y: at[1]), end: CGPoint(x: at[2], y: at[3]), options: reach)
        } else {
            context.drawRadialGradient(blend, startCenter: CGPoint(x: at[0], y: at[1]), startRadius: at[2],
                                       endCenter: CGPoint(x: at[3], y: at[4]), endRadius: at[5], options: reach)
        }
        context.restoreGState()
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

    private func typeset(_ text: String, _ size: Double, _ face: String) -> CTLine {
        // Menlo runs wider than the browser's monospace, so match its size.
        let font = face == "sans" ? CTFontCreateWithName("AvenirNext-Heavy" as CFString, size, nil) :
            face == "serif" ? CTFontCreateWithName("Georgia-Bold" as CFString, size, nil) :
            CTFontCreateWithName("Menlo-Bold" as CFString, size * 0.88, nil)
        let attributes: [NSAttributedString.Key:Any] = [
            NSAttributedString.Key(kCTFontAttributeName as String): font,
            NSAttributedString.Key(kCTForegroundColorFromContextAttributeName as String): true
        ]
        return CTLineCreateWithAttributedString(NSAttributedString(string: text, attributes: attributes))
    }

    func measure(_ text: String, _ size: Double, _ face: String) -> Double {
        CTLineGetTypographicBounds(typeset(text,size,face), nil, nil, nil)
    }

    func label(_ text: String, _ x: Double, _ y: Double, _ size: Double,
               _ maxWidth: Double, _ css: String, _ line: Double, _ align: String,
               _ face: String, _ alpha: Double) {
        let glyphs = typeset(text,size,face)
        let width = CTLineGetTypographicBounds(glyphs, nil, nil, nil)
        save()
        translate(x,y)
        scale(maxWidth > 0 && width > maxWidth ? maxWidth/width : 1,-1)
        context.setAlpha(alpha)
        context.textMatrix = .identity
        context.textPosition = CGPoint(x: align == "left" || align == "start" ? 0 : align == "right" || align == "end" ? -width : -width/2, y: 0)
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

    init(resources: URL) throws {
        func source(_ name: String) throws -> String {
            try String(contentsOf: resources.appendingPathComponent(name), encoding: .utf8)
        }
        let context = JSContext()!
        let make: @convention(block) (Int32,Int32) -> Surface = { Surface($0,$1) }
        context.setObject(make, forKeyedSubscript: "makeSurface" as NSString)
        let read: @convention(block) (String) -> String = { name in
            (try? source(name)) ?? "throw Error('Missing " + name + "')"
        }
        context.setObject(read, forKeyedSubscript: "readSource" as NSString)
        // Use only bundled modules. Each painter gets its own lexical scope.
        func module(_ name: String) throws -> String {
            try source(name).components(separatedBy: "\n")
                .filter { !$0.hasPrefix("import ") }.joined(separator: "\n")
                .replacingOccurrences(of: "export ", with: "")
        }
        let rules = try module("rules.js")
        let view = try module("view.js")
        let court = try module("crosscourt.js") + "\n" + module("court-view.js")
        let back = try module("back-view.js")
        let crib = try module("crib-view.js")
        let chess = try module("chess-view.js")
        let sky = try module("sky-view.js")
        let adapter = try source("Canvas.js")
        let modules = try source("Modules.js")
        let program = """
        \(rules)
        ;(() => {
          const { paintBack, backCover } = (() => {
            \(back)
            return {paintBack, backCover}
          })()
          const { paintCrib, cribCover } = (() => {
            \(crib)
            return {paintCrib, cribCover}
          })()
          const { paintChess, chessCover } = (() => {
            \(chess)
            return {paintChess, chessCover}
          })()
          const paintCourt = (() => {
            \(court)
            return paintCourt
          })()
          const { paintSky, skyCover } = (() => {
            \(sky)
            return {paintSky, skyCover}
          })()
          \(view)
          \(adapter)
          \(modules)
          const load = moduleLoader(readSource, document)
          const catalog = load("games.js").games
          const loadGame = kind => load("games/" + kind + "/view.js")
          loadGame.has = kind => !!catalog[kind]?.module
          return render
        })()
        """
        guard let render = context.evaluateScript(program), context.exception == nil else {
            throw DisplayError.message(context.exception?.toString() ?? "Could not load the battlefield.")
        }
        js = context
        draw = render
    }

    func cover(_ kind: String = "") throws -> CGImage {
        let tile = Surface(512,144)
        js.exception = nil
        draw.call(withArguments: [tile, kind])
        guard js.exception == nil, let image = tile.context.makeImage() else {
            throw DisplayError.message(js.exception?.toString() ?? "Could not draw game cover.")
        }
        return image
    }

    func image(_ message: String) throws -> CGImage {
        js.exception = nil
        draw.call(withArguments: [surface, message])
        if let error = js.exception { throw DisplayError.message(error.toString()) }
        guard let image = surface.context.makeImage() else { throw DisplayError.message("Could not draw frame.") }
        return image
    }
}
