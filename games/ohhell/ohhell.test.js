import test from 'node:test'
import assert from 'node:assert/strict'
import {rules} from './rules.js'
import {arcade,seeded,finish} from '../../kit/testing.js'
import {trickWinner} from '../../kit/tricks.js'

const seats=[5,1,6].map(id=>({id,name:'Seat '+id,bot:false}))
const start=(options={})=>rules.start({players:seats,options,now:0,random:seeded()})
const act=(g,m,id=g.turn)=>rules.input(g,id,{step:g.step,...m},g.at+1)
const bid=(g,n)=>act(g,{type:'bid',bid:n})
const play=(g,card)=>act(g,{type:'play',card})
const advance=g=>rules.tick(g,g.until,()=>false)

test('dealer hook, clockwise gaps, stale and invalid actions',()=>{
  const g=start()
  assert.equal(g.turn,1)
  assert.equal(g.dealer,5)
  assert.equal(rules.input(g,1,null,0),false)
  assert.equal(rules.input(g,1,{type:'bid',bid:0},0),false)
  for(const n of [undefined,NaN,Infinity,1e90,-1,2,.5,'1',[],{},true,null])assert.equal(bid(g,n),false)
  for(const id of [2,6,5,null,'1'])assert.equal(act(g,{type:'bid',bid:0},id),false)
  assert.equal(play(g,g.seats[1].hand[0]),false)
  const step=g.step
  assert.ok(bid(g,1))
  assert.equal(act(g,{type:'bid',bid:0,step}),false)
  assert.ok(bid(g,0))
  assert.equal(rules.view(g,5).blocked,0)
  assert.equal(bid(g,0),false)
  assert.ok(bid(g,1))
  assert.equal(g.turn,1)
  assert.equal(bid(g,0),false)
  for(const c of [undefined,null,NaN,1e99,'1',[],{},g.up,g.seats[2].hand[0]])assert.equal(play(g,c),false)
  const free=start({hook:false})
  assert.ok(bid(free,0)&&bid(free,0)&&bid(free,1))
  const under=start()
  assert.ok(bid(under,0)&&bid(under,0))
  assert.equal(bid(under,1),false)
  const over=start()
  assert.ok(bid(over,1)&&bid(over,1)&&bid(over,0))
})

test('follow suit, trump zero, highest trump leads next, ace high without trump',()=>{
  const g=start()
  g.size=2
  g.trump=0
  g.seats[0].hand=[1,26]
  g.seats[1].hand=[13,39]
  g.seats[2].hand=[25,0]
  assert.ok(bid(g,0)&&bid(g,1)&&bid(g,0))
  assert.ok(play(g,13))
  assert.deepEqual(rules.view(g,6).legal,[25])
  assert.equal(play(g,0),false)
  assert.ok(play(g,25)&&play(g,1))
  assert.equal(g.winner,5)
  assert.equal(play(g,26),false)
  assert.ok(advance(g))
  assert.equal(g.turn,5)
  assert.ok(play(g,26)&&play(g,39)&&play(g,0))
  assert.equal(g.winner,6)
  assert.equal(trickWinner([{card:1},{card:0},{card:12},{card:13}],null).card,0)
})

test('zero bids, both miss rules, shared win and fresh rematch',()=>{
  for(const miss of [0,1]){
    const g=start({miss})
    g.trump=null
    g.seats.forEach((p,i)=>p.hand=[i===1?0:12-i])
    assert.ok(bid(g,0)&&bid(g,0)&&bid(g,0))
    assert.ok(play(g,0)&&play(g,10)&&play(g,12))
    g.round=g.track.length
    advance(g)
    assert.deepEqual(g.seats.map(p=>p.score),[10,miss,10])
    assert.deepEqual(g.winners,[5,6])
    assert.equal(rules.view(g,null).status,'Shared victory!')
    assert.equal(rules.tick(g,1e9,()=>true),false)
    const fresh=rules.start({players:seats,previous:g,now:3000,random:seeded()})
    assert.equal(fresh.dealer,1)
    assert.ok(fresh.step>g.step&&fresh.seats.every(p=>!p.score))
  }
})

test('automatic seats use only their hand and public information and yield on return',()=>{
  const a=start(),b=start()
  b.seats[0].hand=[13]
  b.seats[2].hand=[24]
  for(const g of [a,b]){
    assert.equal(rules.tick(g,2000,id=>id===6),false)
    assert.ok(rules.tick(g,2000,id=>id===1))
    assert.ok(bid(g,0))
    assert.ok(bid(g,rules.view(g,5).blocked===0?1:0))
    assert.equal(rules.tick(g,5000,()=>false),false)
    assert.ok(play(g,g.seats[1].hand[0]))
  }
  assert.equal(a.seats[1].bid,b.seats[1].bid)
})

