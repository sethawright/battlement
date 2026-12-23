import {clamp} from '../../kit/draw.js'

export function pad(root,send){
  root.innerHTML=`<section>
    <div class="telemetry">
      <div class="split"><span></span><span></span></div>
      <strong></strong>
      <div class="risk"><i></i></div>
      <div class="split"><small>Slide risk</small><small></small></div>
      <p>Slide up for power<br>Release to coast</p>
    </div>
    <div class="pedals">
      <div class="trigger"><b>▲ FULL</b><output></output><b>COAST</b><i></i></div>
      <div class="brake">BRAKE</div>
    </div>
  </section>`
  const find=s=>root.querySelector(s)
  const pedals=find('.pedals'),trigger=find('.trigger'),label=find('strong')
  let hint,power=0,pointer=null,done=false,warning='',timer
  const keys=new Map()
  function transmit(){
    send({type:'drive',power})
  }
  function set(n){
    if(done||n===power)return
    power=n
    trigger.style.setProperty('--fill',Math.max(0,n)+'%')
    find('output').textContent=n>0?n+'%':''
    find('.brake').classList.toggle('held',n<0)
    transmit()
    clearInterval(timer)
    if(n)timer=setInterval(transmit,160)
  }
  function drag(e){
    if(e.pointerId!==pointer)return
    const {top,height,bottom}=trigger.getBoundingClientRect()
    set(e.clientY>bottom?-1:clamp(Math.round((bottom-e.clientY)/height*110-5),0,100))
  }
  pedals.onpointerdown=e=>{
    if(done||pointer!==null||e.button!==0)return
    e.preventDefault()
    pointer=e.pointerId
    if(e.isTrusted)pedals.setPointerCapture(pointer)
    drag(e)
  }
  pedals.onpointermove=drag
  pedals.onpointerup=pedals.onpointercancel=pedals.onlostpointercapture=e=>{
    if(e.pointerId===pointer){
      pointer=null
      set(0)
    }
  }
  const controls={ArrowUp:100,KeyW:100,ArrowRight:55,KeyD:55,ArrowDown:-1,KeyS:-1}
  function key(e){
    if(done||!Object.hasOwn(controls,e.code)||e.ctrlKey||e.altKey||e.metaKey)return
    e.preventDefault()
    if(e.repeat)return
    if(e.type==='keydown')keys.set(e.code,controls[e.code])
    else keys.delete(e.code)
    set([...keys.values()].at(-1)??0)
  }
  function clear(){
    pointer=null
    keys.clear()
    set(0)
  }
  function hidden(){
    if(document.hidden)clear()
  }
  window.addEventListener('keydown',key)
  window.addEventListener('keyup',key)
  window.addEventListener('blur',clear)
  document.addEventListener('visibilitychange',hidden)
  function update({game:g},player){
    const rank=g.cars.findIndex(p=>p.id===player.id),p=g.cars[rank]
    const {risk,speed}=g.dial
    done=!!p.time||g.phase==='results'
    if(done)clearInterval(timer)
    root.classList.toggle('parked',done)
    find('.split span').textContent='P'+(rank+1)+' / '+g.cars.length
    find('.split span:last-child').textContent='Lap '+Math.min(g.laps,p.lap+1)+' / '+g.laps
    const alert=p.jump?'False start +1.5s':p.off?'Off track!':p.slide>15?'Brake!':risk>=80?'Ease off':''
    if(alert&&alert!==warning)navigator.vibrate?.(p.off?[80,40,100]:35)
    warning=alert
    label.textContent=done?(p.time?'Finish · '+(p.time/1000).toFixed(2)+'s':'Time up'):alert||
      (g.ms<0?'Wait for green · '+Math.ceil(-g.ms/1000):g.ms<850?'GO!':speed?'Speed '+speed+'%':'Slide up')
    label.style.color=alert?'#ff815e':g.ms<0?'#ffd166':'var(--player)'
    find('.risk i').style.width=(100-risk)+'%'
    find('small:last-child').textContent=risk+'%'
    const result=p.best?'Best lap · '+(p.best/1000).toFixed(2)+'s':'Race complete'
    const copy=done?(g.phase==='results'?result:'Waiting for the field'):
      document.body.classList.contains('laptop')?'↑ Full · → Cruise · ↓ Brake':'Slide up for power<br>Release to coast'
    if(hint!==copy)find('p').innerHTML=hint=copy
  }
  function destroy(){
    clearInterval(timer)
    window.removeEventListener('keydown',key)
    window.removeEventListener('keyup',key)
    window.removeEventListener('blur',clear)
    document.removeEventListener('visibilitychange',hidden)
  }
  return {update,destroy}
}
