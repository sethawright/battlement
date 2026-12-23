import {clamp} from '../../kit/draw.js'

export function pad(root,send){
  root.innerHTML=`<div class="curl">
    <section><small></small><strong></strong>
      <div class="setup">
        <label>Drag to aim<input type="range" min="-3.6" max="3.6" step=".02" aria-label="Aim"></label>
        <div class="twist"><button>↶ Left</button><i></i><button>Right ↷</button></div>
      </div>
      <p></p>
    </section>
    <div class="lane">
      <div class="scale">Guard <b>Draw</b> Hit</div>
      <div class="target">↑ Release here ↑</div>
      <div class="hint"></div>
      <div class="stone"></div>
    </div>
  </div>`
  const el=s=>root.querySelector(s)
  const pad=el('.curl'),lane=el('.lane'),aim=el('input'),twist=el('.twist'),stone=el('.stone')
  let shot,spin,mode,touch,dial
  const settings=()=>({shot,aim:+aim.value,spin})
  function orient(){
    twist.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',spin===2*i-1))
    twist.style.setProperty('--angle',spin*44+'deg')
  }
  function change(){
    if(mode==='aim')send({type:'aim',...settings()})
  }
  aim.oninput=change
  function turn(value){
    if(value===spin)return
    spin=value
    orient()
    change()
  }
  twist.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>turn(2*i-1))
  twist.onpointerdown=e=>{
    if(e.target.tagName==='BUTTON')return
    dial=e.pointerId
    twist.setPointerCapture(dial)
  }
  twist.onpointermove=e=>{
    if(dial!==e.pointerId)return
    const b=twist.getBoundingClientRect()
    const dx=e.clientX-b.left-b.width/2
    if(Math.abs(dx)>6)turn(Math.sign(dx))
  }
  twist.onlostpointercapture=()=>dial=null

  function reset(){
    touch=null
    stone.style.transform=''
    lane.style.removeProperty('--power')
    lane.classList.remove('moving')
  }
  lane.onpointerdown=e=>{
    if(touch||!['aim','sweep'].includes(mode))return
    const b=lane.getBoundingClientRect()
    if(mode==='aim'&&e.clientY<b.top+b.height*.55)return
    lane.setPointerCapture(e.pointerId)
    touch={id:e.pointerId,x:e.clientX,y:e.clientY,height:b.height,time:e.timeStamp}
    lane.classList.add('moving')
  }
  function weight(e){
    const rise=(touch.y-e.clientY)/touch.height
    const speed=rise*1000/Math.max(40,e.timeStamp-touch.time)
    return clamp(28+(speed-1.55)*4.6,19,38)
  }
  lane.onpointermove=e=>{
    if(e.pointerId!==touch?.id)return
    if(mode==='sweep'){
      if(Math.hypot(touch.x-e.clientX,touch.y-e.clientY)>32){
        if(e.timeStamp-touch.time<190)send({type:'sweep',shot})
        Object.assign(touch,{x:e.clientX,y:e.clientY,time:e.timeStamp})
      }
      stone.style.transform='translateX('+clamp(e.clientX-lane.getBoundingClientRect().left-lane.clientWidth/2,-95,95)+'px)'
    }else{
      stone.style.transform='translateY('+clamp(e.clientY-touch.y,-touch.height*.72,0)+'px)'
      lane.style.setProperty('--power',clamp(50+(weight(e)-28)*8,2,98)+'%')
    }
  }
  lane.onpointerup=e=>{
    if(e.pointerId!==touch?.id)return
    if(mode==='aim'&&touch.y-e.clientY>touch.height*.28)send({type:'throw',...settings(),weight:weight(e)})
    reset()
  }
  lane.onpointercancel=reset
  return {update(r,p){
    const g=r.game,team=g.sides.findIndex(t=>t.members.includes(p.id))
    const name=r.players.find(q=>q.id===g.turn).name
    const next=g.phase==='aim'&&p.id===g.turn?'aim':g.canSweep&&team===g.side?'sweep':
      g.phase==='results'?'results':'wait'
    if(shot!==g.shot||mode!==next){
      reset()
      mode=pad.dataset.mode=next
      shot=g.shot
      spin=g.spin
      aim.value=g.aim
      orient()
    }
    const colors=['#ff7969','#ffd054','#59ebc2']
    pad.style.setProperty('--team',colors[team])
    stone.style.setProperty('--team',colors[g.side])
    el('small').textContent=(g.end>g.ends?'Extra end':'End '+g.end+' / '+g.ends)+'  ·  '+['Coral','Gold','Mint'][team]+'  ·  '+g.sides[team].score+' pts'
    el('strong').textContent=mode==='aim'?'Your throw':mode==='sweep'?'Rub side to side':
      mode==='results'?'Final score':g.phase==='end'?'End complete':name+(g.phase==='aim'?' aims':g.phase==='slide'?' throws':' threw')
    el('p').textContent=mode==='aim'?'Slide up · Speed sets weight':mode==='sweep'?'Sweep for more distance and less curl':mode==='results'?g.sides.map(t=>t.score).join('  –  '):
      g.phase==='aim'?'Stone '+(1+Math.floor(g.index/g.sides.length))+' of 4':g.note
    el('.hint').textContent=mode==='sweep'?(g.sweeping?'Sweeping!':'↔ Sweep fast'):mode==='wait'?'Watch the ice':''
  },destroy(){reset()}}
}
