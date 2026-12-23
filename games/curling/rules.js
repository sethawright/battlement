import {clamp} from '../../kit/draw.js'

const dt=1/120, radius=.145, hog=21.6
const distance=s=>Math.hypot(s.x-28,s.y)
const inside=s=>distance(s)<=1.83+radius
const cue=(g,sound)=>g.cue={id:g.cue.id+1,sound}

export function measure(stones){
  const sorted=stones.filter(inside).sort((a,b)=>distance(a)-distance(b))
  const side=sorted[0]?.side
  const rival=sorted.find(s=>s.side!==side)
  const counting=sorted.filter(s=>!rival||distance(s)<distance(rival)-1e-8)
  return {side:counting.length?side:null,points:counting.length}
}

function start({players,options,now,random}){
  const count=players.length===4?2:players.length
  const sides=players.slice(0,count).map((p,i)=>({
    members:players.filter((_,j)=>j%count===i).map(q=>q.id),
    name:players.length===4?['Coral','Gold'][i]:p.name,score:0
  }))
  const g={sides,random,ends:[2,4,6].includes(options.ends)?options.ends:4,end:1,
    first:0,index:0,shot:0,stones:[],cue:{id:0},note:'Closest to the button scores'}
  prepare(g,now)
  return g
}

function prepare(g,now){
  const n=g.sides.length
  g.side=(g.first+g.index)%n
  const team=g.sides[g.side]
  g.turn=team.members[Math.floor(g.index/n)%team.members.length]
  g.shot++
  g.phase='aim'
  g.until=now+1700+g.random()*900
  g.spin=1
  g.aim=-.9
  g.intent=null
  g.sweeping=false
  cue(g,'turn')
}

function rock(side,aim,spin,weight){
  const angle=Math.atan(aim/28),speed=2*Math.sqrt(weight)
  return {side,x:0,y:0,spin,angle:0,vx:speed*Math.cos(angle),vy:speed*Math.sin(angle)}
}

function launch(g,weight,now){
  g.live=rock(g.side,g.aim,g.spin,weight)
  g.stones.push(g.live)
  g.phase='slide'
  g.time=now
  g.target=g.intent?.target??(weight<26?24:weight>30?35:28)
  g.brush=0
  g.hit=false
  g.removed=0
  g.note=weight>30?'Takeout weight':weight<26?'Guard weight':'Draw weight'
  cue(g,'slide')
}

function input(g,id,m,now){
  if(!m||m.shot!==g.shot)return false
  if(g.phase==='slide'&&m.type==='sweep'&&g.sides[g.side].members.includes(id)&&
    g.live.vx>0&&!g.hit&&now>=g.brush-260){
    g.brush=now+320
    return true
  }
  if(g.phase!=='aim'||id!==g.turn||!['aim','throw'].includes(m.type)||
    !Number.isFinite(m.aim)||Math.abs(m.aim)>3.6||![-1,1].includes(m.spin))return false
  if(m.type==='throw'&&(!Number.isFinite(m.weight)||m.weight<19||m.weight>38))return false
  g.aim=m.aim
  g.spin=m.spin
  g.intent=null
  if(m.type==='throw')launch(g,m.weight,now)
  return true
}

// Weight is the stopping distance on clean ice in metres.
function move(s,sweep){
  const v=Math.hypot(s.vx,s.vy)
  if(!v)return
  const speed=Math.max(0,v-dt*(sweep?1.81:2))
  const angle=Math.atan2(s.vy,s.vx)+dt*s.spin*.104*(1-v/13)**2*(sweep ? .44 : 1)
  s.vx=speed*Math.cos(angle)
  s.vy=speed*Math.sin(angle)
  s.x+=dt*s.vx
  s.y+=dt*s.vy
  s.angle+=dt*s.spin*Math.sqrt(v)
}

function path(aim,spin,weight,x=28){
  const s=rock(0,aim,spin,weight),dots=[]
  for(let i=0;i<800&&s.vx>0&&s.x<x;i++){
    move(s,false)
    if(i%14===0)dots.push([s.x,s.y])
  }
  dots.push([s.x,s.y])
  return dots
}

function plan(g){
  const rand=()=>g.random()-.5
  const rival=g.stones.filter(s=>s.side!==g.side&&inside(s)).sort((a,b)=>distance(a)-distance(b))[0]
  const guard=!rival&&g.index<g.sides.length*2&&g.random()<.45
  const hit=rival&&g.random()<.76
  const x=hit?rival.x:guard?24:28,y=hit?rival.y:rand()*(guard?1.8:1)
  const weight=hit?35:x
  let best=-Infinity
  for(const spin of [-1,1]){
    const aim=clamp((y-path(0,spin,weight,x).at(-1)[1])*28/x,-3.6,3.6)
    const dots=path(aim,spin,weight,x)
    const clear=Math.min(.55,...g.stones.filter(s=>s.x<x-.3).flatMap(s=>
      dots.map(([a,b])=>Math.hypot(s.x-a,s.y-b))))
    const score=clear+rand()*.12
    if(score>best){
      best=score
      g.spin=spin
      g.aim=clamp(aim+rand()*(hit ? .42 : .68),-3.6,3.6)
    }
  }
  g.intent={weight:weight+rand()*1.7-.22,target:weight}
}

