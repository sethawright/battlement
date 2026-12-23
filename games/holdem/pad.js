import {cardElement} from '../../kit/cards-pad.js'

export function pad(root,send){
  root.innerHTML=`<section class="pocket">
    <div class="figures"></div>
    <div class="prompt"></div>
    <div class="hand" role="button" tabindex="0" aria-label="Hold to peek"></div>
    <div class="hint"></div>
    <button class="lock">Keep open</button>
  </section>
  <section class="moves">
    <div class="info"></div>
    <div class="normal">
      <button class="call"></button>
      <div><button class="fold">Fold</button><button class="raise">Raise</button></div>
    </div>
    <div class="adjust">
      <input aria-label="Bet total" type="range">
      <div class="sizes"><button>½ pot</button><button>Pot</button><button>All-in</button></div>
      <div><button class="cancel">Back</button><button class="confirm"></button></div>
    </div>
  </section>`
  const $=s=>root.querySelector('.'+s)
  const hand=$('hand'),slider=root.querySelector('input')
  let g,p,seconds,mode='',held=false,drag,key,open=localStorage.holdemOpen==='yes'
  function cards(){
    if(!g)return
    const up=held||open
    const next=[g.hand,up,...g.hole].join('-')
    if(key!==next){
      hand.replaceChildren(...g.hole.map(id=>cardElement(up?id:null,'div')))
      key=next
    }
    $('lock').setAttribute('aria-pressed',open)
    $('lock').textContent=open?'Hide cards':'Keep open'
    $('hint').textContent=!g.hole.length?'Watching the table':(up?'Cards open':'Hold to peek')+(g.controls&&!mode?' · Flick ↑ to fold':'')
    $('lock').hidden=!g.hole.length
  }
  function render(){
    const a=g.controls,raise=mode==='raise',fold=mode==='fold'
    cards()
    $('figures').textContent='Pot '+g.amount+'    ◆    Stack '+p.stack
    $('normal').hidden=!a||!!mode
    $('adjust').hidden=!mode
    slider.hidden=$('sizes').hidden=!raise
    $('prompt').textContent=a?'Your turn · '+seconds+'s':g.status
    $('info').textContent=!a?(p.place?'Finished #'+p.place:p.fold?'Folded':p.handName||p.action||g.street):
      fold?'You can check for free':raise?(p.bet||a.call?'Raise to ':'Bet ')+slider.value+'  ·  Call '+a.call:g.street+'  ·  '+(a.call?a.call+' to call':'Free check')
    if(g.phase==='results')$('info').textContent=p.place?'Place #'+p.place:'Champion · '+p.stack+' chips'
    if(!a)return
    $('call').textContent=a.call?'Call '+a.call+(a.call===p.stack?' · All-in':''):'Check'
    $('raise').disabled=!a.max
    $('raise').textContent=p.bet||a.call?'Raise':'Bet'
    $('confirm').textContent=fold?'Fold anyway':+slider.value===a.max?'All-in '+a.max:(p.bet||a.call?'Raise to ':'Bet ')+slider.value
    $('confirm').classList.toggle('danger',fold)
  }
  function choose(next){
    if(!g.controls)return
    if(next==='raise'){
      slider.min=g.controls.min
      slider.max=g.controls.max
      slider.value=slider.min
    }
    mode=next
    render()
  }
  function submit(type){
    if(!g.controls)return
    send({type,serial:g.serial,...(type==='raise'?{to:+slider.value}:{})})
    mode=''
    g.controls=null
    render()
  }
  function fold(){
    if(g.controls?.call)submit('fold')
    else choose('fold')
  }
  $('lock').onclick=()=>{
    open=!open
    localStorage.holdemOpen=open?'yes':'no'
    cards()
  }
  function release(){
    held=false
    drag=null
    hand.style.transform=''
    cards()
  }
  hand.onpointerdown=e=>{
    if(drag||!g.hole.length)return
    if(e.isTrusted)hand.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,y:e.clientY,serial:g.controls&&g.serial}
    held=true
    cards()
  }
  hand.onpointermove=e=>{
    if(drag?.id===e.pointerId&&g.controls&&!mode)hand.style.transform='translateY('+Math.min(0,e.clientY-drag.y)+'px)'
  }
  hand.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return
    if(!mode&&drag.serial===g.serial&&drag.y-e.clientY>48)fold()
    release()
  }
  hand.onlostpointercapture=hand.onpointercancel=hand.onblur=release
  hand.onkeydown=e=>{if(e.key===' '){held=true;cards()}}
  hand.onkeyup=release
  window.addEventListener('blur',release)
  $('fold').onclick=fold
  $('call').onclick=()=>submit('call')
  $('raise').onclick=()=>choose('raise')
  $('cancel').onclick=()=>choose('')
  $('confirm').onclick=()=>submit(mode)
  slider.oninput=render
  Array.from($('sizes').children).forEach((el,i)=>el.onclick=()=>{
    const {max,call}=g.controls
    slider.value=i===2?max:p.bet+call+Math.round((g.amount+call)*(i+1)/2)
    render()
  })
  return {
    update(r,player){
      const next=r.game
      if(g?.serial!==next.serial||!next.controls)mode=''
      if(g?.hand!==next.hand){held=false;drag=null;hand.style.transform=''}
      g={...next}
      p=g.seats.find(q=>q.id===player.id)
      seconds=Math.max(0,Math.ceil((g.until-r.now)/1000))
      root.classList.toggle('over',g.phase==='results')
      render()
    },
    destroy(){window.removeEventListener('blur',release)}
  }
}
