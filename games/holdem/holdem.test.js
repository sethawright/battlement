import test from 'node:test'
import assert from 'node:assert/strict'
import {arcade,finish,seeded} from '../../kit/testing.js'
import {rules,pots} from './rules.js'
import {evaluate} from './hand.js'

const cards=s=>s.split(' ').map(c=>'A23456789TJQK'.indexOf(c[0])+13*'shdc'.indexOf(c[1]))
const rank=s=>evaluate(cards(s))
const game=(n=2,seed=1)=>rules.start({players:Array.from({length:n},(_,id)=>({id,name:'Seat'+id})),now:0,random:seeded(seed)})
const move=(g,type='call',to)=>assert.ok(rules.input(g,g.turn,{type,to,serial:g.serial},g.until-29000))
const tick=g=>rules.tick(g,g.until,()=>false)
function nextStreet(g){
  while(g.phase==='bet')move(g)
  tick(g)
}
function stack(p,n){
  p.initial=n
  p.stack=n-p.bet
}

test('all nine hand categories, wheel, steel wheel and rank comparisons',()=>{
  const examples=[
    'As Kh Qd 9h 8c 3s 2d','As Ah Qd 9h 8c 3s 2d','As Ah Qd Qh 8c 3s 2d',
    'As Ah Ad Qh 8c 3s 2d','As 2h 3d 4h 5c Js Qd','As 2s 3s 4s 6s Js Qd',
    'As Ah Ad Kh Ks Kd Qd','As Ah Ad Ac Ks Kd Qd','As 2s 3s 4s 5s Js Qd'
  ].map(rank)
  assert.deepEqual(examples.map(e=>e.name),['High card','Pair','Two pair','Three of a kind','Straight','Flush','Full house','Four of a kind','Straight flush'])
  for(let i=1;i<9;i++)assert.ok(examples[i].score>examples[i-1].score)
  assert.deepEqual(examples[6].best,cards('As Ah Ad Kh Ks'))
  assert.deepEqual(examples[8].best,cards('5s 4s 3s 2s As'))
  assert.ok(rank('As 2h 3d 4h 5c 6s Qd').score>examples[4].score)
  for(const [a,b] of [
    ['Kh Kd As Td 9s 3h 2c','Kh Kd As Td 8s 3h 2c'],
    ['Ah Ad Kh Ks Qh Qc 2d','Ah Ad Kh Ks Jh Jc 9d'],
    ['Ah Ad Ac As Qh Qc 2d','Ah Ad Ac As Jh Jc 9d'],
    ['Ah Qh Jh 8h 6h 5h 2d','Ah Qh Jh 8h 5h 3c 9d'],
    ['Ah 2h 3h 4h 5h 6h 7h','Ah 2h 3h 4h 5h 6h 7c']
  ])assert.ok(rank(a).score>rank(b).score)
  assert.equal(rank('Th Jh Qh Kh Ah 2d 2c').score,rank('Th Jh Qh Kh Ah As Ac').score)
})

test('heads-up button acts first preflop, last after flop, then rotates',()=>{
  const g=game(),button=g.button
  assert.equal(g.sb,button)
  assert.equal(g.turn,button)
  assert.equal(g.seats[button].bet,10)
  move(g)
  assert.equal(g.turn,g.bb)
  nextStreet(g)
  assert.equal(g.turn,g.bb)
  move(g,'fold')
  tick(g)
  assert.equal(g.seats[button].shown,false)
  tick(g)
  assert.notEqual(g.button,button)
  assert.equal(g.turn,g.button)
})

test('short raises do not reopen action until their cumulative size is a full raise',()=>{
  for(const size of [135,160]){
    const g=game(4)
    stack(g.seats[g.button],110)
    stack(g.seats[g.sb],size)
    move(g,'raise',90)
    move(g,'raise',110)
    move(g,'raise',size)
    move(g)
    const a=rules.view(g,g.turn).controls
    assert.equal(a.call,size-90)
    assert.equal(a.min,size===135?0:230)
    if(size===135)assert.equal(rules.input(g,g.turn,{type:'raise',serial:g.serial,to:205},0),false)
  }
})

