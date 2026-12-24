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
test('dive through the launch dock into lava',()=>{
  const g=flight(),p=g.riders[0]
  fly(g,0,{type:'fly',round:1,dive:true,flap:true},g.time)
  advance(g,450)
  assert.equal(p.y,654)
  assert.equal(p.out,'Lava')
  assert.equal(g.scorer,1)
  assert.equal(g.riders[1].score,1)
})
test('wrap around the arena edge',()=>{
  const g=flight(),p=g.riders[0]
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

function field(count){
  const g=startSky(Array.from({length:count},(_,id)=>({id,name:'Pilot '+id})),0)
  tickSky(g,2501)
  return g
}
test('four riders resolve separate collisions, then lava and a last survivor',()=>{
  const g=field(4),[a,b,c,d]=g.riders
  b.x=a.x+35
  d.x=c.x+35
  c.y-=35
  advance(g,20)
  assert.ok(a.vx<0&&b.vx>0)
  assert.equal(d.out,'High strike')
  assert.equal(g.phase,'flight')
  fly(g,3,{type:'fly',round:1,flap:true},g.time)
  assert.equal(d.held,false)
  b.y=653
  b.vy=450
  advance(g,12)
  assert.equal(b.out,'Lava')
  assert.equal(g.phase,'flight')
  a.y=653
  a.vy=450
  advance(g,12)
  assert.equal(g.scorer,2)
  assert.equal(c.score,1)
  advance(g,1300)
  assert.ok(g.riders.every(p=>!p.out&&p.ground))
  assert.equal(g.round,2)
})
test('simultaneous lava falls replay without awarding a seat-order point',()=>{
  const g=field(3)
  for(const p of g.riders)fly(g,p.id,{type:'fly',round:1,dive:true},g.time)
  advance(g,500)
  assert.equal(g.phase,'point')
  assert.equal(g.scorer,null)
  assert.ok(g.riders.every(p=>p.out&&!p.score))
  advance(g,1400)
  assert.equal(g.phase,'launch')
})
test('only surviving riders can win the overtime ring',()=>{
  const g=field(4)
  g.riders[0].out='Lava'
  advance(g,18050)
  for(const p of [g.riders[0],g.riders[3]]){
    p.x=g.ring.x
    p.y=g.ring.y+24
  }
  advance(g,20)
  assert.equal(g.scorer,3)
})
test('bot matches finish with three and four riders',()=>{
  for(const count of [3,4]){
    const g=field(count)
    for(const p of g.riders)p.bot=true
    advance(g,360000)
    assert.equal(g.phase,'results')
    assert.equal(g.riders[g.winner].score,5)
  }
})
