import {game as tanks} from './games/tanks/game.js'
import {game as slotrace} from './games/slotrace/game.js'
import {game as soccer} from './games/soccer/game.js'
import {game as golf} from './games/golf/game.js'
import {game as curling} from './games/curling/game.js'
import {game as telephone} from './games/telephone/game.js'
import {game as roles} from './games/roles/game.js'
import {game as holdem} from './games/holdem/game.js'
import {game as hearts} from './games/hearts/game.js'
import {game as spades} from './games/spades/game.js'
import {game as solitaire} from './games/solitaire/game.js'
import {game as ohhell} from './games/ohhell/game.js'

// Stable room identifiers are also used by the native TV picker.
export const categories=[
  {id:'action',title:'Action'},
  {id:'sports',title:'Sports'},
  {id:'cards',title:'Cards'},
  {id:'table',title:'Board & party'}
]
const classics={
  battlement: {title:'Battlement', category:'action', players:'2–3 players', tag:'SIEGE', min:2, seats:3,
    brief:'Blast enemy walls, then rebuild around a keep. Highest surviving score wins.'},
  backgammon: {title:'Backgammon', category:'table', players:'1–2 players', tag:'DICE', min:2, seats:2,
    brief:'Race all 15 checkers home and bear them off. White moves down from 24, Blue up from 1.'},
  cribbage: {title:'Cribbage', category:'cards', players:'2–4 players', tag:'CARDS', min:2, seats:4,
    brief:'Race to 121. With four players, seats 1 and 3 team up against 2 and 4.'},
  chess: {title:'Chess', category:'table', players:'1–2 players', tag:'STRATEGY', min:2, seats:2,
    brief:'Invite a friend or add a bot. White moves first. Checkmate the opposing king.'},
  skytilt: {title:'Skytilt', category:'action', players:'2–4 players', tag:'SURVIVAL', min:2, seats:4,
    brief:'Strike from above and avoid the lava. Last rider flying scores. First to five wins.'},
  crosscourt: {title:'Crosscourt', category:'action', players:'4 players', tag:'PADDLE', min:4, seats:4,
    brief:'Defend your edge. Each miss costs a life. Last paddle standing wins.'}
}
// Each of these lives in its own folder. See games/README.md.
const modules={tanks,slotrace,soccer,golf,curling,telephone,roles,holdem,hearts,spades,solitaire,ohhell}
const ready=Object.entries(modules).filter(([,g])=>!g.soon).map(([id,g])=>[id,{...g,module:true}])
export const games=Object.freeze({...classics,...Object.fromEntries(ready)})
