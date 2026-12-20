import Foundation

@main struct ConnectTest {
    @MainActor static func main() async throws {
        let host = CommandLine.arguments[1]
        let client = Room(resources: URL(fileURLWithPath: CommandLine.arguments[2]))
        defer { client.stop() }
        client.connect(to: host)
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
    }
}
