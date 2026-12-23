import {clamp,disc,line,round} from '../../kit/draw.js'
import {weapons} from './game.js'
import {tank} from './view.js'

const icons=[
  'M9 21V10Q9 5 16 2Q23 5 23 10V21Z M7 24H25V29H7Z',
  'M16 1L20 9L29 5L25 14L32 19L22 21L22 31L15 25L7 30L8 21L0 17L8 12L5 4L13 9Z',
  'M10 9a6 6 0 1 0 12 0a6 6 0 1 0-12 0 M1 23a6 6 0 1 0 12 0a6 6 0 1 0-12 0 M19 23a6 6 0 1 0 12 0a6 6 0 1 0-12 0',
  'M0 12L12 22L24 6L19 3L32 1L31 15L27 9L13 29L0 17Z',
  'M4 2H28V7L4 12Z M6 15L26 10L24 16L8 20Z M9 23L23 19L16 31Z'
]

export function pad(root,send){
  root.innerHTML=`
    <div class="console">
      <div class="orders"></div>
      <div class="scope"><div class="readout"></div><canvas></canvas></div>
      <div class="fine">${['−1°','+1°','−1%','+1%'].map(s=>'<button>'+s+'</button>').join('')}</div>
      <div class="tray">${weapons.map((name,i)=>`<button><svg viewBox="0 0 32 32"><path fill="currentColor" d="${icons[i]}"/></svg>${name}<b></b></button>`).join('')}</div>
      <div class="drive"><button>◀</button><span></span><button>▶</button></div>
      <button class="trigger">Hold to fire</button>
    </div>
    <div class="summary" hidden>
      <canvas width="360" height="300"></canvas>
      <strong></strong><span></span>
    </div>`
  const get=s=>root.querySelector(s)
  const canvas=get('canvas'),c=canvas.getContext('2d'),trigger=get('.trigger')
  const buttons=[...root.querySelectorAll('button')]
  let g,mine,angle,power,drag,hold
  function geometry(){
    const {width:w,height:h,left,top}=canvas.getBoundingClientRect()
    return {w,h,left,top,x:w/2,y:h-19,r:Math.min(w/2-16,h-32)}
  }
  function draw(){
    const {w,h,x,y,r}=geometry()
    if(!g||r<10)return
    canvas.width=w*2
    canvas.height=h*2
    c.scale(2,2)
    c.translate(x,y)
    c.lineCap='round'
    const tint=getComputedStyle(root).getPropertyValue('--player').trim()
    for(let i=1;i<=4;i++){
      c.beginPath()
      c.arc(0,0,r*i/4,Math.PI,2*Math.PI)
      c.strokeStyle='#445777'
      c.lineWidth=i===4?3:1
      c.stroke()
    }
    for(let i=0;i<=36;i++){
      const a=i*Math.PI/36,dx=Math.cos(a),dy=-Math.sin(a)
      line(c,[[dx*r,dy*r],[dx*(r-(i%3?5:12)),dy*(r-(i%3?5:12))]],'#94abc7',2)
    }
    c.rotate(-angle*Math.PI/180)
    const length=r*power/100
    line(c,[[0,0],[r,0]],'#ffdc86',2)
    round(c,0,-6,length,12,5,tint)
    disc(c,length,0,12,'#ffdc86')
    disc(c,length,0,6,'#171932')
    disc(c,0,0,17,'#9bacc3')
    disc(c,0,0,11,'#171932')
    get('.readout').textContent=angle+'°   /   '+power+'%   ·   Wind '+(g.wind<0?'← ':'→ ')+Math.abs(g.wind)
  }
  const observer=new ResizeObserver(draw)
  observer.observe(canvas)
  function act(type,fields={}){
    if(mine)send({type,turn:g.turn,...fields})
  }
  function aim(a,v){
    if(!mine)return
    angle=clamp(Math.round(a),0,180)
    power=clamp(Math.round(v),10,100)
    draw()
    act('aim',{angle,power})
  }
  function point(e){
    const {left,top,x,y,r}=geometry()
    const dx=e.clientX-left-x,dy=Math.max(0,y-e.clientY+top)
    aim(Math.atan2(dy,dx)*180/Math.PI,Math.hypot(dx,dy)*100/r)
  }
  canvas.onpointerdown=e=>{
    if(!mine||hold||!e.isPrimary)return
    drag=e.pointerId
    canvas.setPointerCapture(drag)
    point(e)
  }
  canvas.onpointermove=e=>{if(e.pointerId===drag)point(e)}
  canvas.onlostpointercapture=()=>drag=null
  root.querySelectorAll('.fine button').forEach((b,i)=>{
    const d=i%2?1:-1
    b.onclick=()=>aim(angle+(i<2?d:0),power+(i>=2?d:0))
  })
  const tray=[...root.querySelectorAll('.tray button')]
  tray.forEach((b,i)=>b.onclick=()=>act('load',{weapon:i}))
  const drives=[...root.querySelectorAll('.drive button')]
  drives.forEach((b,i)=>b.onclick=()=>act('drive',{dir:i?1:-1}))
  function cancel(){
    clearTimeout(hold)
    hold=null
    trigger.classList.remove('charging')
  }
  trigger.onpointerdown=e=>{
    if(!mine||hold||drag!=null||!e.isPrimary)return
    trigger.setPointerCapture(e.pointerId)
    trigger.classList.add('charging')
    hold=setTimeout(()=>{
      act('fire')
      cancel()
      navigator.vibrate?.(40)
    },550)
  }
  trigger.onpointermove=e=>{
    const b=trigger.getBoundingClientRect()
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)cancel()
  }
  trigger.onlostpointercapture=trigger.onpointerup=trigger.onpointercancel=cancel
  function update(r,player){
    const prev=g
    g=r.game
    const p=g.tanks.find(t=>t.id===player.id)
    mine=g.phase==='aim'&&g.current===player.id&&!g.walking
    if(!mine){
      cancel()
      drag=null
    }
    get('.console').hidden=g.phase==='results'
    const summary=get('.summary')
    summary.hidden=g.phase!=='results'
    if(!summary.hidden){
      const badge=summary.querySelector('canvas').getContext('2d')
      badge.save()
      badge.clearRect(0,0,360,300)
      disc(badge,180,150,145,'#ffd166')
      disc(badge,180,150,132,'#263251')
      badge.translate(180,231)
      badge.scale(3.5,3.5)
      tank(badge,{id:p.id,x:0,y:0,angle:32})
      badge.restore()
      get('.summary strong').textContent=g.winner===p.id?'Victory!':'Round report'
      get('.summary span').textContent=p.wins+(p.wins===1?' win':' wins')+'  ·  '+p.total+' damage dealt'
      return
    }
    const orders=get('.orders')
    orders.textContent=mine?'Drag to aim  ·  '+g.seconds+'s':g.walking?'Rolling…':g.status
    orders.classList.toggle('yourTurn',mine)
    if(drag==null&&(!prev||p.angle!==angle||p.power!==power||prev.wind!==g.wind)){
      angle=p.angle
      power=p.power
      draw()
    }
    buttons.forEach(b=>b.disabled=!mine)
    tray.forEach((b,i)=>{
      b.disabled=!mine||!g.ammo[i]
      b.setAttribute('aria-pressed',g.weapon===i&&g.current===p.id)
      b.querySelector('b').textContent=i?g.ammo[i]:'∞'
    })
    drives.forEach((b,i)=>{
      const x=p.x+(i?36:-36)
      b.disabled=!mine||!g.fuel||x<54||x>1242||g.tanks.some(q=>q.id!==p.id&&q.hp&&Math.abs(q.x-x)<102)
    })
    get('.drive span').textContent='Fuel '+g.fuel+'/3   ·   '+p.hp+' HP'
    trigger.textContent=mine?'Hold to fire  ·  '+weapons[g.weapon]:p.hp?'Stand by':'Knocked out'
  }
  return {update,destroy(){cancel();observer.disconnect()}}
}
