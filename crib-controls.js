import {paintCrib,cribCover,ranks,suits,pegs} from './crib-view.js'

const $=id=>document.getElementById(id)
const face=c=>ranks[c%13]+suits[Math.floor(c/13)]
export function cribControls(send){
  cribCover($('cribArt').getContext('2d'))
  const selected=new Set()
  function reset(){
    selected.clear()
    $('cribPad').hidden=true
    $('cribHand').replaceChildren()
  }
  function update(r,player){
    const g=r.game
    if(!player){
      paintCrib($('arenaCanvas').getContext('2d'),r)
      return
    }
    $('cribPad').hidden=false
    const me=g.seats.findIndex(s=>s.id===r.me)
    const dealer=g.seats[g.dealer]
    const need=g.hand.length-4
    const discard=g.phase==='discard'&&need>0
    const play=g.phase==='peg'&&g.turn===me
    if(!discard)selected.clear()
    $('cribScores').replaceChildren(...g.scores.map((score,i)=>{
      const el=document.createElement('span')
      el.style.color=pegs[i]
      const names=g.seats.filter(s=>s.team===i).map(s=>s.id===r.me?'You':s.name)
      el.textContent=names.join(' + ')+' · '+score
      return el
    }))
    $('cribOwner').textContent=(me===g.dealer?'Your crib':dealer.name+'’s crib')+
      (g.starter===null?'':'   ·   Starter '+face(g.starter))
    $('cribPile').textContent=(g.show?.cards??g.pile).map(face).join('  ')
    $('cribNote').textContent=g.note
    const prompt=discard?'Select '+need+(need===1?' card':' cards')+' for the crib':
      g.phase==='discard'?'Waiting for discards':play?'Play a card · Count '+g.count:
      g.phase==='peg'?g.status+' · Count '+g.count:g.status
    $('cribPrompt').textContent=prompt
    const submit=$('cribSubmit')
    submit.hidden=!discard
    submit.disabled=selected.size!==need
    submit.onclick=()=>send({type:'discard',cards:[...selected],deal:g.deal})
    $('cribHand').replaceChildren(...g.hand.map(c=>{
      const b=document.createElement('button')
      b.textContent=face(c)
      b.className=[1,2].includes(Math.floor(c/13))?'red':''
      b.disabled=!discard&&!g.legal.includes(c)
      b.setAttribute('aria-pressed',selected.has(c))
      b.onclick=()=>{
        if(play)return send({type:'play',card:c,deal:g.deal})
        if(!selected.delete(c)&&selected.size<need)selected.add(c)
        b.setAttribute('aria-pressed',selected.has(c))
        submit.disabled=selected.size!==need
      }
      return b
    }))
  }
  return {update,reset}
}
