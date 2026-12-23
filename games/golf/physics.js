import {course,gateY} from './course.js'

const dt=1/180
const distance=(b,[x,y])=>Math.hypot(b.x-x,b.y-y)
const inside=(b,[x,y,w,h])=>b.x>=x&&b.x<=x+w&&b.y>=y&&b.y<=y+h

export function contains(b,polygon){
  let odd=false
  polygon.forEach(([x,y],i)=>{
    const [u,v]=polygon[(i+1)%polygon.length]
    if((y>b.y)!==(v>b.y)&&b.x<x+(u-x)*(b.y-y)/(v-y))odd=!odd
  })
  return odd
}

function bounce(b,x,y,r,restitution){
  const dx=b.x-x,dy=b.y-y,d=Math.hypot(dx,dy)
  if(d>=r||!d)return
  const nx=dx/d,ny=dy/d,v=b.vx*nx+b.vy*ny
  b.x+=nx*(r-d)
  b.y+=ny*(r-d)
  if(v<0){
    b.vx-=nx*v*(1+restitution)
    b.vy-=ny*v*(1+restitution)
    if(v<-80)b.sound='knock'
  }
}

const rails=course.map(h=>h.edge.map(([x,y],i)=>{
  const [u,v]=h.edge[(i+1)%h.edge.length],dx=u-x,dy=v-y
  return {x,y,dx,dy,len:dx*dx+dy*dy}
}))
export function launch(p,a,power,now){
  return {x:p.x,y:p.y,vx:900*power*Math.cos(a),vy:900*power*Math.sin(a),
    start:now,steps:0,z:0,air:0,lip:false}
}

// A step travels at most five pixels, half a ball radius.
export function step(b,index){
  const h=course[index],now=b.start+(++b.steps)*1000*dt
  b.sound=null
  if(h.slope&&inside(b,h.slope))b.vy-=390*dt
  const speed=Math.hypot(b.vx,b.vy)
  b.x+=b.vx*dt
  b.y+=b.vy*dt
  for(const {x,y,dx,dy,len} of rails[index]){
    const t=Math.max(0,Math.min(1,((b.x-x)*dx+(b.y-y)*dy)/len))
    bounce(b,x+t*dx,y+t*dy,10,.79)
  }
  if(h.rocks)for(const [x,y,r] of h.rocks)bounce(b,x,y,r+10,.97)
  if(h.gate){
    const y=gateY(now),post=Math.max(y-53,Math.min(y+53,b.y))
    // A sliding gate may have moved over a resting ball between turns.
    if(b.steps===1&&Math.hypot(b.x-475,b.y-post)<21)b.underGate=true
    if(Math.hypot(b.x-475,b.y-post)>=21)b.underGate=false
    if(!b.underGate)bounce(b,475,post,21,.8)
  }
  if(h.ramp&&!b.jumped&&inside(b,h.ramp)&&b.vx>260){
    b.jumped=true
    b.air=90
    b.sound='whistle'
  }
  if(b.air)b.air--
  b.z=50*Math.sin(Math.PI*b.air/90)
  if(!b.air&&h.lake&&contains(b,h.lake))return 'water'
  if(h.tunnel&&distance(b,h.tunnel[0])<35){
    b.x=h.tunnel[1][0]
    b.y=h.tunnel[1][1]
    b.sound='slide'
    b.warp=true
    b.vx*=.5
    b.vy*=.5
  }
  const d=distance(b,h.cup)
  if(d<20&&!b.lip){
    if(speed<=265)return 'cup'
    b.lip=b.skipped=true
    b.sound='chip'
    const vx=b.vx
    b.vx=.77*vx-.32*b.vy
    b.vy=.77*b.vy+.32*vx
  }
  if(d>25)b.lip=false
  const sand=h.sand?.some(([x,y,w,h])=>((b.x-x)/w)**2+((b.y-y)/h)**2<1)
  const v=Math.hypot(b.vx,b.vy)
  const next=Math.min(900,v-(b.air?0:sand?1450:360)*dt)
  if(next<=4||b.steps>=900)return 'rest'
  b.vx*=next/v
  b.vy*=next/v
}

export function plan(p,index,now,random){
  const h=course[index]
  const route=[...(h.via||[]),h.cup]
  if(h.tunnel&&p.x>430)route.shift()
  while(route.length>1&&distance(p,route[0])<105)route.shift()
  let best=Infinity,shot
  for(const target of new Set([h.cup,route[0]])){
    const angle=Math.atan2(target[1]-p.y,target[0]-p.x)
    const power=Math.sqrt((distance(p,target)+24)/1125)
    for(let i=0;i<55;i++){
      const a=angle+(i?random()-.5:0)*(i<35?1.3:5)
      const force=Math.min(1,i?random()*.68+.31:power)
      const b=launch(p,a,force,now)
      let result
      while(!result)result=step(b,index)
      if(result==='water')continue
      const score=result==='cup'?-1:b.warp?0:Math.min(distance(b,route[0]),distance(b,h.cup))
      if(score<best){
        best=score
        shot={a,power:force}
      }
      if(best<1)break
    }
    if(best<1)break
  }
  const {a,power}=shot||{a:0,power:.9}
  return {a:a+(random()-.5)*.075,power:Math.min(1,power*(.96+.08*random()))}
}
