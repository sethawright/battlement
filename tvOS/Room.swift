import Combine
import Foundation
import CoreGraphics
import JavaScriptCore

// The catalog is games.js, shared with the server and the browser picker.
struct ArcadeGame: Decodable, Hashable, Identifiable {
    let id, title, category, players, tip: String
    let min, capacity: Int
    let bots, module: Bool

    struct Category: Decodable, Identifiable {
        let id, title: String
    }
    private struct Catalog: Decodable {
        let games: [ArcadeGame]
        let categories: [Category]
    }
    private static let catalog: Catalog = {
        do {
            let context = JSContext()!
            let read: @convention(block) (String) -> String = { name in
                (try? String(contentsOf: Bundle.main.resourceURL!.appendingPathComponent(name), encoding: .utf8)) ?? ""
            }
            context.setObject(read, forKeyedSubscript: "readSource" as NSString)
            let json = context.evaluateScript(read("Modules.js") + """
            ;(() => {
              const {games,categories} = moduleLoader(readSource)('games.js')
              return JSON.stringify({categories, games: Object.entries(games).map(([id,g]) => ({id, title: g.title,
                category: g.category, players: g.players, tip: g.tip ?? '', min: g.min ?? 2, capacity: g.seats,
                bots: g.bots !== false, module: !!g.module}))})
            })()
            """)?.toString() ?? ""
            return try JSONDecoder().decode(Catalog.self, from: Data(json.utf8))
        } catch {
            fatalError("The bundled game catalog is missing or damaged: \(error)")
        }
    }()
    static var all: [ArcadeGame] { catalog.games }
    static var categories: [Category] { catalog.categories.filter { c in all.contains { $0.category == c.id } } }
    static func named(_ id: String) -> ArcadeGame? { all.first { $0.id == id } }
    static let battlement = named("battlement")!, crosscourt = named("crosscourt")!, skytilt = named("skytilt")!
    static let chess = named("chess")!, cribbage = named("cribbage")!, backgammon = named("backgammon")!
}

struct Snapshot: Decodable {
    struct Player: Decodable, Identifiable {
        let id: Int
        let name: String
        let ready, online: Bool
        let bot: Bool?
    }

    struct Game: Decodable {
        struct Board: Decodable, Identifiable {
            let id, score, hits: Int
            let at: Int?
            let name: String
            let out: Bool
            let locked, offer: Bool?
            let slots: Int?
            let safe: [Int]
            func detail(_ phase: String) -> String {
                if out { return "Out" }
                switch phase {
                case "choose": return locked == true ? "Locked" : "Picking"
                case "arm": return "\(slots ?? 0) to place"
                case "battle": return "\(hits) hits"
                case "repair", "last": return safe.isEmpty ? "Exposed" : "\(safe.count) safe"
                case "tally" where offer == true: return "Continue?"
                default: return ""
                }
            }
        }
        let status: String?
        let phase: String
        struct Paddle: Decodable {
            let id, lives: Int
            let position: Double
        }
        struct Rider: Decodable {
            let id, score: Int
            let x, y: Double
        }
        let riders: [Rider]?
        let paddles: [Paddle]?
        let rally: Int?
        let round, rounds: Int?
        let until: Double?
        let fireAt: Double?
        let boards: [Board]?

        private enum Keys: String, CodingKey {
            case status, phase, riders, paddles, rally, round, rounds, until, fireAt, boards
        }
        // A module may use these names for its own shapes, which only its
        // painter reads. Ignore what does not match.
        init(from decoder: Decoder) throws {
            let c = try decoder.container(keyedBy: Keys.self)
            phase = try c.decode(String.self, forKey: .phase)
            status = try? c.decode(String.self, forKey: .status)
            riders = try? c.decode([Rider].self, forKey: .riders)
            paddles = try? c.decode([Paddle].self, forKey: .paddles)
            rally = try? c.decode(Int.self, forKey: .rally)
            round = try? c.decode(Int.self, forKey: .round)
            rounds = try? c.decode(Int.self, forKey: .rounds)
            until = try? c.decode(Double.self, forKey: .until)
            fireAt = try? c.decode(Double.self, forKey: .fireAt)
            boards = try? c.decode([Board].self, forKey: .boards)
        }

        func heading(now: Double) -> String {
            if let status { return status }
            if phase == "launch" { return "Get ready" }
            if phase == "flight" { return "Bout \(round ?? 1)" }
            if phase == "point" { return "Point" }
            if phase == "rally" { return "Rally \(rally ?? 0)" }
            if phase == "serve" { return "Get ready" }
            if phase == "battle" && now < (fireAt ?? 0) { return "Take aim" }
            if phase == "battle" && round == rounds { return "Final battle" }
            return ["choose":"Choose a keep", "arm":"Place cannons", "battle":"Bombard",
                    "settle":"Cease fire", "repair":"Rebuild", "last":"Last piece",
                    "retry":"Rebuild again", "tally":"Tally", "results":"Final standings"][phase] ?? phase
        }
        func clock(now: Double) -> String {
            guard !["results","rally","point","flight"].contains(phase), let end = until else { return "" }
            let deadline = phase == "battle" && now < (fireAt ?? 0) ? fireAt ?? end : end
            return "\(Int(ceil(max(0, deadline-now)/1000)))s"
        }
    }

    let manual: Bool?
    private let kindID: String?
    var kind: ArcadeGame? { kindID.flatMap(ArcadeGame.named) }
    private enum CodingKeys: String, CodingKey {
        case manual, kindID = "kind", code, now, rounds, leader, players, game
    }
    let code: String
    let now: Double
    let rounds: Int
    let leader: Int?
    let players: [Player]

