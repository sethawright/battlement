import SwiftUI
import CoreImage.CIFilterBuiltins

private let gold = Color(red: 1, green: 0.82, blue: 0.39)
private let ink = Color(red: 0.055, green: 0.05, blue: 0.105)
private let cream = Color(red: 1, green: 0.95, blue: 0.82)
private let teams: [Color] = [Color(red: 1,green: 0.47,blue: 0.38),
                              Color(red: 0.50,green: 0.71,blue: 1), gold]

@main struct Battlement: App {
    var body: some Scene {
        WindowGroup { Display() }
    }
}

struct Display: View {
    @StateObject private var room = Room()
    @AppStorage("server") private var server = "SethMini.local:3211"
    @State private var draft = ""
    @AppStorage("music") private var music = true
    @AppStorage("effects") private var effects = true
    @State private var entry = ""
    @State private var configuring = false
    @State private var editingServer = false
    @Environment(\.scenePhase) private var phase

    var body: some View {
        ZStack {
            LinearGradient(colors: [Color(red: 0.12,green: 0.12,blue: 0.23), ink],
                           startPoint: .top, endPoint: .bottom).ignoresSafeArea()
            if editingServer {
                settings
            } else if configuring {
                roomMenu
            } else if !room.status.isEmpty {
                VStack(spacing: 36) {
                    banner
                    Text(room.status).font(.headline)
                    Button("Rooms & sound", action: configure)
                }
            } else if let state = room.snapshot {
                if let game = state.game, let image = room.image {
                    battlefield(state,game,image)
                        .focusable()
                        .focusEffectDisabled()
                } else {
                    lobby(state)
                }
            }
        }
        .foregroundStyle(cream)
        .preferredColorScheme(.dark)
        .onChange(of: phase, initial: true) { old, value in
            UIApplication.shared.isIdleTimerDisabled = value == .active
            if value == .background { room.stop() }
            room.music = music
            room.effects = effects
            if value == .active && !room.paused && (old != .inactive || room.address.isEmpty) {
                room.connect(to: server)
            }
        }
        .onChange(of: music) { _, enabled in room.music = enabled }
        .onChange(of: effects) { _, enabled in room.effects = enabled }
        .onPlayPauseCommand {
            if editingServer { editingServer = false }
            else if configuring { configuring = false }
            else { configure() }
        }
    }

    private var banner: some View {
        Image("battlement").resizable().interpolation(.none)
            .aspectRatio(contentMode: .fit).frame(maxWidth: 1280, maxHeight: 320)
    }

    private func configure() {
        entry = ""
        configuring = true
    }

    private func watch(_ code: String? = nil) {
        configuring = false
        room.connect(to: server, fresh: code == nil, joining: code)
    }

    private var roomMenu: some View {
        VStack(spacing: 34) {
            Text(room.snapshot.map { "Room " + $0.code } ?? "Rooms").font(.title.bold()).foregroundStyle(gold)
            Text("Switching the TV leaves phone players in their current room.").font(.callout)
            HStack(spacing: 36) {
                Button("Back") { configuring = false }
                Button("New room") { watch() }
                if room.snapshot != nil {
                    Button("Leave room") { room.leave() }
                } else if let code = room.lastRoom {
                    Button("Rejoin " + code) { watch(code) }
                }
            }
            HStack(spacing: 36) {
                TextField("Four-letter room code", text: $entry)
                    .autocorrectionDisabled().textInputAutocapitalization(.characters)
                Button("Join room") {
                    if let code = Room.roomCode(entry) { watch(code) }
                }.disabled(Room.roomCode(entry) == nil)
            }
            Divider()
            HStack(spacing: 36) {
                Button(music ? "Music on" : "Music off") { music.toggle() }
                Button(effects ? "Effects on" : "Effects off") { effects.toggle() }
                Button("Server settings") { draft = server; editingServer = true }
            }
            Text("Play/Pause opens this menu during a match. The game keeps running.").font(.callout)
        }.frame(maxWidth: 1140)
        .onExitCommand { configuring = false }
    }

    private var settings: some View {
        VStack(spacing: 32) {
            Text("Game server").font(.title.bold())
            Text("Enter the address and port shown on the host Mac.")
            TextField("hostname:port", text: $draft)
                .keyboardType(.URL).autocorrectionDisabled().textInputAutocapitalization(.never)
            HStack(spacing: 40) {
                Button("Cancel") { editingServer = false }
                Button("Connect") {
                    editingServer = false
                    server = draft.trimmingCharacters(in: .whitespacesAndNewlines)
                    configuring = false
                    room.connect(to: server)
                }.disabled(Room.endpoint(draft) == nil)
            }
        }.frame(maxWidth: 920)
        .onExitCommand { editingServer = false }
    }

