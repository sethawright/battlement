import {chessBoard,chessCover,square} from './chess-view.js'

const $=id=>document.getElementById(id)
const names={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'}
export function chessControls(send){
  chessCover($('chessArt').getContext('2d'))
  const ctx=$('chessCanvas').getContext('2d')
  const choices=$('promotion')
  let selected=null
  function reset(){
    selected=null
    choices.hidden=true
    $('chessScreen').hidden=true
  }
  const cells=Array.from({length:64},()=>{
    const button=document.createElement('button')
    $('squares').append(button)
    return button
  })
  $('resign').onclick=()=>{
    if(confirm('Resign this game?'))send({type:'resign'})
  }
  function update(r){
    reset()
    const g=r.game,flip=r.me!==null&&r.me!==g.white
    const play=r.me===g.turn&&g.phase==='play'
    $('chessScreen').hidden=false
    $('resign').hidden=r.me===null||g.phase==='results'
    function draw(){
      chessBoard(ctx,g,flip,selected)
      cells.forEach((cell,i)=>{
        const key=square(flip?63-i:i),piece=g.pieces[key]
        const label=piece?(piece[0]==='w'?'White ':'Black ')+names[piece[1]]:'empty'
        cell.setAttribute('aria-label',key+' '+label)
        cell.setAttribute('aria-pressed',key===selected)
        cell.disabled=!play
        cell.onclick=()=>pick(key)
      })
    }
    function pick(key){
      choices.hidden=true
      const moves=selected?g.moves.filter(m=>m.startsWith(selected+key)):[]
      if(moves.length===1)return send({type:'move',move:moves[0]})
      if(moves.length>1){
        choices.replaceChildren(...moves.map(move=>{
          const button=document.createElement('button')
          button.textContent=names[move[4]]
          button.onclick=()=>send({type:'move',move})
          return button
        }))
        choices.hidden=false
        return
      }
      selected=selected!==key&&g.moves.some(m=>m.startsWith(key))?key:null
      draw()
    }
    draw()
  }
  return {reset,update}
}
