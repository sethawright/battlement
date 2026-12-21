import test from 'node:test'
import assert from 'node:assert/strict'
import {startSky,tickSky,fly} from './skytilt.js'

const players=[{id:0,name:'Ada'},{id:1,name:'Grace'}]
function flight(){
  const g=startSky(players,0)
  tickSky(g,2501)
  assert.equal(g.phase,'flight')
  return g
}
function advance(g,ms){
  const end=g.time+ms
  while(g.time<end&&g.phase!=='results')tickSky(g,Math.min(g.time+16,end))
}

test('steer and flap together, expire lost inputs, ignore stale and foreign commands',()=>{
  const g=flight(),p=g.riders[0]
  for(const m of [{type:'paddle',round:1},{type:'fly',round:0}]){
    fly(g,0,{...m,steer:1,flap:true},g.time)
    assert.equal(p.steer,0)
    assert.equal(p.vy,0)
  }
  fly(g,0,{type:'fly',round:1,steer:1,flap:true},g.time)
  advance(g,120)
  assert.ok(p.x>225&&p.y<472)
  advance(g,500)
  assert.equal(p.steer,0)
  assert.equal(p.held,false)
})
test('dive through the launch dock, land on the floor and wrap around',()=>{
  const g=flight(),p=g.riders[0]
  fly(g,0,{type:'fly',round:1,dive:true,flap:true},g.time)
  advance(g,450)
  assert.equal(p.y,654)
  p.x=2
  p.vx=-350
  advance(g,20)
  assert.ok(p.x>1280)
})
test('level contact rebounds once and higher contact scores across the seam',()=>{
  const g=flight(),[a,b]=g.riders
  a.x=15;b.x=1280
  advance(g,40)
  assert.ok(a.vx>0&&b.vx<0)
  assert.equal(g.sound,'clash')
  const count=g.event
  advance(g,150)
  assert.equal(g.event,count)
  advance(g,210)
  a.x=2;b.x=1290
  a.y=b.y-36
  advance(g,40)
  assert.equal(g.phase,'point')
  assert.equal(a.score,1)
  advance(g,1400)
  assert.equal(g.phase,'launch')
  assert.equal(g.round,2)
  assert.equal(g.riders[0].score,1)
})
test('the overtime ring awards a fifth point and freezes the final score',()=>{
  const g=flight()
  advance(g,18050)
  assert.ok(g.ring)
  const p=g.riders[1]
  p.x=g.ring.x
  p.y=g.ring.y+24
  p.score=4
  advance(g,50)
  assert.equal(g.winner,1)
  assert.equal(g.reason,'Ring captured')
  assert.equal(g.phase,'results')
  tickSky(g,g.time+5000)
  assert.equal(p.score,5)
})
test('a bot completes a match against an idle rider',()=>{
  const g=startSky([players[0],{...players[1],bot:true}],0)
  advance(g,120000)
  assert.equal(g.phase,'results')
  assert.equal(g.winner,1)
})