    private func lobby(_ state: Snapshot) -> some View {
        VStack(spacing: 38) {
            banner
            HStack(alignment: .center, spacing: 56) {
                QR(link: "http://\(server)/?room=\(state.code)")
                VStack(alignment: .leading, spacing: 12) {
                    Text("SCAN TO PLAY").tracking(3).font(.headline).foregroundStyle(gold)
                    Text(state.code).font(.system(size: 100, weight: .black, design: .monospaced)).tracking(8)
                    Text("On the same Wi-Fi, open").font(.callout)
                    Text(server).font(.system(size: 32, weight: .bold, design: .monospaced))
                }
                Divider().frame(height: 270)
                VStack(alignment: .leading, spacing: 24) {
                    Text("\(state.players.count) / 3 CAPTAINS   ·   \(state.rounds) ROUNDS")
                        .font(.headline).foregroundStyle(gold)
                    ForEach(0..<3, id: \.self) { id in
                        HStack {
                            Text(["◆","▲","●"][id]).foregroundStyle(teams[id])
                            if let player = state.players.first(where: { $0.id == id }) {
                                Text(player.name).bold().lineLimit(1)
                                Spacer()
                                Text(!player.online ? "Offline" : player.bot == true ? "Bot" :
                                     player.ready ? "Ready" : "Joined").foregroundStyle(teams[id])
                            } else {
                                Text("Open seat").foregroundStyle(.secondary)
                            }
                        }
                    }
                }.frame(width: 510)
            }.font(.system(size: 34, design: .rounded))
            Text("The first captain can add bots. Everyone taps Ready, then the captain starts the game.")
                .font(.callout)
            HStack(spacing: 46) {
                Button("Rooms & sound", action: configure)
                Button("New room") { room.connect(to: server, fresh: true) }
            }.font(.callout)
        }
    }

    private func battlefield(_ state: Snapshot, _ game: Snapshot.Game, _ image: CGImage) -> some View {
        VStack(spacing: 14) {
            HStack {
                Text("ROUND \(game.round)/\(game.rounds)").foregroundStyle(gold)
                Spacer()
                Text(game.heading(now: state.now).uppercased()).bold()
                Spacer()
                Text(game.clock(now: state.now)).monospacedDigit().foregroundStyle(gold)
                Image(systemName: "playpause.circle").accessibilityLabel("Rooms and sound")
                Text("  ·  \(state.code)").foregroundStyle(.secondary)
            }.font(.system(size: 36, weight: .bold, design: .rounded))
            Image(decorative: image, scale: 1).resizable().interpolation(.none)
                .aspectRatio(1.8, contentMode: .fit)
                .overlay(Rectangle().stroke(gold.opacity(0.55),lineWidth: 3))
            if game.phase == "results" {
                VStack(spacing: 10) {
                    Text(state.replayHint).foregroundStyle(gold).bold()
                    if let captain = state.players.first(where: { $0.id == state.leader }) {
                        Text("Change players or settings? " + captain.name + " can select Return to lobby or press L.")
                            .font(.callout)
                    }
                }.lineLimit(1).minimumScaleFactor(0.65)
            } else {
                scores(game)
            }
        }.frame(maxWidth: 1536)
    }

    private func scores(_ game: Snapshot.Game) -> some View {
        HStack(spacing: 34) {
            ForEach(game.boards) { board in
                HStack(spacing: 12) {
                    Text(board.name).bold().lineLimit(1)
                    Text("\(board.score) pts").monospacedDigit()
                    Text(board.detail(game.phase)).fontWeight(.medium)
                }.foregroundStyle(teams.indices.contains(board.id) ? teams[board.id] : cream).frame(maxWidth: .infinity)
            }
        }.font(.system(size: 33, design: .rounded)).lineLimit(1).minimumScaleFactor(0.65)
    }
}

private struct QR: View {
    let link: String
    @State private var image: CGImage?
    var body: some View {
        Group {
            if let image {
                Image(decorative: image, scale: 1).resizable().interpolation(.none)
            } else {
                ProgressView()
            }
        }.frame(width: 294,height: 294).padding(32).background(.white)
        .accessibilityLabel("Scan to join")
        .task(id: link) {
            let filter = CIFilter.qrCodeGenerator()
            filter.message = Data(link.utf8)
            filter.correctionLevel = "M"
            if let output = filter.outputImage {
                image = CIContext().createCGImage(output, from: output.extent)
            }
        }
    }
}
