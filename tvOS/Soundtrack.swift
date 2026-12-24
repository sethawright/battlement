import AVFoundation
import JavaScriptCore

// Convert the shared score to short mono samples. Reuse waveforms when only
// the accent or beat changes, especially during fast snare rolls.
struct Voice: Decodable {
    let kind: String
    let sample: String?
    let delay, volume: Double
    private let hz, end, length, attack, hold, ratio: Double?

    let music: Bool
    static let rate = 48000.0

    var key: String {
        if let sample { return "foley/" + sample }
        return "\(kind)-\(hz ?? 0)-\(end ?? 0)-\(Int(((length ?? 0)*Self.rate).rounded()))-\(Int(((hold ?? 0)*Self.rate).rounded()))"
    }

    func samples(in resources: URL) throws -> AVAudioPCMBuffer {
        if let sample {
            let file = try AVAudioFile(forReading: resources.appendingPathComponent("kit/foley/\(sample).wav"))
            let format = file.processingFormat
            guard format.sampleRate == Self.rate, format.channelCount == 1,
                  let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(file.length))
            else { throw DisplayError.message("Invalid effect " + sample) }
            try file.read(into: buffer)
            return buffer
        }
        guard let hz, let end, let length, let attack, let hold, let ratio
        else { throw DisplayError.message("Incomplete voice") }
        let format = AVAudioFormat(standardFormatWithSampleRate: Self.rate, channels: 1)!
        let count = AVAudioFrameCount((length*Self.rate).rounded())
        let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: count)!
        buffer.frameLength = count
        let out = buffer.floatChannelData![0]
        let harmonics = [1.0,0.56,0.46,0.24,0.16,0.09,0.05]
        let omega = 2 * Double.pi * hz / Self.rate
        let alpha = sin(omega) / 1.5
        var phase = 0.0, x1 = 0.0, x2 = 0.0, y1 = 0.0, y2 = 0.0
        for i in 0..<Int(count) {
            let t = Double(i) / Self.rate
            let sample: Double
            switch kind {
            case "lowpass", "bandpass":
                let x = Double.random(in: -1...1)
                let input = kind == "lowpass" ? (1-cos(omega))*(x+2*x1+x2)/2 : alpha*(x-x2)
                sample = (input + 2*cos(omega)*y1 - (1-alpha)*y2)/(1+alpha)
                x2=x1; x1=x; y2=y1; y1=sample
            case "triangle": sample = asin(sin(phase))*2 / .pi
            case "brass":
                var sum = 0.0
                for (j,weight) in harmonics.enumerated() { sum += weight*sin(phase*Double(j+1)) }
                sample = sum/1.9
            default: sample = sin(phase)
            }
            phase += omega * pow(end/hz, min(1,t/(length*0.6)))
            let gain: Double
            if t < attack { gain = t/attack }
            else if t < hold { gain = 1+(ratio-1)*(t-attack)/(hold-attack) }
            else { gain = ratio*pow(0.0005,(t-hold)/(length-hold)) }
            out[i] = Float(sample*gain)
        }
        return buffer
    }
}

final class Soundtrack {
    private let score: JSValue
    private let resources: URL
    private let engine = AVAudioEngine()
    private var players: [AVAudioPlayerNode] = []
    private var busyUntil: [Double] = []
    private var cache: [String:AVAudioPCMBuffer] = [:]

    init(resources: URL) throws {
        self.resources = resources
        let js = JSContext()!
        let scripts = try ["rules.js","Score.js","kit/foley.js","audio.js"].map { file in
            try String(contentsOf: resources.appendingPathComponent(file), encoding: .utf8)
                .components(separatedBy: "\n").filter { !$0.hasPrefix("import ") }
                .joined(separator: "\n").replacingOccurrences(of: "export ", with: "")
        }
        let program = scripts[0] + "\n;(()=>{\n" + scripts.dropFirst().joined(separator: "\n") + "\nreturn score})()"
        guard let fn = js.evaluateScript(program), js.exception == nil else {
            throw DisplayError.message(js.exception?.toString() ?? "Score unavailable")
        }
        score = fn
    }

    func voices(_ message: String, at time: Double) throws -> [Voice] {
        let result = score.call(withArguments: [message,time])
        guard let notes = result?.toArray() else { throw DisplayError.message("Invalid score") }
        if notes.isEmpty { return [] }
        return try JSONDecoder().decode([Voice].self, from: JSONSerialization.data(withJSONObject: notes))
    }

