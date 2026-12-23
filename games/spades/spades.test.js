import test from 'node:test'
import assert from 'node:assert/strict'
import {rules,legal,score,estimate,choose} from './rules.js'
import {seeded,finish,arcade} from '../../kit/testing.js'

const players=[5,2,7,0].map(id=>({id,name:'Player '+id,bot:false}))
const start=(options={})=>rules.start({players,random:seeded(),now:0,...options})
const move=(g,value)=>rules.input(g,g.turn,{type:g.phase,step:g.step,[g.phase==='bid'?'bid':'card']:value},100)

test('join order, clockwise bids, follow suit and trump',()=>{
  const g=start()
  assert.equal(g.dealer,0)
  assert.deepEqual(g.seats.map(p=>p.team),[0,1,0,1])
  for(const [i,p] of g.seats.entries()){
    assert.equal(g.turn,p.id)
    assert.ok(move(g,[0,2,3,13][i]))
  }
  assert.equal(g.turn,5)
  assert.deepEqual(g.teams.map(t=>t.bid),[3,15])
  const hands=[[13,0],[14,2],[1,26],[12,27]]
  g.seats.forEach((p,i)=>p.hand=hands[i])
  assert.deepEqual(legal(g,[2,3]),[2,3])
  assert.equal(move(g,0),false)
  assert.ok(move(g,13))
  assert.equal(move(g,2),false)
  assert.ok(move(g,14))
  assert.ok(move(g,1))
  assert.ok(g.broken)
  assert.ok(move(g,12))
  assert.equal(g.winner,0)
  assert.equal(move(g,27),false)
  rules.tick(g,g.until,()=>false)
  assert.equal(g.turn,0)
  assert.equal(g.teams[1].taken,1)
  assert.deepEqual(legal(g,[0,13]),[0,13])
})

test('malformed, stale, out of phase, wrong player and bot messages do nothing',()=>{
  const g=start()
  for(const type of ['bid','play']){
    const before=rules.view(g,g.turn),step=g.step
    for(const value of [undefined,null,Infinity,NaN,-1,1.1,1e20,'2',{},[3],type==='bid'?14:52]){
      assert.equal(rules.input(g,g.turn,{step,type,bid:value,card:value},0),false)
    }
    const valid={type,bid:2,card:before.legal?.[0],step}
    for(const m of [null,{},[],{...valid,step:step-1},{...valid,type:'other'}])
      assert.equal(rules.input(g,g.turn,m,0),false)
    for(const id of [null,2,34])assert.equal(rules.input(g,id,valid,0),false)
    assert.deepEqual(rules.view(g,g.turn),before)
    if(type==='bid')for(let i=0;i<4;i++)assert.ok(move(g,2))
  }
  const solo=start({players:players.slice(0,1)})
  assert.ok(move(solo,3))
  assert.equal(move(solo,2),false)
})

