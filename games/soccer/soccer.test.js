import test from 'node:test'
import assert from 'node:assert/strict'
import {arcade,finish,seeded} from '../../kit/testing.js'
import {rules} from './rules.js'

const people=[0,1,2,3].map(id=>({id,name:'Kid '+id,bot:false}))
const start=(players=people,options={},seed=1)=>rules.start({players,options,random:seeded(seed),now:0})
const advance=(g,frames)=>rules.tick(g,g.time+frames*1000/60,()=>false)
const boot=(g,down,ms=0)=>rules.input(g,0,{type:'boot',down},g.time+ms)

test('teams, seat gaps, keeper assignments and input validation',()=>{
  const g=start([people[0],people[2],{...people[3],bot:true}],{teams:1,minutes:5})
  assert.equal(g.left,9000)
  assert.deepEqual(g.pads.map(a=>a.team),[0,0,1])
  const run={type:'run',x:1,y:0}
  assert.equal(rules.input(g,0,run,0),false)
  advance(g,90)
  for(const id of [1,3,4,-1,'0',null])assert.equal(rules.input(g,id,run,g.time),false)
  for(const msg of [null,{},[],{type:'boot'},{type:'boot',down:1},{type:'shoot'},...[
    null,undefined,'1',NaN,Infinity,1e300,-1.1,[]].map(x=>({...run,x}))]){
    assert.equal(rules.input(g,0,msg,g.time),false)
  }
  assert.equal(boot(g,false),false)
  assert.equal(rules.input(g,0,run,g.time),true)
  const p=g.owner,x=p.x
  advance(g,15)
  assert.equal(g.pads[0].p,p)
  assert.ok(p.x>x)
  assert.ok(g.field.filter(q=>q.role===4).every(q=>!q.pad))
})

test('tap passes, hold powers a shot and repeat presses are ignored',()=>{
  for(const duration of [100,300,950]){
    const g=start()
    advance(g,90)
    assert.ok(boot(g,true))
    assert.equal(boot(g,true),false)
    assert.ok(boot(g,false,duration))
    assert.equal(g.owner,null)
    assert.equal(g.shot,duration>=260)
    const speed=Math.hypot(g.ball.vx,g.ball.vy)
    assert.ok(Math.abs(speed-(duration===100?13:duration===950?19:11+8*duration/850))<.01)
  }
})

test('board rebounds, both goals, clock expiry and golden goal',()=>{
  for(const t of [0,1]){
    const g=start()
    advance(g,90)
    g.last=g.owner
    g.kicker=g.owner.pad
    g.owner=null
    Object.assign(g.ball,{x:1,y:1,vx:-6,vy:-4})
    advance(g,1)
    assert.ok(g.ball.vx>0&&g.ball.vy>0)
    Object.assign(g.ball,{x:t?1:1119,y:270,vx:t?-8:8,vy:0})
    g.left=1
    advance(g,1)
    assert.equal(g.phase,'goal')
    assert.equal(g.score[t],1)
    advance(g,145)
    assert.equal(g.phase,'break')
    advance(g,290)
    assert.equal(g.half,2)
    g.score[1-t]=1
    g.left=1
    advance(g,1)
    assert.equal(g.half,3)
    finish(rules,g,{auto:()=>false,now:g.time,limit:40000})
    assert.equal(Math.max(...g.score),2)
    assert.ok(g.best)
    assert.equal(boot(g,true),false)
    assert.equal(rules.tick(g,g.time+100,()=>true),false)
  }
})

test('fixed steps give identical outcomes across clock intervals',()=>{
  const a=start(),b=start()
  for(const [g,step] of [[a,50],[b,100]])finish(rules,g,{step})
  assert.deepEqual(rules.view(a),rules.view(b))
})

test('seeded computer seasons finish with moving play and arcade scoring',()=>{
  for(const level of [0,1,2]){
    let goals=0
    for(let seed=1;seed<=16;seed++){
      const g=start(people.map(p=>({...p,bot:true})),{level,teams:seed%2},seed)
      let prev={x:0,y:0},still=0
      finish(rules,g,{limit:240000,each:()=>{
        if(g.phase!=='play'){still=0;return}
        const b=g.ball
        assert.ok(Number.isFinite(b.x+b.y))
        if(Math.hypot(prev.x-b.x,prev.y-b.y)>8){prev={...b};still=0}
        else assert.ok(++still<100,'Ball stuck for five seconds')
      }})
      assert.notEqual(...g.score)
      goals+=g.score[0]+g.score[1]
    }
    assert.ok(goals/16>=2&&goals/16<=8,'Goals per match '+goals/16)
    console.log('Strength',level,'goals per match',goals/16)
  }
})