    private func start() throws {
        #if os(tvOS)
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.playback)
        try session.setActive(true)
        #endif
        if players.isEmpty {
            let format = AVAudioFormat(standardFormatWithSampleRate: Voice.rate, channels: 1)!
            for _ in 0..<32 {
                let player = AVAudioPlayerNode()
                engine.attach(player)
                engine.connect(player, to: engine.mainMixerNode, format: format)
                players.append(player)
                busyUntil.append(0)
            }
            engine.mainMixerNode.outputVolume = 0.56
        }
        #if os(macOS)
        // The macOS test harness renders offline without opening the speakers.
        try engine.enableManualRenderingMode(.offline, format: AVAudioFormat(
            standardFormatWithSampleRate: Voice.rate, channels: 2)!, maximumFrameCount: 4096)
        #endif
        try engine.start()
    }

    func update(_ message: String, music: Bool, effects: Bool) throws {
        let now = ProcessInfo.processInfo.systemUptime
        let notes = try voices(message, at: now)
        guard !notes.isEmpty else { return }
        guard music || effects else { return }
        if !engine.isRunning { try start() }
        for note in notes where note.music ? music : effects {
            guard let i = busyUntil.firstIndex(where: { $0 <= now }) else { continue }
            let buffer = try cache[note.key] ?? note.samples(in: resources)
            cache[note.key] = buffer
            let player = players[i]
            player.stop()
            player.volume = Float(note.volume)
            player.scheduleBuffer(buffer, at: nil)
            let delay = max(0, note.delay - (ProcessInfo.processInfo.systemUptime - now))
            #if os(macOS)
            player.play(at: AVAudioTime(sampleTime: engine.manualRenderingSampleTime + Int64(delay*Voice.rate), atRate: Voice.rate))
            #else
            player.play(at: AVAudioTime(hostTime: mach_absolute_time() + AVAudioTime.hostTime(forSeconds: delay + 0.01)))
            #endif
            busyUntil[i] = now + delay + Double(buffer.frameLength)/Voice.rate + 0.05
        }
    }

    #if os(macOS)
    func testPeak() throws -> Float {
        guard engine.isRunning else { return 0 }
        let buffer = AVAudioPCMBuffer(pcmFormat: engine.manualRenderingFormat, frameCapacity: 4096)!
        var peak: Float = 0
        for _ in 0..<8 {
            let status = try engine.renderOffline(4096, to: buffer)
            if status == .cannotDoInCurrentContext { continue }
            precondition(status == .success)
            for i in 0..<Int(buffer.frameLength) {
                peak = max(peak,abs(buffer.floatChannelData![0][i]))
            }
        }
        return peak
    }
    #endif

    func stop() {
        for player in players { player.stop() }
        engine.stop()
        busyUntil = players.map { _ in 0 }
    }
}

// A slow audio session, mixer startup or sample cache miss must never delay
// the next socket read or frame. Discard stale cues if playback falls behind.
final class GameAudio {
    private struct Frame: Sendable {
        let message: String?
        let music, effects: Bool
    }
    private let input: AsyncStream<Frame>.Continuation
    private let worker: Task<Void, Never>

    init(resources: URL) {
        let (frames, continuation) = AsyncStream<Frame>.makeStream(bufferingPolicy: .bufferingNewest(1))
        input = continuation
        worker = Task.detached(priority: .utility) {
            var track: Soundtrack?
            defer { track?.stop() }
            do {
                for await frame in frames {
                    if Task.isCancelled { break }
                    guard let message = frame.message, frame.music || frame.effects else {
                        track?.stop()
                        track = nil
                        continue
                    }
                    if track == nil { track = try Soundtrack(resources: resources) }
                    try track?.update(message, music: frame.music, effects: frame.effects)
                    #if os(macOS)
                    _ = try track?.testPeak()
                    #endif
                }
            } catch {
                NSLog("Game audio unavailable: %@", error.localizedDescription)
            }
        }
    }

    func submit(_ message: String?, music: Bool, effects: Bool) {
        input.yield(Frame(message: message, music: music, effects: effects))
    }

    func stop() {
        input.finish()
        worker.cancel()
    }

    deinit { stop() }
}
