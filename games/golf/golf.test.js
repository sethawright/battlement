import test from 'node:test'
import assert from 'node:assert/strict'
import {arcade,finish,seeded} from '../../kit/testing.js'
import {course} from './course.js'
import {rules} from './rules.js'
import {launch,step,contains} from './physics.js'

const players=[{id:1,name:'Sky'},{id:5,name:'Bea'}]
const start=()=>rules.start({players,options:{holes:3},now:0,random:seeded()})
const putt={type:'putt',turn:1,power:.25,a:0}

test('rejects malformed, out-of-turn, stale and duplicate shots',()=>{
  const g=start()
  for(const m of [undefined,null,{},[],{...putt,type:'shot'},{...putt,turn:0},{...putt,power:0},
    ...[undefined,null,NaN,Infinity,1e200,-4,'1',[],{}].flatMap(v=>[{...putt,a:v},{...putt,power:v}])]){
    assert.equal(rules.input(g,1,m,0),false)
  }
  assert.equal(rules.input(g,5,putt,0),false)
  assert.equal(rules.input(g,1,{...putt,type:'aim'},0),true)
  assert.equal(rules.input(g,1,{...putt,type:'aim',power:0},0),true)
  assert.equal(g.aim,null)
  assert.equal(rules.input(g,1,putt,0),true)
  assert.equal(rules.input(g,1,putt,1),false)
  rules.tick(g,1000)
  rules.tick(g,2000)
  assert.equal(g.current,1)
  assert.equal(rules.input(g,5,putt,2000),false)
  assert.equal(rules.input(g,5,{...putt,turn:2},2000),true)
})

test('water drops at the old lie, caps at eight and skips finished players',()=>{
  for(const n of [0,6,7]){
    const g=start()
    g.index=4
    const [p,q]=g.team
    Object.assign(p,{x:140,y:518,n})
    rules.input(g,1,{...putt,power:1},0)
    rules.tick(g,3000)
    assert.equal(g.result,'water')
    assert.equal(p.n,Math.min(8,n+2))
    assert.deepEqual([p.x,p.y],[140,518])
    rules.tick(g,5000)
    assert.equal(g.current,1)
    rules.input(g,q.id,{...putt,turn:2},5000)
    rules.tick(g,6500)
    rules.tick(g,8500)
    assert.equal(g.current,n?1:0)
  }
})

test('cup accepts a gentle putt and deflects a fast one',()=>{
  for(const power of [.25,1]){
    const b=launch({x:720,y:176},0,power,0)
    let result
    while(!result&&!b.lip)result=step(b,0)
    if(power===1)assert.ok(b.lip&&b.vy>0)
    else assert.equal(result,'cup')
  }
})
test('curved bumpers deflect off center, tunnel moves the ball and jump clears water',()=>{
  const pearl=launch({x:210,y:248},0,1,0)
  while(pearl.vx>0&&pearl.steps<50)step(pearl,1)
  assert.ok(pearl.vx<0&&pearl.vy>0)
  const b=launch({x:312,y:240},-Math.PI/2,1,0)
  step(b,7)
  step(b,7)
  assert.ok(b.warp&&b.x===643)
  for(const power of [.55,.8]){
    const ball=launch({x:135,y:375},0,power,0)
    let result
    while(!result)result=step(ball,6)
    assert.equal(result==='water',power<.7)
  }
})
test('random chains of shots stay on each green and settle at maximum speed',()=>{
  const random=seeded(42)
  for(const [index,h] of course.entries()){
    let p={x:h.tee[0],y:h.tee[1]}
    for(let j=0;j<200;j++){
      const b=launch(p,random()*Math.PI*2,j%2?1:random(),random()*5000)
      let result
      while(!result){
        result=step(b,index)
        assert.ok(contains(b,h.edge),h.name)
        assert.ok(b.steps<=900)
      }
      if(result==='rest')p=b
    }
  }
})
test('bots and disconnected seats finish every hole near par, including ties',()=>{
  for(const seed of [1,4,13,42]){
    const g=rules.start({players:players.map((p,i)=>({...p,bot:!!i})),random:seeded(seed),now:0})
    finish(rules,g,{limit:300000,each:g=>{
      if(g.phase==='pause'&&g.team[g.current].done)assert.equal(g.result,'cup')
    }})
    for(const p of g.team){
      assert.equal(p.scores.length,9)
      assert.equal(p.total,p.scores.reduce((s,n)=>s+n,0))
      assert.ok(Math.abs(p.total-course.reduce((s,h)=>s+h.par,0))<=7)
    }
    const [a,b]=g.team
    if(a.total!==b.total)assert.equal(rules.view(g).status,(a.total<b.total?a:b).name+' wins!')
    b.total=a.total
    assert.match(rules.view(g).status,/Tie/)
    assert.equal(rules.tick(g,999999),false)
  }
})
test('room enforces turns, restores the putter by token and returns to lobby',async t=>{
  const {play}=await arcade(t)
  const {tv,pads:[a,b],rejoin}=await play('golf',2,0,{holes:3})
  b.send(putt)
  b.send({...putt,type:'aim',power:.91})
  a.send({...putt,type:'aim'})
  await tv.wait(r=>r.game.aim?.power===.25)
  a.close()
  await tv.wait(r=>!r.players[0].online)
  const back=await rejoin(a)
  const r=await back.wait(r=>r.game?.phase==='aim')
  assert.equal(r.me,a.last.me)
  assert.equal(r.game.aim.power,.25)
  assert.equal(r.game.holes,3)
  back.send(putt)
  await tv.wait(r=>r.game.serial===2)
  assert.equal(tv.last.game.current,1)
  for(const client of [tv,a,b,back])for(const raw of client.frames){
    assert.ok(!raw.includes(a.token)&&!raw.includes(b.token))
    assert.doesNotMatch(raw,/"(plan|botAt|random|ball|token)":|"power":0\.91/)
  }
  back.send({type:'lobby'})
  await tv.wait(r=>!r.game)
})

test('roll is independent of frame rate and other balls',()=>{
  function run(step,other){
    const g=start()
    g.team[1].x=other
    rules.input(g,1,{...putt,power:.92},0)
    for(let now=step;now<1100;now+=step)rules.tick(g,now)
    rules.tick(g,1100)
    return g.ball
  }
  assert.deepEqual(run(16,250),run(95,750))
})

test('a closed gate rebounds the ball, an open gate lets it through',()=>{
  for(const [now,sign] of [[360,-1],[2450,1]]){
    const b=launch({x:145,y:360},0,1,now)
    for(let i=0;i<90;i++)step(b,5)
    assert.equal(Math.sign(b.vx),sign)
  }
})
