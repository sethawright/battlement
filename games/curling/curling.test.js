import test from 'node:test'
import assert from 'node:assert/strict'
import {arcade,finish,seeded} from '../../kit/testing.js'
import {rules,measure} from './rules.js'

const players=[6,2,9,1].map(id=>({name:'Player '+id,id,bot:true}))
const start=(n=2,seed=1,ends=2)=>rules.start({players:players.slice(0,n),options:{ends},now:0,random:seeded(seed)})
const rock=(side,y,x=28)=>({side,x,y,vx:0,vy:0,spin:0,angle:0})
const shot={type:'throw',shot:1,aim:-.9,spin:1,weight:28}
const human=()=>false

function slide(g,weight,aim=-.9,sweep=false){
  assert.ok(rules.input(g,g.turn,{...shot,shot:g.shot,aim,weight},0))
  for(let now=20;now<9000&&g.phase==='slide';now+=20){
    if(sweep)rules.input(g,g.turn,{type:'sweep',shot:g.shot},now)
    rules.tick(g,now,human)
  }
  assert.notEqual(g.phase,'slide')
}

test('only stones touching the house and beating all rivals count',()=>{
  assert.deepEqual(measure([]),{side:null,points:0})
  assert.deepEqual(measure([rock(2,1.975),rock(1,1.976)]),{side:2,points:1})
  assert.deepEqual(measure([rock(0,.3),rock(1,-.3)]),{side:null,points:0})
  assert.deepEqual(measure([rock(2,.8),rock(1,1.2),rock(0,.7),rock(0,.2),rock(0,-.6),rock(0,-.8)]),{side:0,points:3})
})

test('short, wide and long deliveries clear the ice',()=>{
  for(const [w,a] of [[19,0],[28,3.6],[34,0]]){
    const g=start()
    slide(g,w,a)
    assert.equal(g.stones.length,0)
  }
  const g=start()
  slide(g,24)
  assert.equal(g.stones.length,1)
  assert.equal(measure(g.stones).points,0)
})

test('sweeping carries a straighter line and collisions transfer momentum',()=>{
  const a=start(),b=start(),c=start()
  slide(a,26,0)
  slide(b,26,0,true)
  assert.ok(b.live.x>a.live.x+1&&b.live.y<a.live.y)
  c.stones.push(rock(1,0))
  slide(c,35,-.3)
  assert.ok(c.hit)
  assert.equal(c.removed,1)
})

test('scorer leads, blank preserves hammer and extra end is finite',()=>{
  for(const n of [2,3]){
    const g=start(n)
    g.index=n*4-1
    g.stones=[rock(1,.1)]
    slide(g,19)
    assert.equal(g.sides[1].score,1)
    rules.tick(g,g.until,human)
    assert.equal(g.turn,2)
    assert.equal(rules.view(g).hammer,0)
    g.index=n*4-1
    g.sides[0].score=1
    slide(g,19)
    rules.tick(g,g.until,human)
    assert.equal(g.end,3)
    assert.equal(rules.view(g).hammer,0)
    g.index=n*4-1
    slide(g,19)
    assert.equal(g.phase,'results')
    assert.equal(g.outcome,'Shared victory')
  }
})

test('partners alternate in join order, either can sweep, nobody else can',()=>{
  const g=start(4),turns=[]
  for(let i=0;i<4;i++){
    turns.push(g.turn)
    assert.ok(rules.input(g,g.turn,{...shot,shot:g.shot,weight:19},0))
    const brush={type:'sweep',shot:g.shot}
    assert.equal(rules.input(g,players[(i+1)%4].id,brush,50),false)
    assert.ok(rules.input(g,players[(i+2)%4].id,brush,50))
    rules.tick(g,6000,human)
    rules.tick(g,g.until,human)
  }
  assert.deepEqual(turns,[6,2,9,1])
})

test('rejects malformed, stale, out-of-turn and out-of-phase messages',()=>{
  const g=start()
  for(const m of [null,{},...[{aim:NaN},{aim:Infinity},{spin:0},{weight:'28'},{weight:1e99},
    {weight:null},{weight:undefined},{aim:4},{spin:-2},{shot:2},{type:'sweep'}].map(v=>({...shot,...v}))]){
    assert.equal(rules.input(g,6,m,0),false)
  }
  assert.equal(rules.input(g,2,shot,0),false)
  assert.ok(rules.input(g,6,shot,0))
  assert.equal(rules.input(g,6,shot,1),false)
  assert.equal(rules.input(g,6,{...shot,type:'aim'},2),false)
})

test('seeded bots and unattended seats finish every format',()=>{
  for(const n of [2,3,4])for(const seed of [1,2,3,4,5]){
    const g=start(n,seed,[2,4,6][seed%3])
    let sweeps=0
    const time=finish(rules,g,{each:g=>{if(g.sweeping)sweeps++}})
    assert.ok(time>g.ends*4*g.sides.length*5000)
    assert.ok(sweeps>0)
    assert.ok(g.end>=g.ends&&g.end<=g.ends+1)
    assert.ok(g.sides.some(t=>t.score>0))
    assert.equal(g.shot,g.end*g.sides.length*4)
    assert.equal(rules.tick(g,time+1,()=>true),false)
  }
})

test('room enforces turn, restores aim by token and returns to lobby',async t=>{
  const {play}=await arcade(t)
  const {tv,pads:[host,rival],rejoin}=await play('curling',2,0,{ends:2})
  rival.send(shot)
  host.send({...shot,type:'aim',aim:1.22})
  await tv.wait(r=>r.game.aim===1.22)
  assert.equal(tv.last.game.phase,'aim')
  host.close()
  await tv.wait(r=>!r.players[0].online)
  const back=await rejoin(host)
  await back.wait(r=>r.me===host.last.me&&r.game.aim===1.22)
  back.send(shot)
  await tv.wait(r=>r.game.phase==='slide')
  for(const c of [rival,tv])for(const frame of c.frames){
    assert.ok(!frame.includes(host.token))
    assert.doesNotMatch(frame,/"intent"|"random"|"brush"/)
  }
  back.send({type:'lobby'})
  await tv.wait(r=>!r.game)
})

test('fixed physics steps agree across tick rates and opposite turns mirror',()=>{
  const deliver=(spin,interval)=>{
    const g=start()
    rules.input(g,6,{...shot,aim:0,spin},0)
    for(let now=interval;now<4800;now+=interval)rules.tick(g,now,human)
    rules.tick(g,4800,human)
    return g.live
  }
  const a=deliver(1,16),b=deliver(-1,73)
  assert.deepEqual(a,deliver(1,91))
  assert.equal(a.x,b.x)
  assert.equal(a.y,-b.y)
  assert.ok(a.y>.6)
})

test('autopilot releases an offline seat and yields to a returning human',()=>{
  const g=start()
  assert.equal(rules.tick(g,15000,human),false)
  assert.ok(rules.tick(g,15001,id=>id===6))
  assert.ok(g.intent)
  assert.equal(rules.tick(g,18000,human),false)
  assert.ok(rules.input(g,6,{...shot,aim:1,spin:-1},18001))
  assert.equal(g.live.spin,-1)
  assert.equal(g.intent,null)
  rules.tick(g,25000,human)
  rules.tick(g,g.until,human)
  assert.equal(g.turn,2)
  rules.tick(g,42000,id=>id===2)
  rules.tick(g,g.until,id=>id===2)
  assert.equal(g.phase,'slide')
})
