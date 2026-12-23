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

// The tvOS plain style adds an outer focus plate. Keep focus inside the tile.
private struct GameTileStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.opacity(configuration.isPressed ? 0.75 : 1)
    }
}

struct Display: View {
    @StateObject private var room = Room()
    @AppStorage("server") private var server = "SethMini.local:3211"
    @State private var draft = ""
    @AppStorage("music") private var music = true
    @AppStorage("effects") private var effects = true
    @State private var entry = ""
    @State private var needsResume = false
    @State private var picking = true
    @FocusState private var focusedGame: ArcadeGame?
    @State private var backArt: CGImage?
    @State private var cribArt: CGImage?
    @State private var chessArt: CGImage?
    @State private var skyArt: CGImage?
    private static let siegeArt = Bundle.main.url(forResource: "battlement", withExtension: "png")
        .flatMap { UIImage(contentsOfFile: $0.path) }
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
            } else if picking {
                gamePicker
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
        .task {
            guard skyArt == nil, let resources = Bundle.main.resourceURL else { return }
            (skyArt, chessArt, cribArt, backArt) = await Task.detached { () -> (CGImage?, CGImage?, CGImage?, CGImage?) in
                guard let renderer = try? Renderer(resources: resources) else { return (nil,nil,nil,nil) }
                return (try? await renderer.cover(), try? await renderer.cover("chess"), try? await renderer.cover("cribbage"), try? await renderer.cover("backgammon"))
            }.value
        }
        .onChange(of: phase, initial: true) { old, value in
            UIApplication.shared.isIdleTimerDisabled = value == .active
            if value == .background { room.stop(); needsResume = true }
            room.music = music
            room.effects = effects
            if value == .active && !picking && !room.paused && (old != .inactive || room.snapshot == nil || needsResume) {
                needsResume = false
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

    private func chooseGame() {
        configuring = false
        room.leave()
        picking = true
    }

    private var gamePicker: some View {
        VStack(spacing: 24) {
            Text("GAME ROOM").font(.headline).tracking(8).foregroundStyle(gold)
            Text("Choose a game").font(.system(size: 78, weight: .bold, design: .rounded))
            LazyVGrid(columns: Array(repeating: GridItem(.fixed(430), spacing: 32), count: 3), spacing: 28) {
                ForEach(ArcadeGame.allCases, id: \.self) { game in
                    Button {
                        picking = false
                        room.connect(to: server, creating: game)
                    } label: {
                        VStack(spacing: 0) {
                            cover(game)
                                .frame(width: 430, height: 430 * 144 / 512)
                                .clipped()
                            HStack {
                                Text(game.title).font(.headline.bold())
                                Spacer()
                                Text(game.seats).font(.callout)
                            }.lineLimit(1).minimumScaleFactor(0.7).padding(.horizontal, 22)
                                .frame(height: 88)
                        }
                        .frame(width: 430)
                        .background(Color(red: 0.12, green: 0.14, blue: 0.23))
                        .foregroundStyle(cream)
                        .clipShape(RoundedRectangle(cornerRadius: 18))
                        .overlay(RoundedRectangle(cornerRadius: 18)
                            .strokeBorder(focusedGame == game ? gold : .clear, lineWidth: 6))
                    }
                    .buttonStyle(GameTileStyle())
                    .focusEffectDisabled()
                    .focused($focusedGame, equals: game)
                }
            }
            Text("Select a game to create a room, then scan the QR code with your phones.").font(.callout)
            Button("Join a room or change settings", action: configure).font(.callout)
        }
    }

    private var skyBanner: some View {
        ZStack {
            if let skyArt {
                Image(decorative: skyArt, scale: 1).resizable().interpolation(.none)
            }
            Text("SKYTILT").font(.system(size: 68, weight: .black, design: .rounded))
                .foregroundStyle(cream).shadow(color: .orange, radius: 0, y: 3)
                .shadow(color: ink, radius: 2, y: 6)
        }.aspectRatio(512.0/144, contentMode: .fit).frame(maxWidth: 1280)
    }

    private var courtBanner: some View {
        ZStack {
            LinearGradient(colors: [Color(red: 0.05, green: 0.07, blue: 0.20),
                                    Color(red: 0.40, green: 0.16, blue: 0.52), ink],
                           startPoint: .top, endPoint: .bottom)
            Canvas { ctx, size in
                let w = size.width, h = size.height
                let sun = CGRect(x: (w-h*0.8)/2, y: h*0.08, width: h*0.8, height: h*0.8)
                ctx.fill(Path(ellipseIn: sun), with: .linearGradient(Gradient(colors: [gold,.pink]),
                         startPoint: CGPoint(x: 0,y: sun.minY), endPoint: CGPoint(x: 0,y: sun.maxY)))
                for i in 0..<64 {
                    let star = CGRect(x: CGFloat(i*31%97)/97*w,y: CGFloat(i*i%61)/100*h,width: 2,height: 2)
                    ctx.fill(Path(star), with: .color(.white))
                }
                for i in -12...12 {
                    var ray = Path()
                    ray.move(to: CGPoint(x: w/2+CGFloat(i)*w/40,y: h*0.74))
                    ray.addLine(to: CGPoint(x: w/2+CGFloat(i)*w/12,y: h))
                    ctx.stroke(ray, with: .color(.indigo), lineWidth: 2)
                }
                for (frame,color) in [(CGRect(x: w*0.05,y: h*0.22,width: 12,height: h*0.4),gold),
                                      (CGRect(x: w*0.93,y: h*0.38,width: 12,height: h*0.4),Color.mint),
                                      (CGRect(x: w*0.66,y: h*0.09,width: w*0.14,height: 10),Color.cyan),
                                      (CGRect(x: w*0.21,y: h*0.88,width: w*0.14,height: 10),Color.pink)] {
                    ctx.fill(Path(frame), with: .color(color))
                }
            }
            Text("CROSSCOURT").font(.system(size: 64,weight: .black,design: .rounded)).italic()
                .foregroundStyle(.white).shadow(color:.blue,radius:0,y:5).shadow(color:ink,radius:4,y:7)
        }.aspectRatio(1024.0/288.0, contentMode: .fit).frame(maxWidth: 1280)
    }

    @ViewBuilder private func cover(_ game: ArcadeGame) -> some View {
        switch game {
        case .backgammon:
            ZStack {
                if let backArt {
                    Image(decorative: backArt, scale: 1).resizable().interpolation(.none)
                }
                Text("BACKGAMMON").font(.system(size: 36, weight: .black, design: .rounded))
                    .foregroundStyle(gold).shadow(color: ink, radius: 2, y: 5)
            }.aspectRatio(512.0/144, contentMode: .fit).frame(maxWidth: 1280)
        case .cribbage:
            ZStack {
                if let cribArt {
                    Image(decorative: cribArt, scale: 1).resizable().interpolation(.none)
                }
                Text("CRIBBAGE").font(.system(size: 46, weight: .black, design: .rounded))
                    .foregroundStyle(cream).shadow(color: ink, radius: 2, y: 5)
            }.aspectRatio(512.0/144, contentMode: .fit).frame(maxWidth: 1280)
        case .chess:
            ZStack {
                if let chessArt {
                    Image(decorative: chessArt, scale: 1).resizable().interpolation(.none)
                }
                Text("CHESS").font(.system(size: 56, weight: .black, design: .rounded))
                    .foregroundStyle(cream).shadow(color: ink, radius: 2, y: 5)
            }.aspectRatio(512.0/144, contentMode: .fit).frame(maxWidth: 1280)
        case .skytilt: skyBanner
        case .crosscourt: courtBanner
        case .battlement: banner
        }
    }

    private var banner: some View {
        ZStack {
            if let art = Self.siegeArt {
                Image(uiImage: art).renderingMode(.original).resizable().interpolation(.none)
            } else {
                LinearGradient(colors: [.indigo, .orange], startPoint: .top, endPoint: .bottom)
                Text("BATTLEMENT").font(.system(size: 60, weight: .black, design: .rounded))
                    .foregroundStyle(cream).shadow(color: ink, radius: 2, y: 5)
            }
        }.aspectRatio(512.0/144, contentMode: .fit).frame(maxWidth: 1280)
    }

    private func configure() {
        entry = ""
        configuring = true
    }

    private func watch(_ code: String) {
        configuring = false
        picking = false
        room.connect(to: server, joining: code)
    }

    private var roomMenu: some View {
        VStack(spacing: 34) {
            Text(room.snapshot.map { "Room " + $0.code } ?? "Rooms").font(.title.bold()).foregroundStyle(gold)
            Text("Switching the TV leaves phone players in their current room.").font(.callout)
            HStack(spacing: 36) {
                Button("Back") { configuring = false }
                if !picking { Button("Choose game", action: chooseGame) }
                if room.snapshot == nil, let code = room.lastRoom {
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
                    if !picking { room.connect(to: server) }
                }.disabled(Room.endpoint(draft) == nil)
            }
        }.frame(maxWidth: 920)
        .onExitCommand { editingServer = false }
    }

    private func lobby(_ state: Snapshot) -> some View {
        let court = state.kind == .crosscourt
        let crib = state.kind == .cribbage
        let duel = state.kind == .chess || state.kind == .backgammon
        let sky = state.kind == .skytilt
        let count = (state.kind ?? .battlement).capacity
        let palette: [Color] = court ? [.pink,.cyan,gold,.mint] : teams + [.mint]
        let labels = court ? ["↓","↑","←","→"] : ["◆","▲","●","■"]
        return VStack(spacing: 32) {
            cover(state.kind ?? .battlement).frame(maxHeight: 250)
            HStack(alignment: .center, spacing: 56) {
                QR(link: "http://\(server)/?room=\(state.code)&game=\((state.kind ?? .battlement).rawValue)")
                VStack(alignment: .leading, spacing: 12) {
                    Text("SCAN TO PLAY").tracking(3).font(.headline).foregroundStyle(gold)
                    Text(state.code).font(.system(size: 100, weight: .black, design: .monospaced)).tracking(8)
                    Text("On the same Wi-Fi, open").font(.callout)
                    Text(server).font(.system(size: 32, weight: .bold, design: .monospaced))
                }
                Divider().frame(height: 270)
                VStack(alignment: .leading, spacing: 24) {
                    Text(crib ? "\(state.players.count) / 4   ·   FIRST TO 121" : duel ? "\(state.players.count) / 2   ·   \(state.kind?.title.uppercased() ?? "")" : sky ? "\(state.players.count) / 2 RIDERS   ·   FIRST TO 5" : court ? "\(state.players.count) / 4 PLAYERS   ·   3 LIVES" : "\(state.players.count) / 3 CAPTAINS   ·   \(state.rounds) ROUNDS")
                        .font(.headline).foregroundStyle(gold)
                    ForEach(0..<count, id: \.self) { id in
                        HStack {
                            Text(crib ? String(id + 1) : labels[id]).foregroundStyle(palette[id])
                            if let player = crib ? state.players.dropFirst(id).first : state.players.first(where: { $0.id == id }) {
                                Text(player.name).bold().lineLimit(1)
                                Spacer()
                                Text(!player.online ? "Offline" : player.bot == true ? "Bot" :
                                     player.ready ? "Ready" : "Joined").foregroundStyle(palette[id])
                            } else {
                                Text("Open seat").foregroundStyle(.secondary)
                            }
                        }
                    }
                }.frame(width: 510)
            }.font(.system(size: 34, design: .rounded))
            Text(crib ? (state.manual == true ? "Manual counting  ·  Count your own hand and your crib. Seats 1 and 3 team up with four players." : "Automatic counting  ·  The host can switch to manual on their phone. With four, seats 1 and 3 team up.") : duel ? "Invite a friend or tap Add bot on your phone. Tap Ready, then start the game." : sky ? "Invite a rival or add a bot. Both riders ready up, then the host starts." : court ? "Fill four seats with players or bots. Everyone taps Ready, then the host starts the game." : "The first captain can add bots. Everyone taps Ready, then the captain starts the game.")
                .font(.callout)
            HStack(spacing: 46) {
                Button("Rooms & sound", action: configure)
                Button("Choose game", action: chooseGame)
            }.font(.callout)
        }
    }

    private func battlefield(_ state: Snapshot, _ game: Snapshot.Game, _ image: CGImage) -> some View {
        VStack(spacing: 14) {
            HStack {
                if let kind = state.kind, kind != .battlement {
                    Text(kind.title.uppercased()).foregroundStyle(gold)
                } else if let round = game.round, let rounds = game.rounds {
                    Text("ROUND \(round)/\(rounds)").foregroundStyle(gold)
                }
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
                if state.kind == .backgammon {
                    Text("Drag a checker on your phone  ·  Lit points show where it can land  ·  Bear off all 15 to win").font(.callout)
                } else if state.kind == .cribbage {
                    Text(state.manual == true ? "Count hands and the crib on your phone  ·  Pegging is automatic" : "Play on your phone  ·  Go and scoring are automatic").font(.callout)
                } else if state.kind == .chess {
                    Text("Tap a piece on your phone, then a highlighted square.").font(.callout)
                } else if state.kind == .skytilt {
                    Text("Flap to climb  ·  Strike from above  ·  First to five wins").font(.callout)
                } else if state.kind == .crosscourt {
                    Text("Defend your edge  ·  Three lives each  ·  Last paddle standing wins").font(.callout)
                } else { scores(game) }
            }
        }.frame(maxWidth: 1536)
    }

    private func scores(_ game: Snapshot.Game) -> some View {
        HStack(spacing: 34) {
            ForEach(game.boards ?? []) { board in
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