function step(g){
  const s=g.live
  if(!g.hit&&g.botSweep&&s.x+s.vx**2/4<g.target-.12&&s.x>6)g.brush=g.time+160
  g.sweeping=!g.hit&&g.time<g.brush&&s.vx>0
  for(const a of g.stones)move(a,a===s&&g.sweeping)
  for(const [i,a] of g.stones.entries())for(let j=i+1;j<g.stones.length;j++){
    const b=g.stones[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)
    if(d>=2*radius||!d)continue
    const nx=dx/d,ny=dy/d,push=radius-d/2
    a.x-=nx*push
    a.y-=ny*push
    b.x+=nx*push
    b.y+=ny*push
    const impulse=.965*((a.vx-b.vx)*nx+(a.vy-b.vy)*ny)
    if(impulse<=0)continue
    a.vx-=nx*impulse
    a.vy-=ny*impulse
    b.vx+=nx*impulse
    b.vy+=ny*impulse
    if(impulse>.15)cue(g,'knock')
    g.hit=true
    g.note='Contact'
  }
  g.stones=g.stones.filter(a=>{
    if(a.x-radius<=29.83&&Math.abs(a.y)+radius<2.375)return true
    if(a===s){
      g.note=a.x>29.83?'Through the back':'Out wide'
      a.vx=a.vy=0
    }else g.removed++
    return false
  })
}

function settle(g,now){
  g.sweeping=false
  g.phase='rest'
  g.until=now+1400
  g.stones=g.stones.filter(a=>a.x-radius>hog)
  if(g.removed)g.note='Takeout · '+g.removed+' removed'
  else if(g.live.x-radius<=hog)g.note='Short of the hog line'
  else if(g.stones.includes(g.live))g.note=inside(g.live)?'In the house':'Guard in play'
  cue(g,'tap')
  if(g.index+1<4*g.sides.length)return
  const {side,points}=measure(g.stones)
  if(points)g.sides[side].score+=points
  g.note=points?g.sides[side].name+' scores '+points:'Blank end'
  g.next=side??g.first
  g.phase='end'
  g.until=now+3600
  cue(g,'good')
  if(g.end<g.ends)return
  const high=Math.max(...g.sides.map(t=>t.score))
  const leaders=g.sides.filter(t=>t.score===high)
  if(leaders.length>1&&g.end===g.ends)return
  g.phase='results'
  g.outcome=leaders.length===1?leaders[0].name+' wins!':'Shared victory'
  cue(g,'win')
}

function tick(g,now,auto){
  if(g.phase==='results')return false
  if(g.phase==='aim'){
    if(!auto(g.turn))return false
    if(!g.intent){
      plan(g)
      g.until=Math.max(now+1100,g.until)
      return true
    }
    if(now<g.until)return false
    launch(g,g.intent.weight,now)
  }else if(g.phase==='slide'){
    g.botSweep=g.sides[g.side].members.some(auto)
    while(g.time+dt*1000<=now){
      g.time+=dt*1000
      step(g)
      if(!g.stones.some(s=>s.vx||s.vy)){
        settle(g,now)
        break
      }
    }
  }else{
    if(now<g.until)return false
    if(g.phase==='end'){
      g.end++
      g.first=g.next
      g.stones=[]
      g.index=0
    }else g.index++
    prepare(g,now)
  }
  return true
}

function view(g){
  const {phase,turn,side,shot,spin,aim,note,end,ends,index,sweeping,cue}=g
  const hammer=(g.first+g.sides.length-1)%g.sides.length
  const used=g.sides.map((_,i)=>{
    const offset=(i-g.first+g.sides.length)%g.sides.length
    return Math.ceil((index+(phase==='aim'?0:1)-offset)/g.sides.length)
  })
  return {phase,turn,side,shot,spin,aim,note,end,ends,index,sweeping,cue,hammer,used,
    status:g.outcome??(phase==='end'?note:'End '+end+' · '+g.sides[side].name),
    sides:g.sides.map(({members,name,score})=>({members,name,score})),
    stones:g.stones.map(s=>({x:s.x,y:s.y,side:s.side,angle:s.angle,live:s===g.live&&phase==='slide'})),
    guide:phase==='aim'?path(aim,spin,28):[],count:measure(g.stones),
    canSweep:phase==='slide'&&!g.hit&&g.live.vx>0}
}

export const rules={start,input,tick,view}
