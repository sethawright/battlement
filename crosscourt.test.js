import test from 'node:test'
import assert from 'node:assert/strict'
import {startCourt,tickCourt,movePaddle} from './crosscourt.js'

const players=Array.from({length:4},(_,id)=>({id,name:'P'+id,bot:false}))
function rally(){
  const g=startCourt(players,0)
  g.phase='rally'
  g.ball={x:0,y:289,vx:0,vy:370}
  return g
}
test('three second countdown, bounded input and per-seat movement',()=>{
  const g=startCourt(players,0)
  movePaddle(g,3,{type:'paddle',position:40})
  movePaddle(g,0,{type:'paddle',position:NaN})
  movePaddle(g,1,{type:'fire',position:.8})
  for(let t=50;t<3000;t+=50)tickCourt(g,t)
  assert.deepEqual(g.paddles.map(p=>p.position),[0,0,0,234])
  assert.equal(g.phase,'serve')
  assert.equal(g.ball.x,0)
  tickCourt(g,3020)
  assert.equal(g.phase,'rally')
  assert.notEqual(g.ball.x,0)
})
test('all four edges reflect hits, speed up and aim off center',()=>{
  for(const [id,x,y,vx,vy] of [[0,40,289,0,370],[1,40,-289,0,-370],[2,-289,40,-370,0],[3,289,40,370,0]]){
    const g=rally()
    g.ball={x,y,vx,vy}
    tickCourt(g,15)
    assert.equal(g.paddles[id].hits,1)
    assert.equal(g.rally,1)
    assert.ok(g.ball.vx*vx+g.ball.vy*vy<0)
    assert.ok(g.ball.vx&&g.ball.vy)
    assert.ok(Math.hypot(g.ball.vx,g.ball.vy)>370)
  }
})
test('misses cost one life, closed edges rebound and the last survivor wins',()=>{
  const g=rally()
  g.ball.x=140
  tickCourt(g,30)
  assert.equal(g.paddles[0].lives,2)
  assert.equal(g.phase,'serve')
  assert.equal(g.miss,0)
  g.phase='rally'
  g.paddles[0].lives=0
  g.ball={x:150,y:289,vx:0,vy:550}
  tickCourt(g,50)
  assert.ok(g.ball.vy<0)
  g.paddles[2].lives=0
  g.paddles[1].lives=1
  g.ball.y=-289
  tickCourt(g,70)
  assert.equal(g.winner,3)
  assert.equal(g.phase,'results')
  const final=structuredClone(g)
  tickCourt(g,90)
  movePaddle(g,3,{type:'paddle',position:1})
  assert.deepEqual(g,final)
})