function hand(bids,taken,bags=0,points=[0,0]){
  const g=start()
  g.teams[0].bags=bags
  g.teams.forEach((t,i)=>t.score=points[i])
  g.seats.forEach((p,i)=>{
    p.bid=bids[i]
    p.taken=taken[i]
    g.teams[p.team].bid+=p.bid
    g.teams[p.team].taken+=p.taken
  })
  score(g,0)
  return g
}
test('nil scores separately, failed nil tricks cover a partner and earn bags',()=>{
  const [sun,moon]=hand([0,0,4,9],[2,0,3,8],9).teams
  assert.deepEqual(sun.detail,{contract:40,nil:-100,extra:1,penalty:100,add:-159})
  assert.equal(sun.bags,0)
  assert.equal(moon.score,10)
  const both=hand([0,0,0,0],[6,0,7,0],8)
  assert.equal(both.teams[0].score,-387)
  assert.equal(both.teams[0].bags,1)
  assert.equal(both.teams[1].score,200)
})
test('simultaneous target crossings, ties and the floor',()=>{
  const deal=points=>hand([3,3,3,3],[4,3,3,3],0,points)
  const g=deal([240,250])
  rules.tick(g,g.until,()=>true)
  assert.equal(g.phase,'results')
  assert.equal(g.winning,1)
  assert.equal(rules.tick(g,99999,()=>true),false)
  const tied=deal([239,240])
  rules.tick(tied,tied.until,()=>true)
  assert.equal(tied.phase,'bid')
  assert.equal(tied.turn,2)
  assert.equal(tied.round,2)
  // A tie-break still decides the match if both teams fall below target.
  tied.seats.forEach((p,i)=>Object.assign(p,{bid:i===3?5:4,taken:i?3:4}))
  tied.teams.forEach((t,i)=>Object.assign(t,{bid:8+i,taken:7-i}))
  score(tied,9000)
  assert.equal(tied.winning,0)
  const low=hand([10,4,10,3],[3,4,3,3])
  assert.equal(low.winning,1)
})
test('bots assess strength, protect nil, attack nil and avoid extra bags',()=>{
  assert.equal(estimate([1,2,14,15,16,17,27,28,29,40,41,42,43]),0)
  assert.ok(estimate([0,12,11,10,9,8,7,13,14,26,27,39,40])>=7)
  const g=start()
  for(const b of [2,2,0,3])move(g,b)
  const v=rules.view(g,5)
  v.legal=[14,13]
  v.trick=[{id:0,card:20}]
  assert.equal(choose(v,5),13)
  v.seats[2].bid=2
  v.seats[3].bid=0
  assert.equal(choose(v,5),14)
  v.seats[3].bid=3
  v.teams[0].taken=3
  assert.equal(choose(v,5),14)
})
test('auto fills only absent turns and seeded matches finish',()=>{
  const g=start()
  assert.equal(rules.tick(g,2000,id=>id===2),false)
  assert.ok(rules.tick(g,3000,id=>id===5))
  assert.equal(g.turn,2)
  assert.equal(rules.tick(g,5000,()=>false),false)
  for(const target of [200,300,500])for(let seed=1;seed<=8;seed++){
    const match=start({options:{target},players:[],random:seeded(seed)})
    finish(rules,match,{auto:()=>false,step:200})
    assert.ok(match.teams.some(t=>t.score>=target||t.score<=-200))
    assert.equal(match.teams[0].taken+match.teams[1].taken,13)
    assert.ok(match.teams.every(t=>t.bags>=0&&t.bags<10))
    assert.ok(match.teams[match.winning].score>match.teams[1-match.winning].score)
    assert.ok(match.seats.every(p=>p.hand.length===0))
  }
})

test('raw frames keep hands private, enforce turns and restore the seat by token',async t=>{
  const {play}=await arcade(t)
  const {tv,pads,rejoin}=await play('spades',4,0,{target:500})
  const hands=pads.map(p=>p.last.game.hand)
  assert.equal(new Set(hands.flat()).size,52)
  assert.equal(tv.last.game.target,500)
  pads[1].send({type:'bid',step:tv.last.game.step,bid:13})
  for(const [i,p] of pads.entries()){
    await p.wait(r=>r.game?.turn===i)
    p.send({type:'bid',step:p.last.game.step,bid:i})
  }
  await tv.wait(r=>r.game?.phase==='play')
  assert.deepEqual(tv.last.game.seats.map(p=>p.bid),[0,1,2,3])
  const old=pads[0]
  await old.wait(r=>r.game?.legal)
  pads[2].send({type:'play',step:tv.last.game.step,card:hands[2][0]})
  old.close()
  await tv.wait(r=>!r.players[0].online)
  const again=await rejoin(old)
  await again.wait(r=>r.me===0)
  assert.deepEqual(again.last.game.hand,hands[0])
  assert.deepEqual(again.last.game.legal,old.last.game.legal)
  assert.deepEqual(again.last.game.trick,[])
  const card=again.last.game.legal[0]
  again.send({type:'play',step:again.last.game.step,card})
  await tv.wait(r=>r.game?.turn===1&&r.game.phase==='play')
  for(const raw of tv.frames)assert.doesNotMatch(raw,/"(?:hands?|legal)":/)
  for(const p of [...pads,again])for(const raw of p.frames){
    const {game:v,me}=JSON.parse(raw)
    if(!v)continue
    assert.deepEqual(v.hand,hands[me].filter(c=>!v.trick.some(t=>t.card===c)))
    assert.ok(v.seats.every(q=>!q.hand&&!q.legal))
    assert.equal(!!v.legal,v.phase==='play'&&v.turn===me)
    for(const [i,h] of hands.entries())if(i!==me)assert.ok(!raw.includes(JSON.stringify(h)))
  }
  again.send({type:'lobby'})
  await tv.wait(r=>!r.game)
})
