// One court unit per pixel at the native 720p arena size. Positions along
// each edge increase left-to-right or top-to-bottom, even for opposite seats.
export const edges=['Bottom','Top','Left','Right']
export const neon=['#ff707f','#55dfff','#ffcf58','#50efaf']
const limit=300, radius=10, half=66, reach=limit-half
const clamp=(n,max)=>Math.max(-max,Math.min(max,n))
function serve(g,now,delay){
  const live=g.paddles.filter(p=>p.lives)
  const side=live[Math.floor(Math.random()*live.length)].id
  const angle=(Math.random()<.5?-1:1)*(.25+Math.random()*.47)
  const normal=345*Math.cos(angle)*([0,3].includes(side)?1:-1)
  const tangent=345*Math.sin(angle)
  g.ball={x:0,y:0,vx:side<2?tangent:normal,vy:side<2?normal:tangent}
  g.phase='serve'
  g.until=now+delay
  g.rally=0
}
export function startCourt(players,now){
  const paddles=players.map(p=>({id:p.id,name:p.name,bot:p.bot,position:0,target:0,lives:3,hits:0}))
    .sort((a,b)=>a.id-b.id)
  const g={paddles,time:now,event:0,best:0,miss:null}
  serve(g,now,3000)
  return g
}
export function movePaddle(g,id,m){
  const p=g.paddles[id]
  if(!p?.lives||g.phase==='results'||m.type!=='paddle'||!Number.isFinite(m.position))return
  p.target=clamp(m.position,1)*reach
}
function contact(g,id,now){
  const p=g.paddles[id], b=g.ball
  const horizontal=id<2
  const normal=horizontal?'vy':'vx', tangent=horizontal?'vx':'vy'
  const sign=id===0||id===3?1:-1
  b[horizontal?'y':'x']=sign*(limit-radius)
  if(!p.lives){b[normal]*=-1;return}
  const offset=(horizontal?b.x:b.y)-p.position
  g.event++
  if(Math.abs(offset)>half+radius){
    p.lives--
    g.miss=id
    g.sound='miss'
    const live=g.paddles.filter(q=>q.lives)
    if(live.length===1){
      g.phase='results'
      g.winner=live[0].id
      g.sound='win'
    }else serve(g,now,1700)
    return
  }
  g.sound='hit'
  p.hits++
  g.best=Math.max(g.best,++g.rally)
  const speed=Math.min(830,Math.hypot(b.vx,b.vy)*1.064)
  const angle=clamp(offset/half*.98 + b[tangent]/speed*.28,1.12)
  b[normal]=-sign*speed*Math.cos(angle)
  b[tangent]=speed*Math.sin(angle)
}
export function tickCourt(g,now){
  // Bound catch-up on a paused host and substep fast rallies at corners.
  g.time=Math.max(g.time,now-150)
  while(g.time<now&&g.phase!=='results'){
    const ms=Math.min(1000/120,now-g.time)
    g.time+=ms
    const dt=ms/1000,b=g.ball
    for(const p of g.paddles){
      if(!p.lives)continue
      if(p.bot){
        const horizontal=p.id<2
        const toward=(horizontal?b.vy:b.vx)*([0,3].includes(p.id)?1:-1)>0
        const drift=38*Math.sin(g.time/430+p.id*4)
        p.target=clamp(toward?(horizontal?b.x:b.y)+drift:0,reach)
      }
      p.position+=clamp(p.target-p.position,dt*(p.bot?330:1050))
    }
    if(g.phase==='serve'){
      if(g.time<g.until)continue
      g.phase='rally'
      g.miss=null
      g.event++
      g.sound='serve'
    }
    b.x+=b.vx*dt
    b.y+=b.vy*dt
    if(Math.abs(b.y)>=limit-radius)contact(g,b.y>0?0:1,g.time)
    if(g.phase==='rally'&&Math.abs(b.x)>=limit-radius)contact(g,b.x<0?2:3,g.time)
  }
}