test('bot games climb and descend, deal unique cards and score every hand exactly once',()=>{
  for(const n of [3,4,5,6,7])for(const length of ['short','normal','full']){
    const players=Array.from({length:n},(_,id)=>({id,name:'Bot '+id,bot:true}))
    const g=rules.start({players,options:{length},now:0,random:seeded(n*91+length.length)})
    const peak=length==='short'?3:length==='normal'?14-n:Math.floor(52/n)
    assert.equal(g.track.length,2*peak-1)
    let round=0,scored=0
    const scores=players.map(()=>0)
    finish(rules,g,{step:250,each(g){
      if(g.round!==round){
        round++
        assert.equal(g.size,Math.min(round,2*peak-round))
        const cards=g.seats.flatMap(p=>p.hand)
        assert.equal(new Set(cards).size,n*g.size)
        assert.ok(!cards.includes(g.up))
        assert.equal(g.up===null,n*g.size===52)
      }
      if(scored===round||!['score','results'].includes(g.phase))return
      scored++
      assert.notEqual(g.seats.reduce((s,p)=>s+p.bid,0),g.size)
      assert.equal(g.seats.reduce((s,p)=>s+p.taken,0),g.size)
      for(const p of g.seats){
        assert.ok(Number.isInteger(p.bid)&&p.bid>=0&&p.bid<=g.size)
        if(p.bid===p.taken)scores[p.id]+=10+p.bid
        assert.equal(p.score,scores[p.id])
      }
    }})
    assert.equal(scored,g.track.length)
    assert.deepEqual(g.winners,players.filter(p=>scores[p.id]===Math.max(...scores)).map(p=>p.id))
  }
})

test('raw frames isolate hands, enforce turns, restore by token and return to lobby',async t=>{
  const {play}=await arcade(t)
  const {tv,pads,rejoin}=await play('ohhell',3)
  const hands=pads.map(p=>p.last.game.hand)
  const step=tv.last.game.step
  pads[0].send({type:'bid',bid:1,step})
  for(const id of [1,2,0]){
    const p=pads[id]
    const {game}=await p.wait(r=>r.game.turn===id)
    p.send({type:'bid',bid:0,step:game.step})
  }
  const {game}=await tv.wait(r=>r.game.phase==='play')
  assert.deepEqual(game.seats.map(p=>p.bid),[0,0,0])
  pads[2].send({type:'play',card:hands[2][0],step:game.step})
  pads[1].close()
  await tv.wait(r=>!r.players[1].online)
  const again=await rejoin(pads[1])
  const joined=await again.wait(r=>r.me===1)
  assert.deepEqual(joined.game.hand,hands[1])
  assert.deepEqual(joined.game.legal,hands[1])
  assert.deepEqual(joined.game.trick,[])
  again.send({type:'play',card:hands[1][0],step:game.step})
  await tv.wait(r=>r.game.turn===2)
  await again.wait(r=>r.game.turn===2)
  for(const c of [tv,...pads,again])for(const raw of c.frames){
    const {game:v,me}=JSON.parse(raw)
    if(!v)continue
    assert.doesNotMatch(raw,/"(hands|deck|random|pool|ids)":/)
    assert.ok(v.seats.every(p=>!('hand' in p)))
    if(me===null)assert.doesNotMatch(raw,/"(hand|legal)":/)
    else{
      assert.deepEqual(v.hand,v.trick.some(t=>t.id===me)?[]:hands[me])
      assert.deepEqual(v.legal,v.phase==='play'&&v.turn===me?hands[me]:undefined)
    }
  }
  pads[0].send({type:'lobby'})
  await tv.wait(r=>!r.game)
})

test('only the owner sees a hand, through collection, scores and results',()=>{
  const g=start({length:'short'})
  const phases=new Set()
  let last
  finish(rules,g,{each(g){
    if(last===g.step)return
    last=g.step
    phases.add(g.phase)
    const tv=rules.view(g,null)
    assert.doesNotMatch(JSON.stringify(tv),/"(hand|legal|hands|deck)":/)
    assert.deepEqual(rules.view(g,99),tv)
    for(const p of g.seats){
      const {hand,legal,...shared}=rules.view(g,p.id)
      assert.deepEqual(shared,tv)
      assert.deepEqual(hand,['results','score'].includes(g.phase)?undefined:p.hand)
      if(p.id!==g.turn||g.phase!=='play')assert.equal(legal,undefined)
      else assert.ok(legal.length&&legal.every(c=>hand.includes(c)))
    }
  }})
  assert.deepEqual([...phases],['bid','play','collect','score','results'])
})
