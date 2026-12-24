import {games} from '../../games.js'
// With a game ID, print only the samples from that folder.
const only=process.argv[2]
const log=console.log
if(only)console.log=()=>{}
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

import {startSky,tickSky} from '../../skytilt.js'
const pilots=players.slice(0,2)
if(!only||only==='skytilt')for(const count of [4,3,2]){
  const riders=players.slice(0,count)
  const sky=startSky(riders,0)
  const frame=()=>log(JSON.stringify({kind:'skytilt',code:'DEMO',players:riders,now:sky.time,me:null,game:sky}))
  frame()
  for(let t=20;t<7000;t+=20){
    const event=sky.event
    tickSky(sky,t)
    if(sky.event!==event||t===2940)frame()
  }
  sky.riders[0].score=5
  Object.assign(sky,{phase:'results',winner:0,scorer:0,reason:'High strike',sound:'win',event:sky.event+1})
  frame()
}

import {startChess,chessInput} from '../../chess-game.js'
const chess=startChess(pilots)
for(const move of ['f2f3','e7e5','g2g4','d8h4']){
  chessInput(chess,chess.turn,{type:'move',move})
  console.log(JSON.stringify({kind:'chess',code:'DEMO',players:pilots,now:0,me:null,game:chess}))
}

import {startCrib,advanceCrib} from '../../cribbage.js'
const table=players.map(p=>({...p,online:true}))
const crib=startCrib(table)
for(let i=0;i<25;i++){
  if([0,10,21,24].includes(i))console.log(JSON.stringify({kind:'cribbage',players:table,game:crib,now:i}))
  advanceCrib(crib)
}

import {startBackgammon,playBackgammonBot} from '../../backgammon.js'
const back=startBackgammon()
for(let i=0;i<25;i++){
  if(i%8===0)console.log(JSON.stringify({kind:'backgammon',players:table.slice(0,2),game:back,now:i}))
  if(i===0){
    const preview=back.moves[0]
    console.log(JSON.stringify({kind:'backgammon',players:table.slice(0,2),game:{...back,preview},now:i}))
  }
  playBackgammonBot(back)
}

for(const [kind,g] of Object.entries(games)){
  if(!g.module||only&&only!==kind)continue
  const {frames}=await import(`../../games/${kind}/frames.js`)
  for(const frame of frames())log(JSON.stringify({kind,code:'DEMO',me:null,now:0,options:{},...frame}))
}
