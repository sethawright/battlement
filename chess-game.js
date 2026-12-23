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
