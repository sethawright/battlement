import Foundation

@main struct ConnectTest {
    @MainActor static func main() async throws {
        let host = CommandLine.arguments[1]
        let client = Room(resources: URL(fileURLWithPath: CommandLine.arguments[2]))
        defer { client.stop() }
        client.connect(to: host)
        precondition(client.paused && client.snapshot == nil)
        client.connect(to: host, creating: .battlement)
        func waitFor(_ test: () -> Bool) async throws {
            for _ in 0..<150 {
                if test() { return }
                try await Task.sleep(for: .milliseconds(80))
            }
            throw DisplayError.message("Timeout: " + client.status)
        }
        try await waitFor { client.snapshot != nil }
        let code = client.snapshot!.code
        let pad = URLSession.shared.webSocketTask(with: Room.endpoint(host)!)
        defer { pad.cancel(with: .goingAway, reason: nil) }
        pad.resume()
        for text in [#"{"type":"join","play":true,"code":"\#(code)","name":"Demo"}"#,
                     #"{"type":"bot"}"#, #"{"type":"ready"}"#, #"{"type":"start"}"#] {
            try await pad.send(.string(text))
        }
        try await waitFor { client.image != nil && client.snapshot?.players.count == 2 }
        print("Created a room, joined by controller, added bot, started and rendered a match.")
        client.connect(to: host)
        try await waitFor { client.image != nil && client.snapshot?.code == code }
        print("Rejoined the same room.")
        precondition(Room.roomCode(" abcd ") == "ABCD")
        precondition(Room.roomCode("A1CD") == nil && Room.roomCode("ABCDE") == nil)
        client.leave()
        precondition(client.paused && client.snapshot == nil && client.lastRoom == code)
        client.connect(to: host, joining: "XXXXXX")
        try await waitFor { client.paused && client.status.contains("Room not found") }
        precondition(client.lastRoom == code)
        client.connect(to: host, creating: .battlement)
        try await waitFor { client.snapshot != nil && client.snapshot?.code != code }
        precondition(client.snapshot?.players.isEmpty == true)
        client.connect(to: host, joining: code)
        try await waitFor { client.snapshot?.code == code && client.image != nil }
        precondition(client.snapshot?.players.count == 2)
        print("Left, handled missing room, created another room and returned to the original match.")
        try await pad.send(.string(#"{"type":"confirm","phase":"choose","round":1}"#))
        try await waitFor { client.snapshot?.game?.phase == "arm" }
        for tile in [196,197,198,199,200,201] {
            let start = Date()
            try await pad.send(.string(#"{"type":"aim","phase":"arm","round":1,"at":\#(tile)}"#))
            try await waitFor { client.snapshot?.game?.boards?.first?.at == tile }
            print("Movement reached display", tile, Int(-start.timeIntervalSinceNow * 1000), "ms")
        }
        client.leave()
        client.connect(to: host, creating: .crosscourt)
        try await waitFor { client.snapshot?.kind == .crosscourt }
        let court = client.snapshot!.code
        let slider = URLSession.shared.webSocketTask(with: Room.endpoint(host)!)
        defer { slider.cancel(with: .goingAway, reason: nil) }
        slider.resume()
        try await slider.send(.string(#"{"type":"join","play":true,"code":"\#(court)"}"#))
        for command in ["bot","bot","bot","ready","start"] {
            try await slider.send(.string(#"{"type":"\#(command)"}"#))
        }
        try await waitFor { client.snapshot?.game?.paddles?.count == 4 && client.image != nil }
        try await slider.send(.string(#"{"type":"paddle","position":0.8}"#))
        try await waitFor { (client.snapshot?.game?.paddles?.first?.position ?? 0) > 175 }
        try await waitFor { client.snapshot?.game?.phase == "rally" }
        client.connect(to: host)
        try await waitFor { client.snapshot?.code == court && client.snapshot?.kind == .crosscourt && client.image != nil }
        print("Crosscourt with three bots: verified paddle movement, live rally, rendering and reconnection.")
        client.leave()
        client.connect(to: host, creating: .skytilt)
        try await waitFor { client.snapshot?.kind == .skytilt }
        let duel = client.snapshot!.code
        let pilot = URLSession.shared.webSocketTask(with: Room.endpoint(host)!)
        defer { pilot.cancel(with: .goingAway, reason: nil) }
        pilot.resume()
        try await pilot.send(.string(#"{"type":"join","play":true,"code":"\#(duel)"}"#))
        for command in ["bot","bot","bot","ready","start"] {
            try await pilot.send(.string(#"{"type":"\#(command)"}"#))
        }
        try await waitFor { client.snapshot?.game?.phase == "flight" && client.image != nil }
        try await pilot.send(.string(#"{"type":"fly","round":1,"steer":1,"flap":true}"#))
        try await waitFor {
            guard let riders = client.snapshot?.game?.riders, riders.count == 4 else { return false }
            return riders[0].x > 169 && riders[0].y < 455
        }
        client.connect(to: host)
        try await waitFor { client.snapshot?.code == duel && client.snapshot?.kind == .skytilt && client.image != nil }
        print("Skytilt: verified simultaneous steering and lift, rendering and reconnection.")
        client.leave()
        client.connect(to: host, creating: .chess)
        try await waitFor { client.snapshot?.kind == .chess }
        let chess = client.snapshot!.code
        let white = URLSession.shared.webSocketTask(with: Room.endpoint(host)!)
        let black = URLSession.shared.webSocketTask(with: Room.endpoint(host)!)
        defer {
            white.cancel(with: .goingAway, reason: nil)
            black.cancel(with: .goingAway, reason: nil)
        }
        for player in [white, black] {
            player.resume()
            try await player.send(.string(#"{"type":"join","play":true,"code":"\#(chess)"}"#))
            try await player.send(.string(#"{"type":"ready"}"#))
            try await waitFor { client.snapshot?.players.filter(\.ready).count == (player === white ? 1 : 2) }
        }
        try await white.send(.string(#"{"type":"start"}"#))
        try await waitFor { client.snapshot?.game?.status == "White to move" && client.image != nil }
        try await white.send(.string(#"{"type":"move","move":"e2e4"}"#))
        try await waitFor { client.snapshot?.game?.status == "Black to move" }
        client.connect(to: host)
        try await waitFor { client.snapshot?.game?.status == "Black to move" && client.image != nil }
        print("Chess verified two controllers, rendering, move and reconnection.")
        for kind in [ArcadeGame.cribbage, .backgammon] + ArcadeGame.all.filter(\.module) {
            client.leave()
            client.connect(to: host, creating: kind)
            try await waitFor { client.snapshot?.kind == kind }
            let room = client.snapshot!.code
            // Social games need every seat filled by a person. Others need one and some bots.
            let humans = kind.bots ? 1 : kind.min
            let bots = kind.bots ? max(kind.min, 2) - 1 : 0
            var controllers: [URLSessionWebSocketTask] = []
            defer { controllers.forEach { $0.cancel(with: .goingAway, reason: nil) } }
            for number in 1...humans {
                let controller = URLSession.shared.webSocketTask(with: Room.endpoint(host)!)
                controllers.append(controller)
                controller.resume()
                try await controller.send(.string(#"{"type":"join","play":true,"code":"\#(room)"}"#))
                try await controller.send(.string(#"{"type":"ready"}"#))
                try await waitFor { client.snapshot?.players.filter(\.ready).count == number }
            }
            for command in Array(repeating: "bot", count: bots) + ["start"] {
                try await controllers[0].send(.string(#"{"type":"\#(command)"}"#))
            }
            try await waitFor { client.image != nil && client.snapshot?.game?.status != nil }
            client.connect(to: host)
            try await waitFor { client.snapshot?.code == room && client.image != nil }
            print("\(kind.title) verified \(humans) controllers, \(bots) bots, rendering and reconnection.")
        }
    }
}
