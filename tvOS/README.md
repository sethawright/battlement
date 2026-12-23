# Game Room for Apple TV

The TV displays a shared board. Each player controls a seat from their phone.
The Mac runs the existing game server and must stay awake during play.

## Run on a TV

1. Start the game server from the repository root with `PORT=3211 node server.js`.
2. Connect the Mac, TV and phones to the same local network. On the TV, open
   Settings → Remotes and Devices → Remote App and Devices. Pair the TV in
   Xcode using the code on the TV. Enable Developer Mode if prompted.
3. Open `Battlement.xcodeproj` in Xcode. Select the Battlement target, choose
   your team under Signing & Capabilities and select the paired TV as the
   destination. Run the app on tvOS 17 or later and allow local network access.
4. Choose **Battlement**, **Crosscourt**, **Skytilt**, **Chess**, **Cribbage**, or **Backgammon** to create a room. The display connects to `SethMini.local:3211`. Press Play/Pause and select
   Server settings to change the address. If phones cannot resolve the hostname, use the Mac's LAN
   address and port. The QR code uses the same address.
5. Scan the QR code on each phone. The first captain can add bots. Once all
   players are ready, the captain starts the match. Crosscourt requires four players and Skytilt requires two. Bots count toward both totals. For Chess or Backgammon, invite a second player or tap **+ Add bot** on your phone. Use the highlighted destinations on your phone. In Backgammon, drag checkers or tap a source and destination. Rotate the phone sideways to match the TV. Cribbage uses 2–4 seats, with partners in alternating seats for four. The host can enable manual hand and crib counting on their phone before starting.

The display uses the bundled rules and board painter from the repository.
Rebuild it when those scripts change. The lobby is quiet. Music and effects start
with a match and can be toggled independently.

Press Play/Pause in a match or select **Rooms & sound** in the lobby to open
the menu. The match continues while the menu is open. Use **Choose game** to leave the room and return to the picker. You can also rejoin the last room or enter a four-letter code to watch another.
Switching the TV does not move the players. Phones must scan the new QR code
to join a new room. Empty rooms expire after five minutes.

## Check on macOS

Run from this directory with Xcode and Node installed.

- `sh Tests/render.sh` renders sample matches and saves preview images.
- `sh Tests/connect.sh SethMini.local:3211` creates temporary rooms on the
  running server and checks controls, rendering and reconnection for all six games.

These tests exercise the renderer and network client. Check the SwiftUI layout
and scan the QR code on the target TV before a demo.
