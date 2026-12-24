// Skytilt uses the same 1296 × 720 world on every display.
// Horizontal distances wrap, including collisions across the screen seam.
const width=1296, lava=654, ceiling=150
const distance=(from,to)=>(to-from+width*1.5)%width-width/2
const limit=(v,n)=>Math.max(-n,Math.min(n,v))
const ports=[{x:225,y:472,w:270},{x:648,y:355,w:226},{x:1071,y:472,w:270}]

function ready(g,now){
  g.phase='launch'
  g.until=now+(g.round===1?2500:1500)
  g.ring=null
  g.separate={}
  g.scorer=null
  g.spark=null
  for(const [i,p] of g.riders.entries()){
    const x=g.riders.length===2?ports[i*2].x:g.ports[i].x
    Object.assign(p,{x,y:472,out:null,vx:0,vy:0,face:x>width/2?-1:1,
      flapAt:0,steer:0,held:false,dive:false,ground:true,expires:0})
  }
}
export function startSky(players,now){
  const riders=players.map(({id,name,bot})=>({id,name,bot,score:0})).sort((a,b)=>a.id-b.id)
  // Equal-height starting docks leave a gap under every flight path.
  const spacing=width/riders.length
  const docks=riders.length===2?ports:riders.map((_,i)=>({x:(i+.5)*spacing,y:472,w:220}))
  const g={riders,time:now,round:1,event:0,goal:5,ports:docks,lava}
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
  const p=g.riders.find(q=>q.id===id)
  if(!p||p.bot||p.out)return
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
    const rivals=g.riders.filter(q=>q!==p&&!q.out)
    const range=q=>Math.hypot(distance(p.x,q.x),q.y-p.y)
    const target=g.ring||rivals.reduce((a,b)=>range(a)<=range(b)?a:b)
    const dx=distance(p.x,target.x)
    p.steer=Math.abs(dx)<24?0:Math.sign(dx)
    const aim=target.y-(g.ring?0:36)+Math.sin(now/425+p.id*2)*56
    p.held=p.y+p.vy*.22>Math.max(145,aim)&&now-p.flapAt>275
    p.dive=p.y<aim-110&&Math.abs(dx)<200&&p.y<475
    if(p.y>525){p.dive=false;p.held=true}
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
    for(const dock of g.ports){
      if(Math.abs(p.x-dock.x)<=dock.w/2&&before<=dock.y&&p.y>=dock.y){
        p.y=dock.y
        p.vy=0
        p.ground=true
      }
    }
  }
}
function eliminate(g,p,reason){
  p.out=reason
  p.outAt=g.time
  p.held=p.dive=false
  p.steer=0
  p.y=Math.min(p.y,lava)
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
  const flying=g.riders.filter(p=>!p.out)
  for(const p of flying)stepRider(g,p,dt)
  for(const p of flying)if(p.y>=lava)eliminate(g,p,'Lava')
  // Resolve strikes together so the order of seats cannot decide a pileup.
  const struck=new Set()
  for(const [i,a] of flying.entries())for(const b of flying.slice(i+1)){
    if(a.out||b.out)continue
    const pair=a.id*4+b.id
    const dx=distance(a.x,b.x),dy=b.y-a.y
    if(now<g.separate[pair]||Math.abs(dx)>=79||Math.abs(dy)>=64)continue
    if(Math.abs(dy)>13){
      struck.add(dy>0?b:a)
      continue
    }
    const direction=dx>=0?1:-1
    a.vx=-direction*420
    b.vx=direction*420
    a.vy=b.vy=-170
    g.separate[pair]=now+300
    g.spark={x:(a.x+dx/2+width)%width,y:a.y-25,at:now}
    signal(g,'clash')
  }
  for(const p of struck)eliminate(g,p,'High strike')
  const left=flying.filter(p=>!p.out)
  if(!left.length){
    g.phase='point'
    g.reason='Lava · No point'
    g.until=now+1250
    return
  }
  if(left.length===1)return point(g,left[0],struck.size?'High strike':'Last above the lava')
  if(left.length<flying.length)signal(g,'clash')
  if(now>=g.until){
    if(!g.ring)signal(g,'ring')
    const t=(now-g.until)/1000
    g.ring={x:648+Math.sin(t*1.1)*400,y:250+Math.sin(t*1.7)*108}
    const near=p=>Math.hypot(p.x-g.ring.x,p.y-24-g.ring.y)
    left.sort((a,b)=>near(a)-near(b))
    if(near(left[0])<59&&near(left[1])-near(left[0])>1)point(g,left[0],'Ring captured')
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
