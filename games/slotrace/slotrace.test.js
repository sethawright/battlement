import test from 'node:test'
import assert from 'node:assert/strict'
import {arcade,seeded,finish} from '../../kit/testing.js'
import {rules} from './rules.js'

const players=[0,2,3].map(id=>({id,name:'Pilot '+id,bot:id===3}))
const race=(track=0,laps=5,seed=1)=>rules.start({players,options:{track,laps},random:seeded(seed),now:0})
const manual=()=>false
const drive=power=>({type:'drive',power})

test('inputs are bound to a human seat, with a single false start hold',()=>{
  const g=race()
  for(const m of [null,{},'drive',{type:'drive'},{...drive(2),id:2},{type:'move',power:1},
    ...[NaN,Infinity,-2,0.1,'99',null,101,1e30,[]].map(drive)]){
    assert.equal(rules.input(g,0,m,0),false)
  }
  for(const id of [1,3,null,'0'])assert.equal(rules.input(g,id,drive(100),0),false)
  assert.equal(g.cars[0].penalty,false)
  assert.equal(rules.input(g,0,drive(100),100),true)
  rules.tick(g,3000,manual)
  for(const id of [0,2])rules.input(g,id,drive(75),3000)
  rules.tick(g,4490,manual)
  assert.equal(g.cars[0].d,0)
  assert.ok(g.cars[1].d>0)
  assert.equal(g.cars[1].v,0)
  rules.input(g,0,drive(75),4490)
  rules.tick(g,4600,manual)
  assert.ok(g.cars[0].v>0)
})

test('same throttle gives equal progress, braking beats coasting and a slide precedes a crash',()=>{
  const g=race(),[a,b]=g.cars
  rules.tick(g,3000,manual)
  for(const id of [0,2])rules.input(g,id,drive(100),3000)
  rules.tick(g,3400,manual)
  assert.equal(a.d,b.d)
  rules.input(g,0,drive(-1),3400)
  rules.input(g,2,drive(0),3400)
  rules.tick(g,3500,manual)
  assert.ok(a.v<b.v)
  let slid=false
  for(let now=3500;now<15000&&!a.off;now+=50){
    rules.input(g,0,drive(100),now)
    rules.tick(g,now+50,manual)
    if(a.slide>.2)slid=true
  }
  assert.ok(slid&&a.off)
  const d=a.d
  rules.tick(g,a.off+2980,manual)
  assert.equal(a.d,d)
  rules.input(g,0,drive(50),a.off+2980)
  rules.tick(g,a.off+3100,manual)
  assert.ok(a.d>d)
})

test('crossing times break same-step ties, fastest lap sticks and stragglers time out',()=>{
  const g=race(),[a,b]=g.cars
  rules.tick(g,43000,manual)
  for(const p of [a,b])Object.assign(p,{lap:4,last:31000,best:8300,v:300,d:g.road.length*5-(p===a?2:1)})
  rules.tick(g,43010,manual)
  assert.ok(b.time<a.time)
  assert.equal(b.best,8300)
  assert.equal(rules.input(g,2,drive(2),43010),false)
  rules.tick(g,53010,manual)
  const frame=rules.view(g,null)
  assert.equal(frame.phase,'results')
  assert.equal(frame.status,'Pilot 2 wins!')
  assert.deepEqual(frame.cars.map(p=>p.id),[2,0,3])
  assert.equal(frame.cars[2].time,0)
  assert.equal(rules.input(g,0,drive(0),53010),false)
  assert.equal(rules.tick(g,54000,manual),false)
})

test('bots finish all distances and tracks independently of tick spacing',()=>{
  let crashes=0
  for(let seed=1;seed<=12;seed++){
    const run=step=>{
      const g=race(seed%4-1,[5,8,12][seed%3],seed)
      g.cars.forEach(p=>p.bot=true)
      finish(rules,g,{step,limit:180000})
      const frame=rules.view(g,null)
      assert.equal(frame.cars[0].lap,g.laps)
      assert.ok(frame.cars.every(p=>p.best>4500&&p.lap<=g.laps))
      crashes+=g.cars.filter(p=>p.off).length
      return frame
    }
    assert.deepEqual(run(17),run(100))
  }
  assert.ok(crashes)
})

test('network seats control only their own lane, restore by token and return to lobby',async t=>{
  const {play}=await arcade(t)
  const {tv,pads:[a,b],rejoin}=await play('slotrace',2,0,{track:1,laps:8})
  assert.equal(tv.last.game.track,1)
  b.send({...drive(100),id:a.last.me})
  b.send(drive(43))
  const frame=await tv.wait(r=>r.game.cars[1].jump)
  assert.equal(frame.game.cars[0].jump,false)
  const id=b.last.me
  b.close()
  await tv.wait(r=>!r.players[1].online)
  const back=await rejoin(b)
  const own=await back.wait(r=>r.me===id&&r.game?.dial)
  assert.equal(own.game.cars[1].jump,true)
  for(const raw of [...tv.frames,...a.frames,...b.frames,...back.frames]){
    assert.doesNotMatch(raw,/"(?:power|skill|gas|expires|next)":/)
    if(JSON.parse(raw).me===null)assert.doesNotMatch(raw,/"dial":/)
  }
  back.send({type:'lobby'})
  a.send(drive(10))
  await tv.wait(r=>r.game?.cars[0].jump)
  a.send({type:'lobby'})
  await back.wait(r=>!r.game)
})

test('autopilot takes over an idle human and yields immediately on return',()=>{
  const g=race()
  const auto=id=>id===2
  rules.tick(g,15000,manual)
  assert.equal(g.cars[1].d,0)
  rules.tick(g,16000,auto)
  const p=g.cars[1],v=p.v
  assert.ok(v>0)
  rules.input(g,2,drive(-1),16000)
  rules.tick(g,16100,manual)
  assert.ok(p.v<v)
  assert.equal(rules.view(g,0).dial.speed,0)
  assert.ok(rules.view(g,2).dial.speed>0)
  assert.equal(rules.view(g,null).dial,undefined)
  finish(rules,g,{now:16100,auto,limit:120000})
  assert.equal(rules.view(g,null).cars[0].id,2)
})
