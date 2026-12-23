import test from 'node:test'
import assert from 'node:assert/strict'
import {arcade,seeded,finish} from '../../kit/testing.js'
import {rules} from './rules.js'
import {targets} from './moves.js'
import {positions} from './view.js'

const start=(seed=1,draw=1)=>rules.start({players:[{id:6}],options:{draw},now:0,random:seeded(seed)})
const act=(g,type,fields={})=>rules.input(g,6,{type,rev:g.cue.id,...fields},500)
const move=(g,from,index,to)=>act(g,'move',{from,index,to})

test('only kings fill spaces, alternate down, same suit up, expose and undo a run',()=>{
  const g=start()
  g.piles=[[1,12,24],[11,23],[0],[26],[27],[5],[18],[],[],[],[],[]]
  g.down=[1,0,0,0,0,0,0]
  assert.equal(move(g,0,0,1),false)
  assert.equal(move(g,0,1,8),false)
  assert.equal(move(g,2,0,9),false)
  assert.equal(move(g,4,0,10),false)
  assert.equal(move(g,3,0,10),true)
  assert.equal(move(g,4,0,10),true)
  assert.equal(move(g,10,0,4),false)
  assert.equal(move(g,0,2,3),false)
  assert.equal(move(g,0,1,3),true)
  assert.deepEqual(g.piles[3],[12,24])
  assert.equal(g.down[0],0)
  assert.equal(act(g,'undo'),true)
  assert.equal(g.down[0],1)
  assert.equal(g.moves,2)
  assert.deepEqual(targets([[5],[6],[19],[21],[],[],[],[],[],[],[],[]],0,0),[2])
})

test('draw three, short packet, waste top only, unlimited recycling and undo',()=>{
  const g=start(18,3)
  g.stock=[0,1,2,3,4]
  for(let i=0;i<20;i++){
    act(g,'draw')
    assert.deepEqual(g.piles[7],[4,3,2])
    act(g,'draw')
    assert.deepEqual(g.piles[7],[4,3,2,1,0])
    assert.equal(move(g,7,3,8),false)
    assert.deepEqual(rules.view(g,6,0).piles[7],[null,null,2,1,0])
    act(g,'draw')
    assert.deepEqual(g.stock,[0,1,2,3,4])
  }
  for(let i=0;i<60;i++)assert.ok(act(g,'undo'))
  assert.equal(g.moves,0)
  assert.equal(act(g,'undo'),false)
})

test('reject wrong seat, stale input, malformed values and unconfirmed deals',()=>{
  const g=start(),before=structuredClone(rules.view(g,null,0))
  for(const bad of [null,undefined,NaN,Infinity,-1,1e30,'0',{},[]]){
    for(const key of ['from','index','to'])assert.equal(act(g,'move',{from:0,index:0,to:1,[key]:bad}),false)
  }
  assert.equal(rules.input(g,7,{type:'draw',rev:1},0),false)
  assert.equal(rules.input(g,6,null,0),false)
  assert.equal(act(g,'draw',{rev:0}),false)
  assert.equal(act(g,'new',{confirm:1}),false)
  assert.deepEqual(rules.view(g,null,0),before)
  act(g,'draw')
  assert.ok(act(g,'new',{confirm:true}))
  assert.equal(g.moves,0)
  assert.equal(g.history.length,0)
  assert.notDeepEqual(g.piles,before.piles)
})

test('finish, freeze score, rematch and keep all 52 cards',()=>{
  for(const draw of [1,3])for(const seed of [2,45,73,99]){
    const g=start(seed,draw)
    const now=finish(rules,g,{limit:250000,step:100,each:g=>{
      assert.equal(new Set([...g.piles.flat(),...g.stock]).size,52)
    }})
    assert.equal(g.phase,'results')
    assert.ok(g.moves>=52)
    assert.equal(rules.view(g,6,now+5000).seconds,Math.floor(g.ended/1000))
    assert.equal(act(g,'draw'),false)
    assert.equal(act(g,'undo'),false)
    const next=rules.start({players:[{id:6}],previous:g,random:seeded(seed),options:{draw},now})
    assert.notEqual(next.seed,g.seed)
    assert.equal(next.moves,0)
  }
})

test('longest columns fit each table',()=>{
  const g=start()
  g.piles[6]=[...Array(6).fill(null),...Array.from({length:13},(_,i)=>12-i+i%2*13)]
  for(const [w,h] of [[320,350],[390,652],[844,220],[1296,720]]){
    const {cards}=positions(g,w,h,w!==1296)
    for(const a of cards)assert.ok(a.y+a.h<=h+1&&a.x+a.w<=w+1&&a.edge>0)
  }
})

test('spectator cannot play, private cards stay out of raw frames, rejoin and return',async t=>{
  const {play}=await arcade(t)
  const {pads:[p],tv,rejoin}=await play('solitaire',1,0,{draw:3})
  tv.send({type:'draw',rev:1})
  await tv.wait(r=>r.game.seconds>=1)
  assert.equal(tv.last.game.moves,0)
  p.send({type:'draw',rev:1})
  const r=await p.wait(r=>r.game.moves===1)
  p.close()
  await tv.wait(r=>!r.players[0].online)
  const back=await rejoin(p)
  await back.wait(s=>s.me===r.me)
  assert.deepEqual(back.last.game.piles,r.game.piles)
  back.send({type:'undo',rev:2})
  await tv.wait(r=>r.game.cue.id===3)
  for(const client of [tv,p,back])for(const raw of client.frames){
    const {game}=JSON.parse(raw)
    if(!game)continue
    assert.doesNotMatch(raw,/"(history|seed|queue|deck|cards|random)":/)
    assert.ok(!('down' in game))
    if(game.last)assert.equal(game.last.down,0)
    assert.equal(game.stock,24-3*game.moves)
    assert.equal(game.piles.flat().filter(v=>v!==null).length,7+3*game.moves)
    for(let i=0;i<7;i++)assert.deepEqual(game.piles[i].slice(0,i),Array(i).fill(null))
  }
  back.send({type:'lobby'})
  await tv.wait(r=>!r.game)
})

test('a blocked draw-three sweep stays playable, and a free sweep can be undone',()=>{
  const g=start(3,3)
  g.down.fill(0)
  g.piles=Array.from({length:12},()=>[])
  for(let i=0;i<4;i++)g.piles[8+i]=Array.from({length:i?13:10},(_,j)=>i*13+j)
  g.stock=[12,11,10]
  assert.ok(act(g,'draw'))
  assert.equal(g.phase,'play')
  assert.ok(act(g,'undo'))
  g.stock.reverse()
  assert.ok(act(g,'draw'))
  assert.equal(g.phase,'finish')
  assert.equal(act(g,'draw'),false)
  assert.equal(act(g,'hint'),false)
  assert.ok(rules.tick(g,700,()=>false))
  assert.equal(g.piles[8].length,11)
  assert.ok(act(g,'undo'))
  assert.equal(g.phase,'play')
  assert.deepEqual(g.stock,[10,11,12])
  assert.equal(g.moves,0)
  assert.equal(g.piles[8].length,10)
})

test('hint and public frames are independent of hidden identities',()=>{
  const a=start(),b=start()
  b.stock.reverse()
  const card=b.piles[4][0]
  b.piles[4][0]=b.stock[3]
  b.stock[3]=card
  for(const g of [a,b])assert.ok(act(g,'hint'))
  assert.deepEqual(rules.view(a,null,600),rules.view(b,6,600))
  assert.equal(a.moves,0)
  assert.equal(a.history.length,0)
})
