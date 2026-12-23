import test from 'node:test'
import assert from 'node:assert/strict'
import {arcade,seeded,finish} from '../../kit/testing.js'
import {rules} from './rules.js'

function match(count=2,seed=5,rounds=1){
  const players=Array.from({length:count},(_,id)=>({id,name:'Player '+id}))
  return rules.start({players,now:0,random:seeded(seed),options:{rounds}})
}
const act=(g,type,data={},now=0)=>rules.input(g,g.tanks[g.index].id,{type,turn:g.serial,...data},now)
const human=()=>false

test('reject malformed, stale, unavailable and out of turn actions',()=>{
  const g=match(),before=JSON.stringify(g)
  for(const value of [Infinity,NaN,null,undefined,{},-1,181,1e30,'30',1.2]){
    for(const m of [{type:'aim',angle:value,power:60},{type:'aim',angle:60,power:value},
      {type:'load',weapon:value}])assert.equal(rules.input(g,0,{turn:1,...m},0),false)
  }
  for(const m of [null,{},'fire',{type:'drive',turn:1,dir:2},{type:'fire',turn:0},
    {type:'aim',angle:20,power:0,turn:1}])assert.equal(rules.input(g,0,m,0),false)
  assert.equal(rules.input(g,1,{type:'fire',turn:1},0),false)
  assert.equal(act(g,'fire',{},25000),false)
  assert.equal(JSON.stringify(g),before)
  assert.ok(act(g,'load',{weapon:1}))
  assert.ok(act(g,'fire'))
  assert.equal(act(g,'fire'),false)
  assert.equal(act(g,'drive',{dir:1}),false)
  assert.equal(g.tanks[0].ammo[1],0)
})

test('fuel, bounds, timeout, seat gaps and fixed step replay',()=>{
  const g=match(),p=g.tanks[0]
  p.id=5
  for(let i=0;i<3;i++){
    assert.ok(act(g,'drive',{dir:i===1?-1:1},400*i))
    assert.equal(act(g,'fire'),false)
    rules.tick(g,i*400+390,human)
  }
  assert.equal(p.x,156)
  assert.equal(act(g,'drive',{dir:1},1300),false)
  rules.tick(g,25000,human)
  assert.equal(g.phase,'flight')
  const h=match()
  Object.assign(h.tanks[0],{x:p.x,y:p.y})
  act(h,'fire')
  for(let i=1;i<=25;i++)rules.tick(h,i*10,human)
  rules.tick(g,25250,human)
  assert.deepEqual(g.shots,h.shots)
})

test('craters settle, falls add damage, self hits earn no points',()=>{
  const g=match(),p=g.tanks[0]
  g.land.fill(400)
  p.y=400
  act(g,'aim',{angle:90,power:10})
  act(g,'load',{weapon:4})
  act(g,'fire')
  rules.tick(g,2000,human)
  assert.equal(g.phase,'impact')
  assert.ok(p.hp<68)
  assert.equal(p.total,0)
  assert.equal(p.y,g.land[20])
  assert.ok(p.y>470)
  assert.ok(g.land.every((y,i)=>!i||Math.abs(y-g.land[i-1])<=10))
})

test('scatter splits at the apex and skip rebounds once',()=>{
  for(const weapon of [2,3]){
    const g=match()
    g.land.fill(480)
    g.tanks.forEach(t=>t.y=480)
    act(g,'aim',{angle:30,power:40})
    act(g,'load',{weapon})
    act(g,'fire')
    rules.tick(g,weapon===2?340:800,human)
    if(weapon===2)assert.equal(g.shots.length,3)
    else assert.ok(g.shots[0].bounced)
    rules.tick(g,3000,human)
    assert.equal(g.effects.length,weapon===2?3:1)
  }
})

test('three-way series tie goes to total damage and an early second win ends it',()=>{
  for(const early of [true,false]){
    const g=match(3,1,3)
    g.phase='impact'
    g.until=10
    g.round=early?2:3
    g.tanks[0].wins=1
    g.tanks[1].wins=early?0:1
    g.tanks[1].total=300
    g.tanks[early?2:0].hp=g.tanks[1].hp=0
    rules.tick(g,11,human)
    assert.equal(g.phase,'results')
    assert.equal(g.winner,early?0:1)
  }
})

test('seeded bots finish duels and crowded matches, even with takeover',()=>{
  for(let seed=1;seed<=12;seed++){
    const g=match(2+seed%5,seed,seed%2?1:3)
    const elapsed=finish(rules,g,{auto:()=>true,limit:600000})
    assert.ok(elapsed>4000)
    assert.ok(g.tanks.some(p=>p.total>0))
    assert.ok(g.tanks.every(p=>p.hp>=0&&p.ammo.slice(1).every(n=>n>=0)))
    assert.ok(g.tanks.find(p=>p.id===g.winner).wins>=1)
    assert.equal(rules.tick(g,elapsed+100,human),false)
  }
  finish(rules,match(),{auto:human,step:500,limit:600000})
})

test('network protects inventory, restores a seat and returns to the lobby',async t=>{
  const {play}=await arcade(t)
  const {tv,pads:[a,b],rejoin}=await play('tanks',2)
  b.send({type:'fire',turn:1})
  a.send({type:'drive',turn:1,dir:1})
  await a.wait(r=>r.game?.fuel===2&&!r.game.walking)
  await b.wait(r=>r.game?.tanks[0].x===156)
  assert.equal(b.last.game.phase,'aim')
  assert.equal(b.last.game.fuel,3)
  a.close()
  await tv.wait(r=>!r.players[0].online)
  const back=await rejoin(a)
  await back.wait(r=>r.me===0&&r.game?.fuel===2)
  back.send({type:'load',turn:1,weapon:1})
  back.send({type:'fire',turn:1})
  await back.wait(r=>r.game?.ammo[1]===0)
  await b.wait(r=>r.game?.phase==='flight')
  for(const frame of tv.frames)assert.doesNotMatch(frame,/"(ammo|fuel|plan)":/)
  for(const frame of b.frames){
    const g=JSON.parse(frame).game
    if(!g)continue
    assert.deepEqual(g.ammo,[-1,1,2,2,2])
    assert.equal(g.fuel,3)
    assert.doesNotMatch(frame,/"plan":|"ammo":\[-1,0/)
  }
  back.send({type:'lobby'})
  await tv.wait(r=>!r.game)
})

test('empty weapons stay locked and sudden death only ranks surviving contenders',()=>{
  const g=match(3)
  const [a,b,c]=g.tanks
  a.ammo[1]=0
  assert.equal(act(g,'load',{weapon:1}),false)
  g.turn=15
  g.land.fill(450)
  a.y=b.y=450
  a.hp=b.hp=12
  b.damage=30
  c.hp=0
  c.damage=90
  act(g,'aim',{angle:180,power:100})
  act(g,'fire')
  rules.tick(g,500,human)
  assert.equal(g.phase,'impact')
  assert.equal(a.hp+b.hp,0)
  rules.tick(g,2000,human)
  assert.equal(g.phase,'results')
  assert.equal(g.winner,b.id)
})
