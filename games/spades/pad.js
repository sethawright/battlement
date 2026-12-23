import {handPad} from '../../kit/hand-pad.js'
import {suit,suitNames,ranks,suits,rank} from '../../kit/cards.js'
import {trickWinner} from '../../kit/tricks.js'

export function pad(root,send){
  root.innerHTML='<header><small></small><strong></strong><span></span></header><section></section>'+
    '<div class="bid"><input type="range" aria-label="Tricks" min="1" max="13" value="3"><button>Nil</button><button></button></div><div class="totals"></div>'
  const [head,hand,bid,totals]=root.children
  const [meta,title,hint]=head.children
  const [range,nil,submit]=bid.children
  let g,last,help,timer,zero
  function message(s){
    clearTimeout(timer)
    hint.textContent=s||help
    if(s)timer=setTimeout(()=>message(),1700)
  }
  const cards=handPad(hand,{play:card=>send({type:'play',card,step:g.step}),explain:message,
    change:()=>message('Tap again to play or pick another')})
  function select(n){
    zero=n
    nil.setAttribute('aria-pressed',String(zero))
    nil.textContent=zero?'Cancel':'Nil'
    submit.textContent=zero?'Confirm nil':'Bid '+range.value
    range.style.setProperty('--fill',(range.value-1)/12*100+'%')
    message(zero?'Take no tricks · Win or lose 100':'')
  }
  range.oninput=()=>select(false)
  nil.onclick=()=>select(!zero)
  submit.onclick=()=>send({type:'bid',bid:zero?0:+range.value,step:g.step})
  return {
    update(r,p){
      g=r.game
      const stamp=g.phase+'/'+g.step
      if(stamp===last)return
      last=stamp
      const me=g.seats.find(q=>q.id===p.id),t=g.teams[me.team]
      const mate=g.seats.find(q=>q.team===me.team&&q!==me)
      const bidding=g.phase==='bid'
      const led=g.trick.length?suitNames[suit(g.trick[0].card)]:null
      root.classList.toggle('moon',!!me.team)
      root.classList.toggle('final',g.phase==='results')
      hand.hidden=!g.hand
      totals.hidden=!!g.hand
      bid.hidden=!bidding||g.turn!==p.id
      meta.textContent=t.name+'  ·  '+t.score+' pts  ·  '+t.bags+' bags  ·  '+(bidding?'Hand '+g.round:t.taken+'/'+t.bid+' tricks')
      title.textContent=g.status
      help='Partner · '+mate.name+(mate.bid===null?'':' bid '+(mate.bid||'nil'))
      if(!g.hand){
        help='Target '+g.target+' · Floor −200'
        totals.replaceChildren(...g.teams.map(q=>{
          const row=document.createElement('div')
          row.textContent=q.name+'   '+q.score+'   ('+(q.detail.add>=0?'+':'')+q.detail.add+')'
          return row
        }))
      }else if(!bid.hidden){
        title.textContent='Bid your tricks'
        range.value=3
        select(false)
      }else if(g.legal){
        title.textContent=!led?'Your lead':g.hand.some(c=>suitNames[suit(c)]===led)?'Follow '+led:'Play any card'
        help='Flick up or tap twice'
        if(led){
          const {card,id}=trickWinner(g.trick,0)
          help+=' · '+(id===mate.id?'Partner':'Rival')+' high '+ranks[rank(card)]+suits[suit(card)]
        }else if(!g.broken&&g.legal.length<g.hand.length)help+=' · No spade leads'
      }else if(!bidding)help='You bid '+(me.bid||'nil')+' · Took '+me.taken+' · Partner bid '+(mate.bid||'nil')
      message()
      cards.update({hand:g.hand||[],step:g.step,legal:g.legal,reason:led?'Follow '+led:'Spades aren’t broken yet'})
    },
    destroy(){clearTimeout(timer);cards.destroy()}
  }
}
