import test from 'node:test'
import assert from 'node:assert/strict'
import {arcade,finish,seeded} from '../../kit/testing.js'
import {deal,seatOrder,followSuit,trickWinner} from '../../kit/tricks.js'
import {seatLayout} from '../../kit/trick-view.js'
import {deck,sortHand} from '../../kit/cards.js'
import {rules,legal,points,scoreDeal} from './rules.js'
import {frames} from './frames.js'

const players=[8,2,4,1].map(id=>({id,name:'Seat '+id,bot:false}))
const start=()=>rules.start({players,random:seeded(),now:0})
const play=(g,id,card)=>rules.input(g,id,{type:'play',step:g.step,card},10)
const pass=(g,p,cards)=>rules.input(g,p.id,{type:'pass',step:g.step,cards},5)

test('clockwise deal, gaps, spare cards and immutable inputs',()=>{
  const cards=Object.freeze([1,2,3,4,5,6,7])
  assert.deepEqual(deal(cards,3),[[1,4],[2,5],[3,6]])
  assert.deepEqual(deal(cards,4,1),[[1],[2],[3],[4]])
  assert.throws(()=>deal(cards,4,2))
  assert.deepEqual(seatOrder([8,2,4,1],4),[4,1,8,2])
  assert.throws(()=>seatOrder([8,2],7))
})
test('follow suit, ace high, trump including spades and custom ranking',()=>{
  const hand=Object.freeze([0,22,35,14])
  const trick=[14,0,26,13,25].map((card,id)=>({card,id}))
  assert.deepEqual(followSuit(hand,trick),[22,14])
  assert.deepEqual(followSuit(hand,[]),hand)
  assert.deepEqual(followSuit([0,35],trick),[0,35])
  assert.equal(trickWinner([]),null)
  assert.equal(trickWinner(trick).id,3)
  assert.equal(trickWinner(trick,0).id,1)
  assert.equal(trickWinner(trick,2).id,2)
  assert.equal(trickWinner(trick,null,c=>c%13).id,4)
})
test('3–7 seats and plays have separate space on the TV',()=>{
  for(let n=3;n<=7;n++){
    const pos=seatLayout(n)
    for(const p of pos){
      assert.ok(p.x>=155&&p.x<=1141&&p.y>=55&&p.y<=665)
      for(const q of pos){
        if(p===q)continue
        assert.ok(Math.abs(p.x-q.x)>=310||Math.abs(p.y-q.y)>=110)
        const w=n>5?98:120
        assert.ok(Math.abs(p.u-q.u)>=w||Math.abs(p.v-q.v)>=1.42*w)
      }
    }
  }
  assert.deepEqual(new Set(frames().map(r=>r.game.phase)),new Set(['pass','play','collect','score','results']))
})
test('first trick, void exception, closed hearts and the queen',()=>{
  const g={number:1,trick:[],broken:false}
  assert.deepEqual(legal(g,[40,11,0]),[40])
  g.trick=[{card:40}]
  assert.deepEqual(legal(g,[39,11,13]),[39])
  assert.deepEqual(legal(g,[0,11,13]),[0])
  assert.deepEqual(legal(g,[11,13]),[11,13])
  g.number=2
  g.trick=[]
  assert.deepEqual(legal(g,[11,13,14]),[11])
  assert.deepEqual(legal(g,[13,14]),[13,14])
  g.broken=true
  assert.deepEqual(legal(g,[11,13]),[11,13])
  assert.equal(points(11),13)
  assert.equal(deck(seeded()).reduce((sum,c)=>sum+points(c),0),26)
})
test('invalid passes and plays cannot mutate a hand or replay a step',()=>{
  const g=start(),p=g.seats[0],a=p.hand.slice(0,3)
  for(const cards of [null,NaN,{},1,'123',[],[a[0],a[0],a[1]],[...a,4],
    [a[0],a[1],NaN],[...a.slice(1),1e20],Array(20000),Array(3)])assert.equal(pass(g,p,cards),false)
  assert.equal(rules.input(g,p.id,null,0),false)
  assert.equal(play(g,p.id,40),false)
  assert.equal(pass(g,p,a),true)
  assert.equal(pass(g,p,a),false)
  const before=g.seats.map(q=>q.hand.slice())
  for(const q of g.seats.slice(1))assert.ok(pass(g,q,q.hand.slice(0,3)))
  g.seats.forEach((q,i)=>assert.deepEqual(q.hand,sortHand(before[i].slice(3).concat(before[(i+3)%4].slice(0,3)))))
  for(const c of [NaN,null,[],{},'40',1e30,-1,11,undefined])assert.equal(play(g,g.turn,c),false)
  assert.equal(play(g,99,40),false)
  assert.equal(rules.input(g,g.turn,{type:'play',card:40,step:g.step-1},10),false)
  assert.ok(play(g,g.turn,40))
  const next=g.seats.find(q=>q.id===g.turn)
  if(next.hand.some(c=>c>=39))assert.equal(play(g,next.id,next.hand.find(c=>c<39)),false)
  assert.equal(g.trick.length,1)
})
test('shooting the moon awards 26 to each rival, target is inclusive, ties share',()=>{
  const g=start()
  g.seats[0].taken=26
  scoreDeal(g,0)
  assert.deepEqual(g.seats.map(p=>p.score),[0,26,26,26])
  g.seats.forEach((p,i)=>Object.assign(p,{score:[48,20,19,32][i],taken:[2,3,4,17][i]}))
  scoreDeal(g,0)
  rules.tick(g,5000,()=>true)
  assert.deepEqual(g.winners,[2,4])
  assert.equal(rules.view(g,null).status,'Shared victory!')
})
test('solo fill, disconnected players and multiple complete bot matches',()=>{
  for(let seed=1;seed<=14;seed++){
    const target=seed%2?100:50
    const g=rules.start({now:0,random:seeded(seed),options:{target},players:seed===1?[players[0]]:
      players.map(p=>({...p,bot:true}))})
    assert.equal(g.seats.length,4)
    let last=0,cycle=[]
    finish(rules,g,{each(g){
      if(last===g.round)return
      last=g.round
      cycle.push(rules.view(g,null).direction)
      assert.equal(new Set(g.seats.flatMap(p=>p.hand)).size,52)
      assert.equal(g.phase,last%4?'pass':'play')
    }})
    if(target===100)assert.deepEqual(cycle.slice(0,4),['left','right','across','hold'])
    const scores=g.seats.map(p=>p.score)
    assert.ok(Math.max(...scores)>=target)
    assert.equal(g.seats.find(p=>p.id===g.winners[0]).score,Math.min(...scores))
    assert.ok(g.seats.every(p=>!p.hand.length))
  }
})
test('wire privacy, simultaneous exchange, token recovery, turn enforcement and lobby',async t=>{
  const {play}=await arcade(t)
  const {pads,tv,rejoin}=await play('hearts',4,0,{target:100})
  const hands=pads.map(p=>p.last.game.hand)
  assert.equal(new Set(hands.flat()).size,52)
  assert.equal(tv.last.game.target,100)
  for(const [i,p] of pads.entries())p.send({type:'pass',cards:hands[i].slice(0,3),step:0})
  await Promise.all([tv,...pads].map(p=>p.wait(r=>r.game?.phase==='play')))
  for(const [i,p] of pads.entries()){
    assert.deepEqual(p.last.game.received,hands[(i+3)%4].slice(0,3))
    for(const raw of p.frames){
      const v=JSON.parse(raw).game
      if(!v)continue
      assert.doesNotMatch(raw,/"(?:pass|hands|passes)":/)
      assert.deepEqual(v.hand,v.phase==='pass'?hands[i]:sortHand(hands[i].slice(3).concat(hands[(i+3)%4].slice(0,3))))
      assert.ok(v.seats.every(s=>!s.hand&&!s.received))
    }
  }
  const {turn,step}=tv.last.game
  const wrong=pads[(turn+1)%4]
  wrong.send({type:'play',step,card:wrong.last.game.hand[0]})
  const old=pads[turn]
  old.close()
  await tv.wait(r=>!r.players.find(p=>p.id===turn).online)
  const again=await rejoin(old)
  await again.wait(r=>r.me===turn)
  assert.deepEqual(again.last.game.hand,old.last.game.hand)
  assert.deepEqual(again.last.game.legal,[40])
  assert.deepEqual(again.last.game.trick,[])
  again.send({type:'play',step,card:40})
  await tv.wait(r=>r.game.trick.length===1)
  for(const raw of tv.frames)assert.doesNotMatch(raw,/"(?:hand|received|pass|legal|reason|recipient|hands|passes)":/)
  const leader=[again,...pads].find(p=>p.last.me===tv.last.leader)
  leader.send({type:'lobby'})
  await tv.wait(r=>!r.game)
})

