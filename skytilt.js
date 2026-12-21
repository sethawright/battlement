// Skytilt uses the same 1296 × 720 world on every display.
// Horizontal distances wrap, including collisions across the screen seam.
const width=1296, floor=654, ceiling=150
const distance=(from,to)=>(to-from+width*1.5)%width-width/2
const limit=(v,n)=>Math.max(-n,Math.min(n,v))
const ports=[{x:225,y:472,w:270},{x:648,y:355,w:226},{x:1071,y:472,w:270}]

function ready(g,now){
  g.phase='launch'
  g.until=now+(g.round===1?2500:1500)
  g.ring=null
  g.separate=0
  for(const p of g.riders){
    Object.assign(p,{x:ports[p.id*2].x,y:472,vx:0,vy:0,face:p.id?-1:1,
      flapAt:0,steer:0,held:false,dive:false,ground:true,expires:0})
  }
}
export function startSky(players,now){
  const riders=players.map(({id,name,bot})=>({id,name,bot,score:0})).sort((a,b)=>a.id-b.id)
  const g={riders,time:now,round:1,event:0,goal:5,ports}
  ready(g,now)
  return g
}
function flap(p,now){
  if(now-p.flapAt<185&&p.flapAt)return
  p.vy=Math.max(-500,Math.min(0,p.vy)-295)
  p.flapAt=now
  p.ground=false
}
export function fly(g,id,m,now){
  if(m.type!=='fly'||!['launch','flight'].includes(g.phase)||m.round!==g.round)return
  const p=g.riders[id]
  if(!p||p.bot)return
  p.steer=m.steer===1||m.steer===-1?m.steer:0
  p.dive=m.dive===true
  p.held=m.flap===true&&!p.dive
  p.expires=now+450
  if(p.held&&g.phase==='flight')flap(p,g.time)
}
function signal(g,sound){
  g.sound=sound
  g.event++
}
function point(g,p,reason){
  g.scorer=p.id
  g.reason=reason
  p.score++
  g.until=g.time+1250
  g.phase=p.score===g.goal?'results':'point'
  if(g.phase==='results')g.winner=p.id
  signal(g,g.phase==='results'?'win':'point')
}
function stepRider(g,p,dt){
  const now=g.time
  if(p.bot){
    const rival=g.riders[1-p.id]
    const target=g.ring||rival
    const dx=distance(p.x,target.x)
    p.steer=Math.abs(dx)<24?0:Math.sign(dx)
    const aim=target.y-(g.ring?0:36)+Math.sin(now/425+p.id*2)*56
    p.held=p.y+p.vy*.22>Math.max(145,aim)&&now-p.flapAt>275
    p.dive=p.y<aim-110&&Math.abs(dx)<200
  }else if(now>p.expires){
    p.steer=0
    p.held=p.dive=false
  }
  if(p.steer)p.face=p.steer
  if(p.held&&!p.dive&&now-p.flapAt>=215)flap(p,now)
  p.vx=limit(p.vx+p.steer*1330*dt,420)
  p.vx*=Math.exp(-dt*(p.steer ? 0.45 : p.ground ? 9 : 3.4))
  p.x=(p.x+p.vx*dt+width)%width
  const before=p.y
  p.vy=Math.min(690,p.vy+dt*(p.dive?2800:1080))
  p.y+=p.vy*dt
  p.ground=false
  if(p.y<ceiling){
    p.y=ceiling
    p.vy=240
    p.flapAt=now
  }
  // Land from above. Dive to drop through a mooring.
  if(!p.dive&&p.vy>=0){
    for(const dock of ports){
      if(Math.abs(p.x-dock.x)<=dock.w/2&&before<=dock.y&&p.y>=dock.y){
        p.y=dock.y
        p.vy=0
        p.ground=true
      }
    }
  }
  if(p.y>=floor){p.y=floor;p.vy=0;p.ground=true}
}
function step(g,dt){
  const now=g.time
  if(g.phase==='point'){
    if(now>=g.until){g.round++;ready(g,now)}
    return
  }
  if(g.phase==='launch'){
    if(now<g.until)return
    g.phase='flight'
    g.until=now+18000
    signal(g,'launch')
  }
  for(const p of g.riders)stepRider(g,p,dt)
  const [a,b]=g.riders
  const dx=distance(a.x,b.x),dy=b.y-a.y
  if(now>=g.separate&&Math.abs(dx)<79&&Math.abs(dy)<64){
    if(Math.abs(dy)>13)return point(g,dy>0?a:b,'High strike')
    const direction=dx>=0?1:-1
    a.vx=-direction*420
    b.vx=direction*420
    a.vy=b.vy=-170
    g.separate=now+300
    g.spark={x:(a.x+dx/2+width)%width,y:a.y-25,at:now}
    signal(g,'clash')
  }
  if(now>=g.until){
    if(!g.ring)signal(g,'ring')
    const t=(now-g.until)/1000
    g.ring={x:648+Math.sin(t*1.1)*400,y:250+Math.sin(t*1.7)*108}
    const near=p=>Math.hypot(p.x-g.ring.x,p.y-24-g.ring.y)
    const da=near(a),db=near(b)
    if(Math.min(da,db)<59&&Math.abs(da-db)>1)point(g,da<db?a:b,'Ring captured')
  }
}
export function tickSky(g,now){
  if(g.phase==='results')return
  g.time=Math.max(g.time,now-150)
  while(g.time<now&&g.phase!=='results'){
    const ms=Math.min(1000/120,now-g.time)
    g.time+=ms
    step(g,ms/1000)
  }
}
