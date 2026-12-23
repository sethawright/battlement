import test from 'node:test'
import assert from 'node:assert/strict'
import {startBackgammon,legalMoves,backgammonInput,playBackgammonBot} from './backgammon.js'

function position(points,dice,turn=0,bar=[0,0]){
  const g={points:Object.assign(Array(25).fill(0),points),bar,off:[0,0],turn,dice,phase:'move',step:0}
  g.moves=legalMoves(g)
  return g
}
const move=(g,m)=>backgammonInput(g,g.turn,{type:'checker',step:g.step,...m})
test('cannot play for another seat, reuse a step, or change the die',()=>{
  const g=startBackgammon()
  const m={type:'checker',step:0,...g.moves[0]}
  assert.equal(backgammonInput(g,1-g.turn,m),false)
  assert.equal(move(g,{...m,d:7}),false)
  assert.ok(move(g,m))
  assert.equal(move(g,m),false)
})
test('must enter from bar first, hit a blot and respect blocked points',()=>{
  const g=position({1:1,2:2,9:-2},[1,2],1,[0,1])
  assert.deepEqual(g.moves,[{from:25,to:1,d:1}])
  assert.ok(move(g,g.moves[0]))
  assert.deepEqual(g.bar,[1,0])
  assert.equal(g.points[1],-1)
  assert.deepEqual(g.moves,[{from:1,to:3,d:2},{from:9,to:11,d:2}])
})
test('both dice are mandatory when possible, otherwise the higher die is required',()=>{
  const g=position({2:1},[1,2])
  assert.deepEqual(g.moves,[{from:2,to:1,d:1}])
  assert.deepEqual(position({1:1},[1,2]).moves,[{from:1,to:0,d:2}])
  assert.deepEqual(position({9:1,6:-2},[1,2]).moves,[{from:9,to:7,d:2}])
})
test('bear off only at home, overshoot only the furthest checker, and win immediately',()=>{
  assert.ok(!position({1:1,7:1},[1]).moves.some(m=>!m.to))
  assert.deepEqual(position({2:1,4:1},[6]).moves,[{from:4,to:0,d:6}])
  const g=position({23:-1},[2],1)
  g.off[1]=14
  assert.ok(move(g,g.moves[0]))
  assert.equal(g.winner,1)
  assert.equal(g.phase,'results')
})
test('doubles give four moves and blocked turns pass',()=>{
  const g=position({10:1},[2,2,2,2])
  for(let i=0;i<4;i++)assert.ok(move(g,g.moves[0]))
  assert.equal(g.points[2],1)
  assert.equal(g.turn,1)
  const block=position({1:2,2:2,3:2,4:2,5:2,6:2},[],1,[0,1])
  block.phase='roll'
  assert.ok(backgammonInput(block,1,{type:'roll',step:0}))
  assert.equal(block.turn,0)
  assert.equal(block.phase,'roll')
})
test('complete bot games conserve every checker',()=>{
  for(let match=0;match<10;match++){
    const g=startBackgammon()
    for(let n=0;n<3000&&g.phase!=='results';n++){
      assert.ok(playBackgammonBot(g))
      for(const id of [0,1]){
        const inPlay=g.points.reduce((a,b)=>a+Math.max(0,id?-b:b),0)
        assert.equal(inPlay+g.bar[id]+g.off[id],15)
      }
    }
    assert.equal(g.off[g.winner],15)
  }
})
