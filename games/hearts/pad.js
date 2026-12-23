import {handPad} from '../../kit/hand-pad.js'
import {suit,suitNames} from '../../kit/cards.js'

export function pad(root,send){
  root.innerHTML='<header><small></small><strong></strong><span></span></header><section></section><button class="pass"></button><article></article>'
  const [head,hand,pass,sheet]=root.children
  const [meta,title,hint]=head.children
  let g,me,last,help,timer
  function instructions(message){
    clearTimeout(timer)
    hint.textContent=message||help
    if(message)timer=setTimeout(()=>instructions(),1800)
  }
  function change(cards){
    if(g.phase==='pass'){
      pass.disabled=cards.length!==3
      pass.textContent=pass.disabled?'Pick '+(3-cards.length)+' more':'Pass '+g.direction+' → '+g.recipient
    }else instructions(cards.length?'Tap again to play or pick another':'')
  }
  const pad=handPad(hand,{change,explain:instructions,play:card=>send({type:'play',step:g.step,card})})
  pass.onclick=()=>send({type:'pass',step:g.step,cards:pad.selection()})
  return {
    update(r,p){
      g=r.game
      me=g.seats.find(q=>q.id===p.id)
      const selecting=g.phase==='pass'&&!me.ready
      const stamp=[g.phase,g.step,me.ready].join('/')
      if(stamp===last)return
      last=stamp
      meta.textContent='DEAL '+g.round+'   ·   '+me.score+' PTS   ·   '+(g.hand?'+'+me.taken+' THIS DEAL':'LIMIT '+g.target)
      hand.hidden=!g.hand
      sheet.hidden=!!g.hand
      root.classList.toggle('final',g.phase==='results')
      pass.hidden=!selecting
      title.textContent=g.status
      help='Watch the table'
      if(!g.hand){
        help=g.moon!==null?g.seats.find(q=>q.id===g.moon).name+' shot the moon!':
          g.phase==='score'?'Next deal coming up':'Lowest score wins'
        sheet.replaceChildren(...g.seats.slice().sort((a,b)=>a.score-b.score).map(q=>{
          const row=document.createElement('div')
          row.textContent=q.name
          const score=document.createElement('b')
          score.textContent='+'+q.add+'  ·  '+q.score
          row.append(score)
          return row
        }))
      }else if(selecting){
        title.textContent='Pass three '+g.direction
        help='Tap cards for '+g.recipient+' · Tap again to undo'
        change([])
      }else if(g.phase==='pass'){
        title.textContent='Pass locked'
        help='Waiting for the other players'
      }else if(g.legal){
        title.textContent=!g.trick.length?g.number===1?'Lead the 2 of clubs':'Your lead':
          !g.hand.some(c=>suit(c)===suit(g.trick[0].card))?'Your play':'Follow '+suitNames[suit(g.trick[0].card)]
        help='Flick up or tap twice to play'
      }else if(g.phase==='play')help=g.trick.length?'Led with '+suitNames[suit(g.trick[0].card)]:
        g.broken?'Hearts are broken':'Hearts are closed'
      if(g.received)help+=' · Dots mark new cards'
      instructions()
      pad.update({step:g.step,hand:g.hand||[],legal:selecting?g.hand:g.legal,
        reason:g.reason,multi:selecting?3:0,marked:g.received})
    },
    destroy(){clearTimeout(timer);pad.destroy()}
  }
}
