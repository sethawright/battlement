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

for(const n of [2,3,4]){
  test(n+' seats count in order, retry privately and score each hand and crib once',()=>{
    const g=startCrib(seats.slice(0,n).map(s=>({...s,bot:false})),0,true)
    for(const {id} of g.seats){
      assert.ok(cribInput(g,id,{type:'discard',deal:1,cards:cribView(g,id).hand.slice(4)}))
    }
    while(g.phase==='peg'){
      const id=g.seats[g.turn].id
      assert.ok(cribInput(g,id,{type:'play',deal:1,card:cribView(g,id).legal[0]}))
    }
    for(let index=0;index<=n;index++){
      assert.ok(advanceCrib(g))
      assert.equal(g.phase,'claim')
      assert.equal(g.turn,index===n?0:(index+1)%n)
      assert.equal(g.show.crib,index===n)
      const {id,team}=g.seats[g.turn]
      const other=g.seats[(g.turn+1)%n].id
      const before=g.scores.slice()
      const points=Object.values(scoreHand(g.show.cards,g.starter,index===n)).reduce((a,b)=>a+b,0)
      const claim={type:'claim',index,deal:1,points}
      assert.equal(advanceCrib(g),false)
      assert.equal(cribInput(g,other,claim),false)
      assert.equal(cribInput(g,id,{...claim,index:index-1}),false)
      for(const invalid of [-1,30,2.5,null,'0'])assert.equal(cribInput(g,id,{...claim,points:invalid}),false)
      assert.ok(cribInput(g,id,{...claim,points:points?0:1}))
      assert.match(cribView(g,id).hint,/Too (low|high)/)
      assert.equal(cribView(g,other).hint,null)
      assert.equal(cribView(g,null).hint,undefined)
      assert.deepEqual(g.scores,before)
      assert.ok(cribInput(g,id,claim))
      assert.equal(cribInput(g,id,claim),false)
      before[team]+=points
      assert.deepEqual(g.scores,before)
    }
    advanceCrib(g)
    assert.equal(g.deal,2)
  })
}
test('manual mode counts bot hands and bot cribs automatically',()=>{
  const g=startCrib(seats.slice(0,2),0,true)
  while(g.deal===1)assert.ok(advanceCrib(g))
  assert.equal(g.phase,'discard')
})
