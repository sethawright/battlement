import {handPad} from '../../kit/hand-pad.js'
import {suit,suitNames,suits} from '../../kit/cards.js'

export function pad(root,send){
  root.innerHTML='<div class="head"><small></small><strong></strong><span></span></div>'+
    '<section></section><div class="dial"><button aria-label="Decrease bid">−</button><output></output>'+
    '<button aria-label="Increase bid">+</button><button class="lock"></button></div><div class="summary"></div>'
  const [head,hand,dial,summary]=root.children
  const [meta,title,hint]=head.children
  const [minus,value,plus,lock]=dial.children
  let g,step,bid,help
  const cards=handPad(hand,{
    change:()=>hint.textContent='Tap again to play or pick another',
    explain:()=>hint.textContent='You must '+help.toLowerCase(),
    play:card=>send({type:'play',card,step})
  })
  function adjust(d){
    bid+=d
    if(bid===g.blocked)bid+=d||1
    minus.disabled=bid===(g.blocked===0?1:0)
    plus.disabled=bid===(g.blocked===g.size?g.size-1:g.size)
    value.textContent=bid
    lock.textContent='Bid '+bid+(bid===1?' trick':' tricks')
  }
  minus.onclick=()=>adjust(-1)
  plus.onclick=()=>adjust(1)
  lock.onclick=()=>send({type:'bid',bid,step})
  return {
    update(r,p){
      g=r.game
      if(step===g.step)return
      step=g.step
      const me=g.seats.find(q=>q.id===p.id),bidding=g.phase==='bid'&&g.turn===p.id
      const trump=g.up===null?'No trump':suits[g.trump]+' '+suitNames[g.trump]+' trump'
      dial.hidden=!bidding
      hand.hidden=!g.hand?.length
      summary.hidden=!!g.hand?.length
      root.classList.toggle('final',g.phase==='results')
      title.textContent=g.status
      meta.textContent='R'+g.round+' · '+me.score+' pts · '+trump
      help=me.bid===null?'Study your hand':'Taken '+me.taken+'  ·  Bid '+me.bid
      if(!g.hand){
        meta.textContent='Round '+g.round+'  ·  '+me.score+' points'
        help='Bid '+me.bid+'  ·  Took '+me.taken+'  ·  +'+me.add+' points'
        summary.replaceChildren(...g.seats.slice().sort((a,b)=>b.score-a.score).map(q=>{
          const row=document.createElement('div')
          row.textContent=q.name
          const score=document.createElement('b')
          score.textContent='+'+q.add+'  ·  '+q.score
          row.append(score)
          return row
        }))
      }else if(bidding){
        title.textContent='How many tricks?'
        help=g.blocked===null?g.total+' bid so far  ·  '+g.size+' available':'Skip '+g.blocked+' — bids would total '+g.size
        bid=0
        adjust(0)
      }else if(g.legal){
        title.textContent='Play · '+help
        const lead=g.trick[0]?.card
        help=lead===undefined?'Lead any suit':g.hand.some(c=>suit(c)===suit(lead))?'Follow '+suitNames[suit(lead)]:'Play any suit'
      }else if(!g.hand.length)summary.textContent=g.phase==='play'?'Last card played':me.bid===me.taken?'Exact bid!':me.taken>me.bid?'Over bid':'Short of bid'
      hint.textContent=help+(g.legal?' · Flick up or tap twice':'')
      cards.update({hand:g.hand??[],legal:g.legal,step})
      hand.classList.toggle('solo',g.hand?.length===1)
    },
    destroy(){cards.destroy()}
  }
}
