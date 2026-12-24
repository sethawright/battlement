# Game modules

Each folder is one game. The server, the browser and the TV app find its files
by name, so a new game needs no change outside its folder except its import in
`games.js`.

| File | Runs in | Purpose |
| --- | --- | --- |
| `game.js` | Everywhere | Title, seats, category, help text and lobby options |
| `rules.js` | Server | Rules, bots and private state |
| `view.js` | Browser and Apple TV | The shared screen and the picker cover |
| `pad.js`, `pad.css` | Phone browser | The controller |
| `frames.js` | Tests | Sample screens for the painter tests |
| `*.test.js` | `npm test` | Rules, bot, privacy and network tests |
| `play.js` | `node games/ID/play.js` | A real browser playthrough |

Any other `.js` file in the folder can be imported by `view.js` or `pad.js`.

## game.js

`export const game={title,category,players,tag,min,seats,bots,brief,tip,options}`.
Category is `action`, `sports`, `cards` or `table`. `bots:false` hides the bot
button. `options` is a list of
`{id,label,value,choices:[[value,label],…]}`. The host changes them in the lobby.

## rules.js

`export const rules={start,input,tick,view}`.

- `start({players,options,previous,now,random})` returns the game state `g`.
  `players` is `[{id,name,bot}]`. IDs are seat numbers and can have gaps.
  `previous` is the last finished state on a rematch, otherwise `null`.
  Take all chance from `random()` so tests can repeat a game.
- `input(g,id,message,now)` applies one message from the player in seat `id`.
  Validate everything. Return `true` if the state changed. The room itself
  uses the types `ready`, `start`, `lobby`, `leave`, `bot`, `remove`, `settings`
  and `option`, so do not use those.
- `tick(g,now,auto)` runs 60 times per second. Return `true` only when screens
  need a new frame. `auto(id)` is true for a bot, and for a player who has been
  disconnected for 15 seconds. The game must keep moving in both cases.
- `view(g,id,now)` returns what one client may see. `id` is `null` on the TV and
  for spectators. Build the object field by field. Never return `g` itself or
  anything secret: every byte goes to that client.

`now` is a room clock in milliseconds. It starts at 0 and pauses while nobody is
connected. Clients get the same clock as `r.now`.

Every view has `phase`, `status` (a short headline shown above the TV picture)
and `cue:{id,sound}`. Set `phase` to `results` when the game ends, with the
outcome in `status`, such as `Ada wins!`. Raise `cue.id` to play `sound`, a name
or a list of names from your game’s `soundSets` entry in `kit/foley.js`. Do not call a phase `tally`.

## view.js

`export function cover(c)` paints a 512 × 144 picker tile. The page adds the
title over the middle, so keep detail to the sides.

`export function paint(c,r)` paints the whole 1296 × 720 screen from the last
message `r={kind,code,players,me,now,options,game}`. It runs again for each message, so
animate by returning `true` from `tick` while things move.

The Apple TV runs the same file on its own small canvas. Use only:

- `fillRect`, `strokeRect`, `save`, `restore`, `translate`, `rotate`, `scale`
- `beginPath`, `moveTo`, `lineTo`, `quadraticCurveTo`, `bezierCurveTo`, `arc`,
  `ellipse`, `rect`, `roundRect`, `closePath`, `fill`, `stroke`, `clip`
- `fillStyle` and `strokeStyle` as `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`,
  `rgb()`, `rgba()` or a linear or radial gradient
- `lineWidth`, `lineCap`, `lineJoin`, `globalAlpha`, `textAlign`, `font`,
  `fillText`, `strokeText`, `measureText`
- `document.createElement('canvas')` and `drawImage(canvas,x,y,w,h)`

Do not change the transform between `beginPath` and `fill` or `stroke`. Text
sits on its baseline and is always bold. Set `font` with `font()` or `text()`
from `kit/draw.js`. There are no shadows, filters, images or timers.

Write imports as `import {a,b as c} from './file.js'` and exports as
`export const` or `export function`, one name each. The TV loader reads nothing else.
Keep text at 26 px or larger. Someone reads it from a couch.

## pad.js

`export function pad(root,send)` builds the controller inside the empty element
`root`, which has the class `pad-ID`. It returns `{update(r,player),destroy()}`.
`update` runs for each message with this player's own view in `r.game`. Keep
elements between updates, so that a touch in progress survives. `destroy` must
remove listeners on `window` or `document`. The pad is built again after a
reconnection and for each rematch.

The page draws the player's name, the connection state and the result buttons.
Start every selector in `pad.css` with `.pad-ID`. The pad fills the screen and
must not scroll the page. It must work at 320 × 568, 390 × 844 and 844 × 390.
On a laptop the pad sits beside the shared screen, so support a mouse too.

## kit

`kit/draw.js` has shapes, text and colors. `kit/cards.js`, `kit/cards-view.js`
and `kit/cards-pad.js` have cards for rules, canvas and phone.
`kit/testing.js` has a seeded random source, a fast-forward clock and a network
harness.

## Check a game

```sh
node --test games/ID kit         # rules, network, painter and module checks
sh tvOS/Tests/render.sh ID       # native pictures; prints the folder
node games/ID/play.js            # phone and TV browsers; saves screenshots
PORT=3300 node server.js         # play it yourself
```
