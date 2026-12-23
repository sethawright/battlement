import test from 'node:test'
import assert from 'node:assert/strict'
import {startChess,chessInput,chooseChessMove} from './chess-game.js'

const players=[{id:0},{id:1}]
function play(sequence){
  const g=startChess(players)
  for(const move of sequence.split(' '))assert.ok(chessInput(g,g.turn,{type:'move',move}),move)
  return g
}
test('only legal moves from the current seat change the position',()=>{
  const g=startChess(players)
  assert.equal(g.moves.length,20)
  assert.equal(chessInput(g,1,{type:'move',move:'e2e4'}),false)
  assert.equal(chessInput(g,0,{type:'move',move:'e2e5'}),false)
  assert.equal(g.pieces.e2,'wp')
  assert.equal(g.turn,0)
})
test('mate ends play and rematches reverse colors',()=>{
  const g=play('f2f3 e7e5 g2g4 d8h4')
  assert.equal(g.status,'Black wins · Checkmate')
  assert.equal(g.winner,1)
  assert.equal(chessInput(g,1,{type:'resign'}),false)
  assert.equal(startChess(players,g.white).turn,1)
})
test('threefold repetition draws the game',()=>{
  const g=play('g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8')
  assert.equal(g.phase,'results')
  assert.equal(g.winner,null)
})
test('castling, en passant and underpromotion update the shared board',()=>{
  const castle=play('e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 e1g1')
  assert.equal(castle.pieces.f1,'wr')
  assert.equal(play('e2e4 a7a6 e4e5 d7d5 e5d6').pieces.d5,undefined)
  const g=play('a2a4 h7h5 a4a5 h5h4 a5a6 h4h3 a6b7 h3g2')
  assert.equal(g.moves.filter(m=>m.startsWith('b7a8')).length,4)
  assert.ok(chessInput(g,0,{type:'move',move:'b7a8n'}))
  assert.equal(g.pieces.a8,'wn')
})
test('the bot finds mate and leaves the live position alone until its turn is applied',async()=>{
  const g=play('f2f3 e7e5 g2g4')
  const before=JSON.stringify(g)
  const move=await chooseChessMove(g)
  assert.equal(move,'d8h4')
  assert.equal(JSON.stringify(g),before)
  assert.ok(chessInput(g,1,{type:'move',move}))
  assert.equal(g.winner,1)
})
test('the bot can open as White and cannot play after resignation',async()=>{
  const g=startChess(players,0)
  const move=await chooseChessMove(g)
  assert.ok(g.moves.includes(move))
  assert.ok(chessInput(g,0,{type:'resign'}))
  assert.equal(chessInput(g,1,{type:'move',move}),false)
})
