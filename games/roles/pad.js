import {moth} from './view.js'
import {palette} from '../../kit/draw.js'

export function pad(root,send){
  root.innerHTML=`<div class="garden">
    <nav><button class="badge">✦ Hold for role</button><button class="book">Poll book</button></nav>
    <section><canvas width="280" height="168" hidden></canvas><strong></strong><small></small><div class="actions"></div></section>
    <aside hidden></aside><article hidden></article>
  </div>`
  const el=s=>root.querySelector(s)
  const main=el('.garden'),badge=el('.badge'),secret=el('aside'),book=el('article')
  const title=el('strong'),hint=el('small'),actions=el('.actions')
  let code,checked
  let g,me,players,key,hold,drag
  const name=id=>players.find(p=>p.id===id).name
  const act=(type,data={})=>send({type,step:g.cue.id,...data})
  function button(parent,label,style,click){
    const b=document.createElement('button')
    b.textContent=label
    b.className=style
    b.onclick=click
    parent.append(b)
    return b
  }
  function peek(){
    const clue=g.allies?'Other Soot: '+g.allies.map(name).join(', '):
      g.pair?'Exactly one is Soot: '+g.pair.map(name).join(' or '):
      g.role==='Dew'?(g.ally===undefined?'After two lanterns you learn a friend.':name(g.ally)+' is on your side.'):'Watch who flies together.'
    secret.textContent=g.role+'  ✦  '+(g.allies?'Darken three. Slip in soot or bluff with glow.':'Team Glow. Light three lanterns.')+'\n\n'+clue
    if(g.phase==='fly'&&g.team.includes(me)&&!g.done){
      secret.textContent+='\n\n'+(g.allies?code+' adds soot. The other gives glow.':'Pearl and Pine both give glow.')
      checked=true
    }
    secret.hidden=false
  }
  function hide(){
    hold=null
    if(checked&&el('.spark'))el('.spark').disabled=false
    secret.hidden=true
    secret.textContent=''
  }
  badge.onpointerdown=e=>{
    if(!g.role||hold!=null)return
    e.preventDefault()
    hold=e.pointerId
    if(e.isTrusted)badge.setPointerCapture(hold)
    peek()
  }
  badge.oncontextmenu=e=>e.preventDefault()
  badge.onpointerup=badge.onpointercancel=badge.onlostpointercapture=hide
  function reset(){
    hide()
    drag?.()
  }
  window.addEventListener('blur',reset)
  window.addEventListener('pagehide',reset)
  document.addEventListener('visibilitychange',reset)
  el('.book').onclick=()=>{
    book.hidden=false
    book.replaceChildren()
    button(book,'Close poll book','close',()=>book.hidden=true)
    if(!g.log.length)book.append('No flights voted on yet.')
    for(const poll of [...g.log].reverse()){
      const row=document.createElement('p')
      const group=ids=>ids.map(name).join(', ')||'—'
      const l=g.lamps[poll.round]
      row.textContent='L'+(poll.round+1)+' · '+name(poll.lead)+' · '+(poll.passed?l?l.fumes+' soot':'Approved':'Grounded')+
        '\nFlight: '+group(poll.team)+'\nYes: '+group(poll.yes)+'\nNo: '+group(players.map(p=>p.id).filter(id=>!poll.yes.includes(id)))
      book.append(row)
    }
  }
  function wick(){
    const b=button(actions,'Hold, then slide','spark')
    checked=false
    code=crypto.getRandomValues(new Uint8Array(1))[0]%2?'Pearl':'Pine'
    b.disabled=true
    let start,side,pointer,soot
    drag=()=>{
      pointer=null
      b.className='spark'
      b.textContent='Hold, then slide'
    }
    b.oncontextmenu=e=>e.preventDefault()
    b.onpointerdown=e=>{
      if(pointer!=null)return
      e.preventDefault()
      pointer=e.pointerId
      if(e.isTrusted)b.setPointerCapture(pointer)
      start=performance.now()
      soot=g.allies?(code==='Pearl'?-1:1):0
      side=0
      b.className='spark held'
      b.textContent='Pearl ✦ Pine'
    }
    b.onpointermove=e=>{
      if(e.pointerId!==pointer)return
      const rect=b.getBoundingClientRect(),x=e.clientX-rect.left-rect.width/2
      side=Math.abs(x)>rect.width*.15?Math.sign(x):0
      b.className='spark held '+(side<0?'left':side?'right':'')
    }
    b.onpointerup=e=>{
      if(e.pointerId!==pointer)return
      if(side&&performance.now()-start>=850)act('wick',{value:side!==soot})
      else hint.textContent='Keep holding for a second, slide to a side and release.'
      drag()
    }
    b.onpointercancel=b.onlostpointercapture=drag
  }
  function build(lead){
    drag?.()
    drag=null
    actions.replaceChildren()
    actions.className='actions'
    if(g.phase==='pick'&&lead){
      actions.classList.add('choose')
      const grid=document.createElement('div')
      grid.className='wings'
      actions.append(grid)
      players.forEach(({id,name},i)=>button(grid,(i+1)+' · '+name,'seat',()=>act('wing',{seat:id})))
      button(actions,'Open discussion','confirm',()=>act('discuss'))
    }
    if(g.phase==='talk'&&lead)button(actions,'Start vote','poll',()=>act('poll'))
    if(g.phase==='vote'&&!g.done){
      button(actions,'Yes · Fly','yes',()=>act('ballot',{value:true}))
      button(actions,'No · Ground','no',()=>act('ballot',{value:false}))
    }
    if(g.phase==='fly'&&g.team.includes(me)&&!g.done)wick()
  }
  function update(r){
    g=r.game
    players=r.players
    me=r.me
    const lead=g.lead===me,n=g.sizes[g.round],phase=g.phase
    const next=g.cue.id+'-'+g.done
    if(key!==next){
      key=next
      main.dataset.phase=phase
      const crest=el('canvas')
      crest.hidden=phase==='results'||phase==='pick'&&lead
      if(!crest.hidden){
        const c=crest.getContext('2d')
        c.clearRect(0,0,280,168)
        moth(c,140,84,2.45,palette[players.findIndex(p=>p.id===me)],1)
      }
      book.hidden=true
      badge.hidden=phase==='results'
      build(lead)
      if(badge.hidden)hide()
      else if(hold!=null)peek()
    }
    if(phase==='pick'&&lead){
      el('.confirm').disabled=g.team.length!==n
      actions.querySelectorAll('.seat').forEach((b,i)=>{
        const on=g.team.includes(players[i].id)
        b.setAttribute('aria-pressed',on)
        b.disabled=!on&&g.team.length===n
      })
    }
    const roster=g.team.map(name).join(', ')
    const l=g.lamps.at(-1)
    title.textContent=g.done?'Sealed':phase==='pick'?(lead?'Pick '+n+'  ·  '+g.team.length+' aboard':name(g.lead)+' is picking'):
      phase==='fly'&&!g.team.includes(me)?'Watch the lantern':phase==='results'?g.roles[me]+' moth':g.status
    if(phase==='fly'&&el('.spark')&&hint.dataset.step===String(g.cue.id))return
    hint.dataset.step=g.cue.id
    hint.textContent=g.done?'Waiting for the others…':
      phase==='pick'?(lead?'Tap wings to add or remove.':'Flight: '+(roster||'…')):
      phase==='talk'?(g.seconds===null?'Untimed':g.seconds+'s')+' · '+name(g.lead)+' leads · '+roster:
      phase==='vote'?'Send '+roster+'?':
      phase==='fly'&&g.team.includes(me)?'Hold your role for the key. Then hold below for a second, slide and release. '+g.need+' soot to darken.':
      phase==='light'?(l.fumes===null?'Four flights grounded':l.fumes+' soot · '+(n-l.fumes)+' glow'):
      phase==='results'?'All roles are on the TV.':phase==='spin'?'Sparks are mixing…':roster
  }
  return {update,destroy(){
    reset()
    window.removeEventListener('blur',reset)
    window.removeEventListener('pagehide',reset)
    document.removeEventListener('visibilitychange',reset)
  }}
}
