# BATTLEMENT • Multiplayer design review

**Current format** — Two or three players compete for up to three or seven rounds. Last player standing wins early. On the final battle, compare the scores of the survivors only.

[Open the interactive board and scoreboard](preview.html) in a browser. This historical preview uses the earlier two-keep island layouts. The playable version uses the shared river maps below.

## What the references establish

[Atari’s three-player operator manual, Game Play](https://crazykong.com/manuals/Rampart.man.pdf#page=6) describes selecting a home site, placing guns, bombarding opposing walls and rebuilding under time pressure. Enclosing any castle keeps a player alive. The operator could set a battle limit, with seven as the factory default. A defeated player could pay to continue. That limit alone does **not** establish seven guaranteed rounds or a particular points formula.

[The Museum of the Game](https://www.arcade-museum.com/Videogame/rampart) documents a trackball, two buttons and simultaneous play. [StrategyWiki’s gameplay guide](https://strategywiki.org/wiki/Rampart/Gameplay) describes timed random pieces, unobstructed placement and the value of a single square. Neither establishes an exact arcade piece distribution.

[The NES manual](https://www.thegameisafootarcade.com/wp-content/uploads/2017/03/Rampart.pdf#page=11) warns that diagonal openings leak and illustrates rotating wall pieces, post-repair scoring and extra guns for enclosed castles. Treat those as console references. I could not verify exact arcade tile dimensions, timer values, collision rules or score weights. All numbers and rules below are proposals for this project.

[Jackbox’s setup](https://www.jackboxgames.com/how-to-play/) supports the room-code model already tested here. [Apple’s game controls guidance](https://developer.apple.com/design/human-interface-guidelines/game-controls) recommends reachable primary controls with visible feedback and at least 44 pt targets. [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/ensure-no-essential-information-is-conveyed-by-a-fixed-colour-alone/) recommends a second visual cue for team colors.

## Engine and responsibilities

Phaser 3 renders the TV and observer scenes, tile layers, construction previews, and projectile arcs. Web Audio synthesizes the score and effects. The Node.js server owns cell occupancy, repair queues, deadlines, enclosure checks and scores. Phones send drag, rotate and action inputs over WebSockets. Reconnecting restores the board, current piece, rotation and time remaining. A local preview may respond immediately, but only a server-confirmed placement changes territory.

## Round sequence

Start with a 10-second site choice. Each island has four possible 2×2 keeps. Each confirmed keep builds its 8×8 ring clockwise from the upper left in ten groups of two or three blocks over three seconds. The courtyard fills when the ring closes. The other keeps stay open for expansion. A timeout picks the highlighted keep. All players act at once. The TV camera stays fixed.

| Phase | Time | What changes |
| --- | ---: | --- |
| Arm | 8 s | Place three guns initially, or two as a returning winner. All placements are permanent. Auto-place unused guns in legal spots, nearest home first. |
| Take aim | 4 s | Move the crosshair freely. Hold Fire or Space to start firing when the countdown ends. |
| Bombard | 15 s | Aim freely and tap to fire. Every player keeps firing even after a breach. |
| Settle | 2.12 s | Allow 600 ms for airborne shells and 520 ms for explosions, then sweep the rubble away over one second. |
| Rebuild | 25 s | Patch gaps, reroute around a gun or spend time enclosing another keep. |
| Last piece | 4 s | Rotate and place the held piece once. An invalid attempt keeps the piece. |
| Tally | 5 or 8.5 s | Check all enclosures simultaneously, add points once, then count up each award on the map. |

Placement can end early when all players are finished. The longer tally gives fallen players a chance to continue.

### Walls and territory

- Only walls stop the sea. Flood from all four sides of the island through empty ground, guns and keeps. Flood through all eight neighboring cells. A missing corner leaks even when the remaining wall ends touch diagonally. This adopts the documented console rule pending arcade verification. The shore outside the grid never completes a wall. A keep counts only if all four cells stay dry. Independent loops work.
- Show a thin blue wash over flooded ground, a bright outline around dry land and a broken flag on an exposed keep. Preview the effect of the held piece. Recalculate after each placement. A brief flash on the TV marks the moment a keep becomes safe.
- Keep walls and guns between rounds. A gun outside a dry region containing a keep goes silent. Recapturing it can bring it back. Expansion costs repair time and creates more perimeter to defend.

### Rebuilding a castle

The keep is a permanent landmark. Rebuild the perimeter around it. Preserve every surviving wall cell after combat, including inconvenient fragments. Players may patch a breach, build a wider detour, add a second defensive layer or abandon the home keep and enclose the other one. A loop without a keep earns no survival credit. Closing one loop does not end the repair turn.

**Proposed piece set** — Each square below occupies one land cell. A slash starts a new row. Dots leave the underlying cell untouched.

| Piece | Footprint | Copies per shuffled bag |
| --- | --- | ---: |
| Single | `#` | 1 |
| Pair | `##` | 3 |
| Beam | `###` | 2 |
| Corner | `##/#.` | 3 |
| Fork | `###/.#.` | 1 |
| Offset | `.##/##.` | 1 |
| Long corner | `#./#./##` | 1 |

- The first bag has only small shapes. The second follows the table above. Subsequent bags include extra complex pieces. Players get the same sequence with independent draw positions. Refill as needed until time expires. No guaranteed starting patches.
- Show only the held piece. Drag its outline over the island. Rotate clockwise in 90° steps about its top-left bounding-box origin, normalizing the result back to that origin. Never mirror or automatically slide it into a gap.
- Place commits every occupied square together. All must be on unoccupied land in the player's territory. Unenclosed ground is legal. Existing walls, water, guns and keep cells block placement. An invalid tap highlights the conflicts and retains the piece. A successful tap immediately supplies the next one.
- No manual skip or undo during play. A difficult piece can be parked on spare land at the cost of space. If no orientation fits anywhere, advance to the next fitting piece automatically. If no empty land remains, freeze that board until tally.
- Give each placement a round number and piece index. Accept it once, only during repair and before the server deadline. When regular time ends, freeze the draw queue for the four-second final placement. Use the last confirmed board for scoring.

**Example** — A one-cell hole sits between two surviving wall blocks. Rotate a pair perpendicular to the wall so one square plugs the hole and the other projects outward. If a cannon blocks the inside and the shoreline blocks the outside, build around the obstruction or move to the other keep. This is why the single square is valuable.

### Cannons and targeting

- Each permanent 2×2 gun needs four free squares in secured territory. Every round awards two new guns for home plus one per other keep held. Five invalid placements within 1.5 seconds forfeit remaining placement opportunities.
- Guns start with a three-second reload. Players tap to fire once or hold to repeat. Idle guns stay silent. Choose indestructible guns or 3, 5, 7 (default) or 9 hits to destroy them. Wrecks block all four footprint squares until a continue or a new game.
- A shell lands at the exact point under the center of the reticle after 600 ms at base power. Lock its destination at launch. A direct hit removes the wall cell containing that point. A grazing shot can hit the nearest enemy cell within 10/24 of a tile, the radius of the drawn ball. The target locks at launch to avoid redirecting a duplicate shot. Show its collapsed stonework on the battle bitmap until the wipe returns the field to construction mode. Draw connecting walls as continuous runs, with exposed edges only. No splash, friendly fire or direct keep damage. Two shots at the same block only destroy it once. Mark pending hits so players can spread their fire.
- Aim freely across the entire map. There is no quota per rival. Water and friendly ground consume a shot but cause no damage. The server determines the defending player from the impact cell.

### Death, retries and points

After the four-second last piece, a player without a closed keep loses the fort. Before the final battle they may spend one of two continues during the tally to keep their points, reset their home and gain three starting guns. Each continue cuts flight time by 100 ms and reload by 450 ms. Bots accept automatically. Declining or exhausting continues eliminates the player.

The [console manual, pages 21–22](https://gamingalexandria.com/highquality/NES/Rampart/Rampart%20-%20Manual%20%28Clearscan%29.pdf#page=22) supplies the scoring weights. The [three-player recording](https://www.youtube.com/watch?v=iHSH_v_r4uM&t=107s) shows the same category order and examples of the 700 and 1,000 bonuses. Exact arcade weights for other cases remain unverified.

| Award | Calculation |
| --- | --- |
| Destruction | 2 points per enemy wall block destroyed |
| Territory | 1 point per interior tile within a sealed area containing a keep, including tiles occupied by keeps and guns |
| Castle bonus | Home counts twice. Each other secured keep counts once. Totals of 0–5 units earn 0, 500, 700, 900, 1,000 and 1,200 respectively. |

The starting 6×6 courtyard and home keep earn 736 points before damage. Each region counts once even when multiple keeps share it. The server banks the round once. The TV and controllers use the recorded breakdown and server timestamp to display the running total through reconnects.

If nobody holds a keep in any round, sweep the walls, announce extra time for two seconds, and repeat the full rebuild and last piece. Repeat until at least one fort survives, preserving lives and scoring damage only once. Announce Final Battle at the start of the last combat. Highest cumulative score among survivors wins. Tied top survivors share victory. Direct rematches rotate seats and give each winner one fewer starting keep and gun. Returning to the lobby resets that handicap.

### Cleanup after repair

During the first second of tally, remove every wall cell with fewer than two edge neighbors. Evaluate the original board once. A detached pair disappears, a three-cell line leaves its center, and a long expansion loses one cell per exposed end. A closed ring survives.

This rule is inferred from [three-player arcade footage](https://www.youtube.com/watch?v=iHSH_v_r4uM&t=291s). Compare the detached red segments at 4:51 and 5:00. The [battle transition](https://www.youtube.com/watch?v=iHSH_v_r4uM&t=186s) informed the approximate aiming and firing times.

### Source check

The supplied eight-page [StrategyWiki revision 955919](https://strategywiki.org/w/index.php?title=Rampart/Gameplay&oldid=955919) describes blocked placements and diagonal gaps on page 1. It does not specify automatic wall trimming, a shot collision radius or a red X marker. These are BATTLEMENT design choices.

Page 7 describes multiplayer cannon damage that leaves immovable wreckage, two continues per player and a final score comparison among survivors. These rules now apply to multiplayer. Page 4 describes progressively harder pieces and about four extra seconds for a final placement under single-player gameplay. Both are included by request. The seven-hit default and opening gun counts follow playtest feedback.

## Shared battlefield

All layouts share one fixed 54 × 30 grid. The river follows the tile boundaries for placement and flood checks. The renderer interpolates the banks between tile centers. Rivers and map edges cannot close a wall. All four keeps in each region are valid starting positions.

| Players | Map | Usable land cells per player |
| --- | --- | --- |
| Two | Banks | 797 / 757 |
| Three | Three Rivers (default) | 502 / 477 / 501 |
| Three | Twin Streams | 490 / 493 / 492 |

The laptop view places the playfield above the controller status. Move with WASD or arrows, rotate with R, confirm/place/fire with Space, and continue with Space or C. Tap anywhere on the phone trackpad for the primary action. The secondary button cycles keeps, rotates pieces or boosts aim speed.

## TV and phone storyboard

Use a top-down coastal signal station setting. Dark ink water, grass and earthen banks, ivory masonry, black iron guns and high-contrast pennants. Anchor each team to a name, color and symbol across every screen. Keep decoration offshore. Alternative skins to test later are snowy fjords and night harbors. Keep the same collision grid and silhouettes.

| State | Shared TV | Phone |
| --- | --- | --- |
| Start / lobby | Title, QR, large room code, occupied pennants and rules summary | Join, choose Play or Watch, name and ready. First player can start with 2–3 ready. |
| Choose site | Highlight four flags per island, then reveal starter walls | Next keep, confirm |
| Arm | Legal ground glows, striped invalid ghost | Drag and place |
| Bombard | Big timer, round number, totals, distinct reticles, shell arcs and reload pips | Tap or hold anywhere on the pad to fire, hold Fast while dragging for triple speed |
| Rebuild | Zoom stays fixed. Only now show grid lines and the held piece | Local aim locked to own island, rotate and place |
| Fort falls | Show the fallen keep and points banked | Continue prompt if eligible |
| Round recap | Count destruction, land and castle points over each territory | Personal breakdown and running score |
| Final | Show final scores and victory or defeat on the map | Winner sees “Harbor held”. Others see score and best round. Everyone gets Rematch or Leave. |
| Rematch | Keep room, observers and seats. Reset scores and map only after ready votes. | Ready again or return to lobby |

Use a distinct horn for each phase and a five-second countdown that doubles its tick rate in the last three seconds. Offer sound, reduced motion, high contrast, left-handed controls and sensitivity. Keep buttons at least 56 CSS px and test on an actual iPhone. During repairs use relative drag with a fine movement zone and a tap anywhere to place to compensate for mirrored TV lag.

## First playtest

1. Run a duel with one human and one bot, then a trio with two bots using the same input limits as phones. Check that everyone can identify their reticle without looking down.
2. Try a corner hole, a straight breach, two independent enclosures, a gun blocking a repair and a double hit. Verify a final legal placement counts before the server deadline.
3. Force a total collapse, a disconnect at tally, a tied final score and a rematch. Confirm the ledger survives reconnect and resets once on rematch.
4. Watch how attack points compare to territory, whether a third gun makes a lead irreversible and whether 25 seconds permits creative repairs. Tune those values before adding weapons or terrain.