test('the queen alone does not break hearts and collection credits the lead suit',()=>{
  const g=start()
  Object.assign(g,{phase:'play',number:2,turn:8})
  const hands=[[36,13],[11,1],[26,14],[27,15]]
  g.seats.forEach((p,i)=>p.hand=hands[i])
  assert.ok(play(g,8,36))
  assert.ok(play(g,2,11))
  assert.equal(g.broken,false)
  assert.ok(play(g,4,26))
  assert.ok(play(g,1,27))
  assert.equal(g.phase,'collect')
  assert.equal(g.winner,4)
  assert.equal(play(g,4,14),false)
  assert.equal(g.seats[2].taken,0)
  rules.tick(g,g.until,()=>false)
  assert.equal(g.seats[2].taken,13)
  assert.equal(g.turn,4)
  assert.ok(play(g,4,14))
  assert.equal(g.broken,true)
})
test('auto takes only missing seats and yields the next decision on return',()=>{
  const g=start()
  const away=id=>id===8
  assert.equal(rules.tick(g,1000,away),false)
  assert.ok(rules.tick(g,2000,away))
  assert.equal(rules.tick(g,3000,away),false)
  assert.deepEqual(g.seats.map(p=>!!p.pass),[true,false,false,false])
  for(const p of g.seats.slice(1))pass(g,p,p.hand.slice(0,3))
  const view=rules.view(g,g.turn)
  assert.equal(rules.tick(g,5000,()=>false),false)
  assert.equal(view.hand.length,13)
  assert.equal(view.received.length,3)
  assert.ok(play(g,g.turn,view.legal[0]))
})