test('uncalled overbet returned, only live cards exposed, board runs out',()=>{
  const g=game(3),short=g.seats[g.bb]
  stack(short,175)
  move(g,'raise',850)
  move(g,'fold')
  move(g)
  tick(g)
  assert.equal(g.phase,'runout')
  assert.equal(g.seats[g.button].stack,825)
  assert.equal(g.pots[0].amount,360)
  assert.equal(rules.view(g,null).seats.filter(p=>p.cards).length,2)
  for(const n of [3,4,5]){tick(g);assert.equal(g.board.length,n)}
  tick(g)
  assert.equal(g.phase,'award')
})

test('folded chips fund every covered layer',()=>{
  const ps=[50,125,240,240,160].map((total,i)=>({total,fold:i===4}))
  assert.deepEqual(pots(ps).map(p=>[p.amount,p.eligible.length]),[[250,4],[300,3],[265,2]])
})

test('odd chip goes clockwise after button when the board plays',()=>{
  const g=game(3)
  move(g,'raise',41)
  move(g)
  move(g)
  tick(g)
  move(g)
  move(g,'fold')
  nextStreet(g)
  nextStreet(g)
  g.board=cards('Th Jh Qh Kh Ah')
  g.seats.forEach((p,i)=>p.hole=[i+1,i+6])
  nextStreet(g)
  while(g.phase==='showdown')tick(g)
  assert.equal(g.seats[g.sb].won,62)
  assert.equal(g.seats[g.button].won,61)
  assert.equal(g.seats[g.bb].shown,false)
})

test('river aggressor shows first and losing caller mucks',()=>{
  const g=game()
  for(let i=0;i<3;i++)nextStreet(g)
  g.board=cards('2s 4c 5d 8h Js')
  g.seats[g.button].hole=cards('Jd Jc')
  g.seats[g.bb].hole=cards('9c Tc')
  move(g)
  move(g,'raise',50)
  nextStreet(g)
  assert.ok(g.seats[g.button].shown)
  tick(g)
  const loser=rules.view(g,null).seats[g.bb]
  assert.equal(loser.action,'Muck')
  assert.equal(loser.cards,undefined)
  assert.equal(loser.best,undefined)
})

test('simultaneous busts use opening stacks, ties share rank and heads-up BB advances',()=>{
  const g=game(5)
  const order=[0,1,2,3,4].map(i=>g.seats[(g.bb+i)%5])
  order.forEach((p,i)=>stack(p,[300,400,100,100,200][i]))
  move(g,'raise',400)
  nextStreet(g)
  g.board=cards('2s 4c 5d 8h Js')
  order.forEach((p,i)=>p.hole=cards(['Jd Jc','9c Tc','9d Td','9h Th','9s Ts'][i]))
  tick(g)
  assert.deepEqual(order.map(p=>p.stack),[1000,100,0,0,0])
  assert.deepEqual(order.slice(2).map(p=>p.place),[4,4,3])
  while(g.phase==='award')tick(g)
  assert.equal(g.bb,order[1].i)
  assert.equal(g.button,order[0].i)
})

test('short blind posted all-in cannot force a full blind heads-up',()=>{
  const g=game()
  move(g,'fold')
  tick(g)
  g.seats[g.sb].stack=6
  tick(g)
  assert.equal(g.seats[g.bb].bet,6)
  assert.equal(g.phase,'collect')
  tick(g)
  assert.equal(g.pots[0].amount,12)
})

test('bad messages, stale turns and deadlines',()=>{
  const g=game()
  const old=JSON.stringify(g)
  for(const m of [null,{},...[-1,0,39,NaN,Infinity,1e30,50.2,'50',{},null,undefined].map(to=>({type:'raise',to,serial:g.serial})),
    {type:'fold',serial:0},{type:'deal',serial:1}])assert.equal(rules.input(g,g.turn,m,1),false)
  assert.equal(JSON.stringify(g),old)
  assert.equal(rules.input(g,g.turn,{type:'call',serial:1},30000),false)
  tick(g)
  assert.equal(g.seats[g.button].action,'folds')
  assert.equal(rules.input(g,g.button,{type:'call',serial:1},1),false)
  const h=game()
  move(h)
  tick(h)
  assert.equal(h.seats[h.bb].action,'checks')
})

