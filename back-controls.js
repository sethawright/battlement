import {paintBack,backCover} from './back-view.js'

const $=id=>document.getElementById(id)
export function backControls(send){
  backCover($('backArt').getContext('2d'))
  const canvas=$('arenaCanvas'),ctx=canvas.getContext('2d')
  const pad=$('backPad'),choices=$('backChoices')
  function reset(){
    canvas.onclick=null
    pad.hidden=true
    choices.replaceChildren()
  }
  function update(r,player){
    reset()
    const g=r.game
    paintBack(ctx,r)
    if(!player||g.phase==='results')return
    pad.hidden=false
    const mine=g.turn===r.me
    const prompt=$('backPrompt')
    prompt.textContent=mine?'Roll to start your turn':g.status
    if(!mine)return
    function button(label,action){
      const b=document.createElement('button')
      b.textContent=label
      b.onclick=action
      choices.append(b)
    }
    const play=m=>send({type:'checker',step:g.step,...m})
    if(g.phase==='roll'){
      button('Roll dice',()=>send({type:'roll',step:g.step}))
      return
    }
    let selected=null
    function select(point){
      selected=point
      paintBack(ctx,r,selected)
      choices.replaceChildren()
      prompt.textContent=selected===null?'Dice '+g.dice.join(' · ')+' — Choose a move':
        selected===25?'Enter from the bar':'Move from '+selected
      if(selected!==null&&selected!==25)button('All moves',()=>select(null))
      for(const move of g.moves){
        if(selected!==null&&selected!==move.from)continue
        const {from,to,d}=move
        button((from===25?'Bar':from)+' → '+(to||'Off')+' · '+d,()=>play(move))
      }
    }
    select(g.bar[r.me]?25:null)
    canvas.onclick=e=>{
      const bounds=canvas.getBoundingClientRect()
      const x=(e.clientX-bounds.left)*1296/bounds.width
      const y=(e.clientY-bounds.top)*720/bounds.height
      if(x<108||x>=1188||x>=612&&x<684||y>300&&y<420)return
      const col=Math.floor((x-108-(x>=684?72:0))/84)
      const p=y<360?13+col:12-col
      const move=g.moves.find(m=>m.from===selected&&m.to===p)
      if(move)play(move)
      else if(g.moves.some(m=>m.from===p))select(selected===p?null:p)
    }
  }
  return {update,reset}
}
