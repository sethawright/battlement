import XCTest

// Drives the picker with the Siri Remote. Start a game server first and pass
// its address: TEST_RUNNER_SERVER=127.0.0.1:3390 xcodebuild test …
final class RemoteTest: XCTestCase {
    @MainActor func testBackDuringFlight() async throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        let server = ProcessInfo.processInfo.environment["SERVER"] ?? "127.0.0.1:3390"
        app.launchArguments = ["-server", server]
        app.launch()
        let remote = XCUIRemote.shared
        let tile = app.buttons["Skytilt, 2–4 players"]
        XCTAssertTrue(tile.waitForExistence(timeout: 15))
        remote.press(.right)
        XCTAssertTrue(tile.hasFocus)
        remote.press(.select)
        let lobby = app.staticTexts["roomCode"]
        XCTAssertTrue(lobby.waitForExistence(timeout: 10))
        let code = lobby.label
        let phone = URLSession.shared.webSocketTask(with: URL(string: "ws://" + server)!)
        defer { phone.cancel(with: .goingAway, reason: nil) }
        phone.resume()
        for text in [#"{"type":"join","play":true,"code":"\#(code)"}"#,
                     #"{"type":"bot"}"#, #"{"type":"ready"}"#, #"{"type":"start"}"#] {
            try await phone.send(.string(text))
        }
        let surface = app.descendants(matching: .any)["gameSurface"]
        XCTAssertTrue(surface.waitForExistence(timeout: 10))
        XCTAssertEqual(surface.frame.width, app.frame.width, accuracy: 2)
        XCTAssertEqual(surface.frame.height, app.frame.height, accuracy: 2)
        remote.press(.menu)
        XCTAssertTrue(tile.waitForExistence(timeout: 5))
        XCTAssertTrue(tile.hasFocus)
    }

    @MainActor func testEveryGameIsReachable() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        let server = ProcessInfo.processInfo.environment["SERVER"] ?? "127.0.0.1:3390"
        app.launchArguments = ["-server", server]
        app.launch()
        let remote = XCUIRemote.shared
        func focused() -> String {
            let query = app.descendants(matching: .any).matching(NSPredicate(format: "hasFocus == true"))
            return query.count > 0 ? query.firstMatch.label : ""
        }
        XCTAssertTrue(app.buttons["Battlement, 2–3 players"].waitForExistence(timeout: 20))
        // Walk each shelf to its end and back, then go down to the next one.
        var seen: [String] = []
        var rows = 0
        while rows < 8 {
            let first = focused()
            var row = [first]
            for _ in 0..<12 {
                remote.press(.right)
                let next = focused()
                if next == row.last { break }
                row.append(next)
            }
            seen += row
            for _ in 1..<max(2,row.count) { remote.press(.left) }
            XCTAssertEqual(focused(), first, "Left returns to the start of the shelf")
            remote.press(.down)
            rows += 1
            if row.contains(focused()) { break }
        }
        print("Reached with the remote:", seen)
        let expected = Int(ProcessInfo.processInfo.environment["GAMES"] ?? "") ?? 17
        XCTAssertEqual(Set(seen).count, expected)
        XCTAssertEqual(seen.count, expected)
        let picker = XCTAttachment(screenshot: app.screenshot())
        picker.lifetime = .keepAlways
        add(picker)

        // Open the last game, then come back to the same tile.
        let last = focused()
        remote.press(.select)
        XCTAssertTrue(app.staticTexts["SCAN TO PLAY"].waitForExistence(timeout: 10))
        let lobby = XCTAttachment(screenshot: app.screenshot())
        lobby.lifetime = .keepAlways
        add(lobby)
        remote.press(.playPause)
        XCTAssertTrue(app.buttons["Choose game"].waitForExistence(timeout: 5))
        remote.press(.menu)
        XCTAssertTrue(app.staticTexts["SCAN TO PLAY"].waitForExistence(timeout: 5))
        remote.press(.menu)
        XCTAssertTrue(app.buttons[last].waitForExistence(timeout: 5))
        sleep(1)
        XCTAssertEqual(focused(), last, "The picker remembers the last game")
        // The settings button above the shelves stays reachable.
        for _ in 0..<8 where focused() != "Join a room or change settings" { remote.press(.up) }
        XCTAssertEqual(focused(), "Join a room or change settings")
    }
}