test('live room restricts movement to the sender and restores a seat by token',async t=>{
  const {play}=await arcade(t)
  const {tv,pads:[a,b],rejoin}=await play('soccer',2)
  const index=(r,id)=>r.game.field.findIndex(p=>p[3]===id)
  const initial=await tv.wait(r=>r.game.phase==='play')
  const i=index(initial,0),j=index(initial,1)
  const begin=tv.frames.length
  for(let n=1;n<=80;n++)b.send({type:'run',id:0,x:0,y:n/80})
  const moved=await tv.wait(r=>r.game.field[j][1]>initial.game.field[j][1]+20)
  const times=tv.frames.slice(begin).map(raw=>JSON.parse(raw).now)
  assert.equal(new Set(times).size,times.length,'one position per tick during a burst of input')
  assert.equal(moved.game.field[i][1],initial.game.field[i][1])
  b.close()
  await a.wait(r=>!r.players[1].online)
  const back=await rejoin(b)
  const r=await back.wait(r=>r.me===1)
  assert.equal(index(r,1),j)
  for(const c of [tv,a,b,back])for(const raw of c.frames){
    assert.doesNotMatch(raw,/"(press|expires|charging|pads|random|swap)":/)
  }
  a.send({type:'lobby'})
  await tv.wait(r=>!r.game)
})

test('switches to a closer free teammate and never takes a human or keeper',()=>{
  const g=start(people.slice(0,2))
  advance(g,90)
  const [a,b]=g.pads,other=b.p
  const q=g.field[2]
  g.owner=q
  g.ball.x=q.x
  g.ball.y=q.y
  advance(g,1)
  assert.equal(a.p,q)
  assert.equal(b.p,other)
  assert.equal(g.field[0].pad,null)
  assert.equal(g.field[4].pad,null)
  assert.ok(boot(g,true))
  assert.ok(boot(g,false,480))
  assert.equal(g.last,q)
})

test('sliding to win possession does not kick it away on release',()=>{
  const g=start(people.slice(0,1))
  advance(g,90)
  g.owner=g.field[5]
  g.owner.x=g.ball.x+22
  g.since=g.n-40
  assert.ok(boot(g,true))
  advance(g,1)
  assert.equal(g.owner,g.pads[0].p)
  assert.equal(g.field[5].down,28)
  assert.ok(boot(g,false))
  assert.equal(g.owner,g.pads[0].p)
})

test('a human can run the ball into the net and an absent seat continues automatically',()=>{
  const g=start(people.slice(0,1))
  advance(g,90)
  g.owner.x=1102
  g.owner.y=200
  advance(g,2)
  assert.deepEqual(g.score,[1,0])
  finish(rules,g,{now:g.time,limit:240000})
  assert.equal(g.phase,'results')
  assert.equal(g.pads[0].auto,true)
})

test('idle opponents cannot keep stealing the ball from each other',()=>{
  const g=start(people.slice(0,3),{teams:1},15*377)
  let previous={...g.ball},still=0
  finish(rules,g,{auto:()=>false,limit:240000,each:()=>{
    if(g.phase!=='play'||Math.hypot(previous.x-g.ball.x,previous.y-g.ball.y)>8){
      previous={...g.ball}
      still=0
    }else assert.ok(++still<110)
  }})
})

test('a shot keeps its scorer when control moves to another runner',()=>{
  const g=start([people[0]])
  advance(g,90)
  const p=g.owner
  p.x=980
  p.y=280
  g.ball.x=996
  g.ball.y=283
  assert.ok(boot(g,true))
  assert.ok(boot(g,false,860))
  p.pad=null
  g.pads[0].p=g.field[1]
  g.field[1].pad=g.pads[0]
  g.field[9].y=210
  advance(g,18)
  assert.equal(g.scorer,'Kid 0')
  assert.equal(g.pads[0].stars,5)
})

test('the clock counts exactly the selected playing time before golden goal',()=>{
  for(const minutes of [2,3,5]){
    const g=start(people,{minutes,teams:1},minutes)
    let frames=0
    finish(rules,g,{step:1000/60,limit:500000,each:()=>{
      if(g.half<=2&&g.phase==='play')frames++
    }})
    assert.equal(frames,minutes*3600)
    assert.ok(g.score[g.winner]>g.score[1-g.winner])
  }
})

test('the golden goal decider finishes even from a stationary loose ball',()=>{
  const g=start()
  advance(g,90)
  g.half=3
  g.left=-1801
  g.last=g.owner
  g.kicker=g.owner.pad
  g.owner=null
  Object.assign(g.ball,{x:0.1,y:0.1,vx:0,vy:0})
  advance(g,3)
  assert.equal(g.blast,true)
  finish(rules,g,{auto:()=>false,now:g.time,limit:5000})
  assert.equal(g.score[0]+g.score[1],1)
})

test('human movement reverses and stops on the next simulation step',()=>{
  const g=start(people.slice(0,1))
  advance(g,90)
  const p=g.owner
  const steer=x=>rules.input(g,0,{type:'run',x,y:0},g.time)
  steer(1)
  advance(g,8)
  const right=p.x
  steer(-1)
  advance(g,1)
  assert.ok(p.x<right)
  const stopped=p.x
  steer(0)
  advance(g,1)
  assert.equal(p.x,stopped)
})

test('a held stick stays with its runner until a teammate receives the ball',()=>{
  const g=start(people.slice(0,1))
  advance(g,90)
  const pad=g.pads[0],runner=pad.p,teammate=g.field[3]
  g.owner=null
  g.last=runner
  g.kicker=pad
  g.kicked=g.n
  g.ball.x=teammate.x
  g.ball.y=teammate.y
  rules.input(g,0,{type:'run',x:1,y:0},g.time)
  advance(g,1)
  assert.equal(pad.p,runner)
  assert.equal(g.owner,teammate)
  advance(g,1)
  assert.equal(pad.p,teammate)
})
