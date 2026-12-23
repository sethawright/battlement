import {setImmediate as yieldTurn} from 'node:timers/promises'
import {Chess} from 'chess.js'

// Keep move history (including repetition and castling rights) off the wire.
const engines=new WeakMap()
export function startChess(players,previousWhite){
  const game={phase:'play',white:previousWhite===undefined?players[0].id:1-previousWhite,last:null}
  engines.set(game,new Chess())
  refresh(game)
  return game
}
function refresh(g){
  const chess=engines.get(g)
  g.turn=chess.turn()==='w'?g.white:1-g.white
  g.pieces={}
  for(const p of chess.board().flat())if(p)g.pieces[p.square]=p.color+p.type
  g.check=chess.inCheck()
  const side=g.turn===g.white?'White':'Black'
  g.status=side+' to move'+(g.check?' · Check':'')
  g.moves=chess.moves({verbose:true}).map(m=>m.from+m.to+(m.promotion||''))
  if(chess.isCheckmate())finish(g,1-g.turn,'Checkmate')
  else if(chess.isStalemate())finish(g,null,'Stalemate')
  else if(chess.isInsufficientMaterial())finish(g,null,'Insufficient material')
  else if(chess.isThreefoldRepetition())finish(g,null,'Threefold repetition')
  else if(chess.isDrawByFiftyMoves())finish(g,null,'50-move rule')
}
function finish(g,winner,reason){
  g.phase='results'
  g.moves=[]
  g.winner=winner
  g.status=(winner===null?'Draw':winner===g.white?'White wins':'Black wins')+' · '+reason
}
export function chessInput(g,id,m){
  if(g.phase!=='play')return false
  if(m.type==='resign'){
    finish(g,1-id,'Resignation')
    return true
  }
  if(m.type!=='move'||id!==g.turn||!g.moves.includes(m.move))return false
  const from=m.move.slice(0,2),to=m.move.slice(2,4)
  const {san}=engines.get(g).move({from,to,promotion:m.move[4]})
  g.last={from,to,san}
  refresh(g)
  return true
}

const value={p:100,n:320,b:330,r:500,q:900}
function gain(move){
  if(move.san.endsWith('#'))return 100000
  return (value[move.captured]||0)+(move.promotion?value[move.promotion]-value.p:0)
}

// Consider the opponent's best immediate reply. Work on a copy so a
// reconnect or resignation during the search always sees the real position.
export async function chooseChessMove(g){
  const board=new Chess(engines.get(g).fen())
  let best=-Infinity,choice
  for(const move of board.moves({verbose:true})){
    if(move.san.endsWith('#'))return move.lan
    board.move(move)
    const replies=board.moves({verbose:true})
    let score=gain(move)-Math.max(0,...replies.map(gain))
    if(move.isKingsideCastle()||move.isQueensideCastle())score+=50
    if(move.san.endsWith('+'))score+=12
    if(/^[c-f][3456]$/.test(move.to))score+=18
    if('nb'.includes(move.piece)&&'18'.includes(move.from[1]))score+=15
    if(!replies.length||board.isInsufficientMaterial())score=-10
    score+=Math.random()*12
    if(score>best){best=score;choice=move.lan}
    board.undo()
    // Keep other rooms responsive while evaluating a crowded board.
    await yieldTurn()
  }
  return choice
}