test('seeded tournaments conserve all chips at every step, including auto seats',()=>{
  for(let seed=1;seed<=42;seed++){
    const n=2+seed%7,g=game(n,seed)
    g.seats.forEach((p,i)=>p.bot=seed%2===0||i!==0)
    finish(rules,g,{step:500,each:g=>{
      assert.equal(g.seats.reduce((s,p)=>s+p.stack+p.total,0),1000*n)
      assert.ok(g.seats.every(p=>p.stack>=0&&Number.isInteger(p.stack)&&p.total>=p.bet))
    }})
    assert.equal(g.seats.filter(p=>p.stack===n*1000).length,1)
  }
})

test('network enforces turns and private frames through reconnect and lobby',async t=>{
  const {play}=await arcade(t)
  const {tv,pads,rejoin}=await play('holdem',2)
  const {turn,serial}=tv.last.game
  const actor=pads[turn],other=pads[1-turn]
  const hole=actor.last.game.hole
  other.send({type:'fold',serial})
  actor.close()
  await tv.wait(r=>!r.players[turn].online)
  const again=await rejoin(actor)
  const frame=await again.wait(r=>r.game)
  assert.equal(frame.me,turn)
  assert.deepEqual(frame.game.hole,hole)
  assert.equal(frame.game.turn,turn)
  again.send({type:'fold',serial})
  await tv.wait(r=>r.game.phase==='award')
  for(const client of [tv,other,actor,again])for(const raw of client.frames){
    const {game}=JSON.parse(raw)
    if(!game)continue
    assert.doesNotMatch(raw,/"(pack|cards|rank|initial)":/)
    if(client===tv)assert.doesNotMatch(raw,/"hole":/)
    else assert.deepEqual(game.hole,client===other?other.last.game.hole:hole)
    if(client===tv||client===other)assert.ok(!raw.includes(JSON.stringify(hole)))
  }
  const leader=turn===0?again:other
  leader.send({type:'lobby'})
  await tv.wait(r=>!r.game)
})

test('three all-ins win distinct pots and an eliminated big blind leaves a dead small blind',()=>{
  const g=game(4)
  const [a,b,c,d]=[1,2,3,4].map(i=>g.seats[(g.bb+i)%4])
  stack(a,100)
  stack(b,200)
  stack(c,300)
  stack(d,300)
  move(g,'raise',100)
  move(g,'raise',200)
  move(g,'raise',300)
  nextStreet(g)
  assert.deepEqual(g.pots.map(p=>p.amount),[400,300,200])
  g.board=cards('3s 6c 8h Jc Qd')
  const players=[a,b,c,d]
  players.forEach((p,i)=>p.hole=cards(['Qh Qs','Js Jd','8s 8c','6h 6s'][i]))
  tick(g)
  assert.deepEqual([a.stack,b.stack,c.stack,d.stack],[400,300,200,0])
  while(g.phase==='award')tick(g)
  assert.equal(g.button,c.i)
  assert.equal(g.sb,d.i)
  assert.equal(g.bb,a.i)
  assert.equal(g.turn,b.i)
  assert.equal(g.seats.reduce((n,p)=>n+p.bet,0),20)
  move(g,'fold')
  move(g,'fold')
  tick(g)
  assert.equal(a.stack,400)
  assert.match(rules.view(g,null).status,/walk/)
})

test('river with an earlier all-in tables every live hand only when betting ends',()=>{
  const g=game(3)
  stack(g.seats[g.button],20)
  for(let i=0;i<3;i++)nextStreet(g)
  assert.ok(g.seats.every(p=>!p.shown))
  nextStreet(g)
  assert.ok(g.seats.every(p=>p.shown))
})

test('bot decisions do not depend on the hidden deal',()=>{
  const g=game(6),other=game(6)
  other.pack.reverse()
  for(const p of other.seats)if(p.i!==g.turn)p.hole=[0,13]
  const actor=g.turn
  for(const state of [g,other])rules.tick(state,2000,()=>true)
  assert.equal(g.seats[actor].action,other.seats[actor].action)
})
