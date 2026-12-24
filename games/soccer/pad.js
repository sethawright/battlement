export function pad(root,send){
  root.innerHTML=`<div class="team"></div><strong></strong>
    <div class="hands"><div class="move"><div class="base"><i></i></div></div>
    <div class="action"><button>Kick</button></div></div>
    <div class="help"></div>`
  const find=s=>root.querySelector(s)
  const team=find('.team'),hint=find('strong'),move=find('.move'),base=find('.base')
  const stick=find('i'),button=find('button'),help=find('.help')
  const keys=new Set(),dirs=['ArrowLeft','KeyA','ArrowRight','KeyD','ArrowUp','KeyW','ArrowDown','KeyS']
  let last,origin,held,live,has,x=0,y=0
  function run(){
    if(live)send({type:'run',x,y})
  }
  function steer(dx,dy){
    const k=Math.max(1,Math.hypot(dx,dy))
    x=dx/k
    y=dy/k
    stick.style.transform='translate('+x*65+'%,'+y*65+'%)'
    run()
  }
  function boot(key,down){
    if(!live||(down?held!=null:held!==key))return
    held=down?key:null
    button.classList.toggle('pressed',down)
    button.classList.toggle('charge',down&&has)
    send({type:'boot',down})
  }
  move.onpointerdown=e=>{
    if(!live||origin||e.button)return
    e.preventDefault()
    move.setPointerCapture(e.pointerId)
    origin={pointerId:e.pointerId,x:e.clientX,y:e.clientY}
    const b=move.getBoundingClientRect()
    base.style.left=e.clientX-b.left+'px'
    base.style.top=e.clientY-b.top+'px'
  }
  move.onpointermove=e=>{
    if(origin?.pointerId!==e.pointerId)return
    const dx=e.clientX-origin.x,dy=e.clientY-origin.y
    const distance=Math.hypot(dx,dy),radius=32
    // Follow a long swipe so reversing direction takes one thumb-width,
    // even after the finger travels far beyond the original stick.
    if(distance>radius){
      origin.x=e.clientX-dx*radius/distance
      origin.y=e.clientY-dy*radius/distance
      const b=move.getBoundingClientRect()
      base.style.left=origin.x-b.left+'px'
      base.style.top=origin.y-b.top+'px'
    }
    if(distance<3)steer(0,0)
    else steer(dx/radius,dy/radius)
  }
  function reset(){
    origin=null
    keys.clear()
    base.style.left=base.style.top=''
    steer(0,0)
    if(held!=null)boot(held,false)
  }
  move.onpointerup=move.onpointercancel=move.onlostpointercapture=e=>{
    if(origin?.pointerId!==e.pointerId)return
    origin=null
    base.style.left=base.style.top=''
    steer(0,0)
  }
  button.onpointerdown=e=>{
    if(e.button)return
    e.preventDefault()
    button.setPointerCapture(e.pointerId)
    boot(e.pointerId,true)
  }
  button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>boot(e.pointerId,false)
  function key(e){
    if(!live||e.ctrlKey||e.altKey||e.metaKey||e.target.closest('input,select,details'))return
    const down=e.type==='keydown',k=e.code
    if(k!=='Space'&&!dirs.includes(k))return
    e.preventDefault()
    if(e.repeat)return
    if(k==='Space')return boot(k,down)
    if(down)keys.add(k)
    else keys.delete(k)
    const at=i=>Number(keys.has(dirs[i])||keys.has(dirs[i+1]))
    steer(at(2)-at(0),at(6)-at(4))
  }
  window.addEventListener('keydown',key)
  window.addEventListener('keyup',key)
  window.addEventListener('blur',reset)
  const timer=setInterval(()=>{if(x||y)run()},150)
  function update({game:g,options},player){
    const next=g.phase==='play'
    if(live&&!next)reset()
    live=next
    const side=options.teams&&player.id%2
    const own=g.owner>=0&&+(g.owner>=5)===side
    has=g.field[g.owner]?.[3]===player.id
    const runner=g.field.find(p=>p[3]===player.id)
    const final=g.phase==='results'
    const state=[g.phase,has,own,held!=null,side,Math.min(0,runner?.[4]??0),g.status].join('/')
    if(last===state)return
    last=state
    root.classList.toggle('final',final)
    team.textContent=final?'FULL TIME':side?'← SURF OWLS':'SUN FOXES →'
    team.style.color=side?'#74eaff':'#ffb746'
    hint.textContent=final?'Foxes '+g.score.join(' – ')+' Owls':!live?g.status:runner?.[4]===-2?'Getting up…':runner?.[4]===-1?'Sliding…':has?'Your ball!':own?'Get open!':'Win the ball!'
    button.disabled=!live
    button.textContent=!live?'Ready':has?held!=null?'Shoot!':'Pass':own?'Call':'Tackle'
    help.textContent=final?'Match star · '+g.best:has?'Tap to pass · Hold and release to shoot':
      own?'Drag to run · Tap to call for a pass':'Drag to run · Tap to slide'
  }
  return {update,destroy(){
    clearInterval(timer)
    window.removeEventListener('keydown',key)
    window.removeEventListener('keyup',key)
    window.removeEventListener('blur',reset)
  }}
}
