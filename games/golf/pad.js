import {course} from './course.js'

export function pad(root,send){
  root.innerHTML=`
    <div class="key"></div>
    <strong></strong>
    <div class="pull">
      <div class="dial">
        <div class="needle"></div>
        <div class="pearl"></div>
      </div>
      <div class="cancel"></div>
    </div>
    <div class="meter"><i></i></div>
    <div class="tip"></div>`
  const [key,title,pull,meter,tip]=root.children
  const [dial,cancel]=pull.children
  const needle=dial.firstElementChild
  let g,mine,drag
  function display(){
    const p=g.team[g.current],h=course[g.index],power=drag?.power||0
    const card=['results','card'].includes(g.phase)
    key.textContent='Hole '+(g.index+1)+' / '+g.holes+'   ·   '+h.name+'   ·   Par '+h.par
    title.textContent=card?g.phase==='results'?'Round complete':'Scorecard':
      mine?drag?power?Math.round(power*100)+'%  ·  '+((Math.round(drag.a*180/Math.PI)+360)%360)+'°':'Cancel':'Your putt':
      g.phase==='pause'?g.note:p.name
    tip.textContent=card?g.phase==='card'?g.status:'See the TV for scores':
      mine?drag?power?'Release to putt · Return to ring to cancel':'Pull farther to aim':'Pull back anywhere · Release to putt':
      g.phase==='pause'?p.name:g.phase==='roll'?'Ball in motion':'Putting now'
    root.classList.toggle('active',mine)
    root.classList.toggle('dragging',!!drag)
    needle.style.transform='rotate('+(drag?.a||0)+'rad)'
    needle.style.opacity=power?1:0
    meter.firstElementChild.style.width=power*100+'%'
    dial.style.setProperty('--force',power*360+'deg')
  }
  function move(e){
    if(!drag||drag.id!==e.pointerId)return
    const dx=drag.x-e.clientX,dy=drag.y-e.clientY,d=Math.hypot(dx,dy)
    drag.a=Math.atan2(dy,dx)
    drag.power=d<17?0:Math.min(1,(d-10)/drag.range)
    display()
    send({type:'aim',turn:g.serial,a:drag.a,power:drag.power})
  }
  pull.onpointerdown=e=>{
    if(!mine||drag||e.button!==0)return
    if(pull.hasPointerCapture(e.pointerId)||e.isTrusted)pull.setPointerCapture(e.pointerId)
    const b=pull.getBoundingClientRect()
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,range:Math.min(135,b.width*.39,b.height*.41)}
    cancel.style.left=e.clientX-b.left+'px'
    cancel.style.top=e.clientY-b.top+'px'
    move(e)
  }
  pull.onpointermove=move
  pull.onpointerup=pull.onpointercancel=pull.onlostpointercapture=e=>{
    if(!drag||drag.id!==e.pointerId)return
    if(e.type==='pointerup')move(e)
    const {a,power}=drag
    drag=null
    if(e.type==='pointerup'&&power)send({type:'putt',turn:g.serial,a,power})
    else send({type:'aim',turn:g.serial,a:0,power:0})
    display()
  }
  return {
    update(r,player){
      g=r.game
      mine=g.phase==='aim'&&g.team[g.current].id===player.id
      if(!mine)drag=null
      root.dataset.phase=g.phase
      root.dataset.turn=g.serial
      display()
    },
    destroy(){drag=null}
  }
}