    var replayHint: String {
        guard let captain = players.first(where: { $0.id == leader }) else {
            return "Reconnect a controller or press Play/Pause for a new room."
        }
        if players.contains(where: { !$0.online }) {
            return "\(captain.name), select Return to lobby to change players."
        }
        let waiting = players.filter { !$0.ready && $0.bot != true }
        if waiting.isEmpty || players.allSatisfy({ $0.id == leader || $0.bot == true }) {
            return "\(captain.name), select Rematch on your controller or press Space."
        }
        return waiting.map { $0.name }.joined(separator: ", ") + " — select Ready to play again."
    }
    let game: Game?
}

@MainActor final class Room: ObservableObject {
    @Published private(set) var snapshot: Snapshot?
    @Published private(set) var image: CGImage?
    @Published private(set) var status = "Connecting…"
    @Published private(set) var address = ""
    @Published private(set) var lastRoom: String?
    @Published private(set) var paused = true
    var music = true
    var effects = true
    private var selected: ArcadeGame?
    private var code: String?
    private var audio: GameAudio?

    static func roomCode(_ input: String) -> String? {
        let value = input.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        guard value.count == 4, value.allSatisfy({ "ABCDEFGHJKLMNPQRSTUVWXYZ".contains($0) }) else { return nil }
        return value
    }

    func leave() {
        selected = nil
        stop()
        paused = true
        snapshot = nil
        image = nil
        code = nil
        status = "Choose a room"
    }

    private var connection: URLSessionWebSocketTask?
    private var loop: Task<Void,Never>?
    private let resources: URL

    init(resources: URL = Bundle.main.resourceURL!) {
        self.resources = resources
    }

    static func endpoint(_ address: String) -> URL? {
        let host = address.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !host.isEmpty, !host.contains("/"), !host.contains("@"),
              !host.contains("?"), !host.contains("#"),
              let parts = URLComponents(string:"ws://" + host),
              let name = parts.host, !name.isEmpty, let port = parts.port,
              (1...65535).contains(port) else { return nil }
        return parts.url
    }

    func stop() {
        loop?.cancel()
        audio?.stop()
        audio = nil
        connection?.cancel(with: .goingAway, reason: nil)
        connection = nil
    }

    func connect(to host: String, creating: ArcadeGame? = nil, joining: String? = nil) {
        stop()
        paused = false
        if address != host { lastRoom = nil }
        if let creating { selected = creating; code = nil }
        if address != host { code = nil }
        if let joining { code = joining }
        guard code != nil || selected != nil else { leave(); return }
        address = host
        status = "Connecting…"
        snapshot = nil
        image = nil
        guard let url = Self.endpoint(host) else {
            status = "Enter the game server as hostname:port."
            return
        }
        loop = Task {
            do {
                while !Task.isCancelled {
                    let renderer = try Renderer(resources: resources)
                    let playback = GameAudio(resources: resources)
                    audio = playback
                    let socket = URLSession.shared.webSocketTask(with: url)
                    socket.maximumMessageSize = 512 * 1024
                    connection = socket
                    socket.resume()
                    do {
                        try await watch(socket, renderer)
                    } catch {
                        guard !Task.isCancelled else { return }
                        status = "Waiting for \(host) · Retrying…"
                    }
                    playback.stop()
                    socket.cancel(with: .goingAway, reason: nil)
                    if paused { return }
                    try await Task.sleep(for: .seconds(2))
                }
            } catch {
                if !Task.isCancelled { status = error.localizedDescription }
            }
        }
    }

    private func watch(_ socket: URLSessionWebSocketTask, _ renderer: Renderer) async throws {
        let request: [String:String]
        if let code { request = ["type":"join", "code":code] }
        else if let selected { request = ["type":"create", "kind":selected.id] }
        else { return }
        let payload = try JSONEncoder().encode(request)
        try await socket.send(.string(String(decoding: payload, as: UTF8.self)))
        // The server sends complete snapshots. Keep reading while the painter
        // is busy so a slow frame cannot build up a queue of stale positions.
        let (messages, continuation) = AsyncThrowingStream<String, Error>
            .makeStream(bufferingPolicy: .bufferingNewest(1))
        let reader = Task.detached {
            do {
                while !Task.isCancelled {
                    if case .string(let text) = try await socket.receive() {
                        continuation.yield(text)
                    }
                }
                continuation.finish()
            } catch {
                continuation.finish(throwing: error)
            }
        }
        defer { reader.cancel() }
        for try await text in messages {
            try Task.checkCancellation()
            let data = Data(text.utf8)
            if let notice = try? JSONDecoder().decode([String:String].self, from: data) {
                if let error = notice["error"] {
                    paused = true
                    snapshot = nil
                    image = nil
                    code = nil
                    status = error
                    return
                }
                continue // Initial server IP announcement
            }
            let frame = try JSONDecoder().decode(Snapshot.self, from: data)
            if frame.kind == nil { throw DisplayError.message("Update this app to show the game in room \(frame.code).") }
            let next = frame.game == nil ? nil : try await renderer.image(text)
            try Task.checkCancellation()
            audio?.submit(frame.game == nil ? nil : text, music: music, effects: effects)
            selected = frame.kind ?? .battlement
            if lastRoom != frame.code { lastRoom = frame.code }
            code = frame.code
            image = next
            snapshot = frame
            if !status.isEmpty { status = "" }
        }
    }
}
