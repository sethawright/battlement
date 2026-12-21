import {start,tick} from '../../match.js'
for (const [count, delta] of [[2,false],[3,true],[3,false]]) {
  const players = ['Ada','Grace','Jo'].slice(0,count).map((name,id) => ({name,id}))
  const game = start(players,3,delta,0)
  const sample = now => console.log(JSON.stringify({code:'DEMO',players,now,me:null,game}))
  sample(0)
  for (let i=0; i<32 && game.phase!=='results'; i++) {
    const now = game.until
    tick(game,now)
    sample(now)
    if (game.phase==='tally') sample(now+2000)
  }
  if (game.phase!=='results') throw Error('match did not finish')
}

import {startCourt,tickCourt} from '../../crosscourt.js'
const players=['Ada','Grace','Jo','Finn'].map((name,id)=>({id,name,bot:true}))
const game=startCourt(players,0)
for(let now=0;now<=4000;now+=20){
  tickCourt(game,now)
  if(now%1000===0)console.log(JSON.stringify({kind:'crosscourt',code:'DEMO',players,now,me:null,game}))
}
game.winner=1
game.phase='results'
game.sound='win'
game.event++
console.log(JSON.stringify({kind:'crosscourt',code:'DEMO',players,now:5000,me:null,game}))
