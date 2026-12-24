import Foundation
import ImageIO

@main struct RenderTest {
    static func save(_ image: CGImage, _ name: String) {
        let file = URL(fileURLWithPath: CommandLine.arguments[2] + "/" + name + ".png")
        let destination = CGImageDestinationCreateWithURL(file as CFURL, "public.png" as CFString, 1, nil)!
        CGImageDestinationAddImage(destination, image, nil)
        precondition(CGImageDestinationFinalize(destination))
    }
    static func main() async throws {
        let renderer = try Renderer(resources: URL(fileURLWithPath: CommandLine.arguments[1]))
        let audio = try Soundtrack(resources: URL(fileURLWithPath: CommandLine.arguments[1]))
        let only = CommandLine.arguments.count > 3 ? CommandLine.arguments[3] : ""
        let tile = try await renderer.cover(only)
        save(tile, "cover")
        precondition(tile.width == 512 && tile.height == 144)
        if only.isEmpty {
            // A sample is an effect even with the original music bus on.
            let kick = #"{"kind":"soccer","game":{"cue":{"id":9,"sound":"kick"}}}"#
            for enabled in [true,false] {
                let mix = try Soundtrack(resources: URL(fileURLWithPath: CommandLine.arguments[1]))
                try mix.update(kick, music: !enabled, effects: enabled)
                let peak = try mix.testPeak()
                print("Sample effects", enabled, "peak", peak)
                precondition(enabled ? peak > 0.001 && peak < 1 : peak == 0)
                let repeatVoices = try mix.voices(kick, at: 1)
                precondition(repeatVoices.isEmpty)
                mix.stop()
            }
        }
        var tested = Set<String>()
        var count = 0
        while let line = readLine() {
            if count == 0 && only.isEmpty {
                for (music,effects) in [(true,false),(false,true),(true,true),(false,false)] {
                    let mix = try Soundtrack(resources: URL(fileURLWithPath: CommandLine.arguments[1]))
                    try mix.update(line, music: music, effects: effects)
                    let peak = try mix.testPeak()
                    print("Music", music, "effects", effects, "peak", peak)
                    precondition(music || effects ? peak > 0.001 && peak < 1 : peak == 0)
                    mix.stop()
                }
            }
            let voices = try audio.voices(line, at: Double(count))
            for voice in voices where tested.insert(voice.key).inserted {
                let buffer = try voice.samples(in: URL(fileURLWithPath: CommandLine.arguments[1]))
                let data = UnsafeBufferPointer(start: buffer.floatChannelData![0], count: Int(buffer.frameLength))
                precondition(data.allSatisfy { $0.isFinite } && data.contains { abs($0) > 0.01 })
            }
            let start = Date()
            let image = try await renderer.image(line)
            precondition(image.width == 1296 && image.height == 720)
            save(image, "\(count)")
            print(count, Int(-start.timeIntervalSinceNow * 1000), "ms")
            count += 1
        }
        print("Verified",tested.count,"distinct non-silent sounds")
        precondition(only.isEmpty ? tested.count > 10 && count > 30 : count > 0)
    }
}
