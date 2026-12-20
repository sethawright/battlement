import Foundation
import ImageIO

@main struct RenderTest {
    static func main() async throws {
        let renderer = try Renderer(resources: URL(fileURLWithPath: CommandLine.arguments[1]))
        var count = 0
        while let line = readLine() {
            let start = Date()
            let image = try await renderer.image(line)
            precondition(image.width == 1296 && image.height == 720)
            if let destination = CGImageDestinationCreateWithURL(
                URL(fileURLWithPath: CommandLine.arguments[2] + "/\(count).png") as CFURL,
                "public.png" as CFString, 1, nil) {
                CGImageDestinationAddImage(destination, image, nil)
                precondition(CGImageDestinationFinalize(destination))
            }
            print(count, Int(-start.timeIntervalSinceNow * 1000), "ms")
            count += 1
        }
        precondition(count > 30)
    }
}
