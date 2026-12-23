import test from 'node:test'
import assert from 'node:assert/strict'
import {startCrib,cribView,cribInput,advanceCrib,scoreHand,pegScore} from './cribbage.js'

const seats=[3,0,2,1].map(id=>({id,name:'P'+id,bot:true}))
test('29 hand, double runs and crib flush rules',()=>{
  assert.deepEqual(scoreHand([4,17,30,49],43),{fifteens:16,pairs:12,runs:0,flush:0,nobs:1})
  assert.equal(scoreHand([1,2,15,3],4).runs,8)
  assert.equal(scoreHand([0,1,2,3],17).flush,4)
  assert.equal(scoreHand([0,1,2,3],17,true).flush,0)
  assert.equal(scoreHand([0,1,2,3],4,true).flush,5)
})
test('pegging scores suffix runs, simultaneous fifteens and triples, 31 and quads',()=>{
  assert.deepEqual(pegScore([9,2,0,1]),{run:3})
  assert.deepEqual(pegScore([4,17,30]),{15:2,pairs:6})
  assert.deepEqual(pegScore([0,9,10,11]),{31:2,run:3})
  assert.deepEqual(pegScore([0,13,26,39]),{pairs:12})
})
for(const n of [2,3,4]){
  test(n+' seats keep hands private, reject invalid requests and count in dealer order',()=>{
    const g=startCrib(seats.slice(0,n),0)
    const size=n===2?6:5
    const hands=g.seats.map(s=>cribView(g,s.id).hand)
    assert.equal(new Set(hands.flat()).size,n*size)
    assert.equal(cribView(g,null).hand,undefined)
    assert.equal(g.starter,null)
    assert.equal(g.crib,undefined)
    assert.equal(cribInput(g,3,{deal:1,type:'discard',cards:hands[1].slice(4)}),false)
    assert.equal(cribInput(g,3,{deal:1,type:'discard',cards:[hands[0][0],hands[0][0]]}),false)
    for(let i=0;i<n;i++)assert.ok(cribInput(g,g.seats[i].id,{deal:1,type:'discard',cards:hands[i].slice(4)}))
    assert.equal(g.turn,1)
    assert.equal(cribInput(g,3,{deal:1,type:'play',card:hands[0][0]}),false)
    for(let i=0;i<4*n;i++)assert.ok(advanceCrib(g))
    assert.equal(g.phase,'count')
    for(let i=1;i<=n;i++){
      advanceCrib(g)
      assert.deepEqual(g.show.cards,hands[i%n].slice(0,4))
    }
    advanceCrib(g)
    assert.equal(g.show.cards.length,4)
    assert.ok(g.note.startsWith('P3 · Crib'))
    advanceCrib(g)
    assert.equal(g.dealer,1)
    assert.equal(g.deal,2)
  })
  test(n+' seats complete a game to 121 with automatic go and legal bot play',()=>{
    const g=startCrib(seats.slice(0,n))
    assert.deepEqual(g.seats.map(s=>s.team),n===4?[0,1,0,1]:Array.from({length:n},(_,i)=>i))
    for(let i=0;i<1500&&g.phase!=='results';i++){
      assert.ok(advanceCrib(g))
      assert.ok(g.count<=31)
    }
    assert.equal(g.phase,'results')
    assert.ok(g.scores[g.winner]>=121)
    assert.equal(advanceCrib(g),false)
  })
}
