import {clamp} from '../../kit/draw.js'
import {weapons} from './game.js'

const dt=1/120
const ground=(g,x)=>g.land[clamp(Math.round(x/6),0,216)]
const active=g=>g.tanks[g.index]
const live=g=>g.tanks.filter(p=>p.hp>0)
const radius=[74,114,54,92,78]
const strength=[42,58,29,50,32]
const signal=(g,sound)=>g.cue={id:g.cue.id+1,sound}

function turn(g,now){
  const p=active(g)
  g.phase='aim'
  g.turn++
  g.serial++
  const wind=(1+Math.floor(g.random()*10))*(g.random()<.5?-1:1)
  g.wind=wind===g.wind?-wind:wind
  g.started=now
  g.until=now+25000
  g.seconds=25
  g.plan=null
  g.hits=[]
  g.effects=[]
  g.shots=[]
  g.walk=0
  g.weapon=0
  g.notice=''
  p.fuel=3
  signal(g,'turn')
}

function round(g,now){
  g.round++
  g.world=(g.world+1)%3
  g.index=(g.round-1)%g.tanks.length
  g.turn=0
  const a=g.random()*7,b=g.random()*7,d=g.random()*7
  g.land=Array.from({length:217},(_,i)=>Math.round(463+78*Math.sin(i/24+a)+
    55*Math.cos(i/12+b)+23*Math.sin(i/5+d)))
  const n=g.tanks.length
  g.tanks.forEach((p,i)=>{
    const slot=(i+g.round-1)%n
    const x=6*Math.round(20+176*slot/(n-1)),y=ground(g,x)
    for(let j=-11;j<=11;j++){
      const k=x/6+j
      g.land[k]=Math.round(y+(g.land[k]-y)*Math.max(0,Math.abs(j)-5)/6)
    }
    Object.assign(p,{x,y,angle:x<648?45:135,power:72,hp:100,ammo:[-1,1,2,2,2],
      trail:[],shots:0,fall:0,vy:0,fuel:3,damage:0})
  })
  turn(g,now)
}

function start({players,options,now,random}){
  const tanks=players.map(({id,name})=>({id,name,wins:0,total:0}))
  const g={tanks,random,round:0,serial:0,world:Math.floor(random()*3),cue:{id:0},
    rounds:options?.rounds===3?3:1}
  round(g,now)
  return g
}

function projectile(p,angle,power){
  const a=angle*Math.PI/180,dx=Math.cos(a),dy=-Math.sin(a)
  return {x:p.x+dx*34,y:p.y-26+dy*34,vx:dx*power*9.7,vy:dy*power*9.7}
}

function advance(g,s){
  s.vx+=g.wind*9*dt
  s.vy+=700*dt
  s.x+=s.vx*dt
  s.y+=s.vy*dt
  if(s.x<0||s.x>1296)return 'miss'
  if(s.y>=ground(g,s.x))return 'ground'
  if(g.tanks.some(p=>p.hp&&Math.abs(s.x-p.x)<24&&s.y>p.y-36&&s.y<p.y))return 'tank'
}

// Try real trajectories, including obstacles, before adding ranging error.
function solve(g,p){
  let best=-Infinity,aim
  for(let i=0;i<220;i++){
    const angle=8+Math.floor(g.random()*165),power=22+Math.floor(g.random()*79)
    const s=projectile(p,angle,power)
    let hit
    for(let j=0;j<400&&!hit;j++)hit=advance(g,s)
    if(!hit||hit==='miss')continue
    let score=-Infinity
    for(const q of live(g)){
      const distance=Math.hypot(q.x-s.x,q.y-16-s.y)
      if(q!==p)score=Math.max(score,-distance+(100-q.hp)*.22)
    }
    score-=Math.max(0,130-Math.abs(s.x-p.x))*2
    if(score>best){
      best=score
      aim={angle,power}
    }
  }
  const error=(g.random()-.5)*10/(1+p.shots*.65)
  const choices=[1]
  if(aim&&aim.angle>25&&aim.angle<155)choices.push(2)
  if(g.tanks.some(t=>t!==p&&t.hp&&t.y<545))choices.push(4)
  const weapon=choices.find(i=>p.ammo[i]&&g.random()<.78)||0
  return {angle:aim?.angle??p.angle,power:clamp(Math.round((aim?.power??75)+error),10,100),weapon}
}

function fire(g,now){
  const p=active(g)
  if(g.weapon)p.ammo[g.weapon]--
  g.contenders=live(g)
  p.shots++
  p.trail=[]
  g.phase='flight'
  g.time=now
  g.steps=0
  g.shots=[projectile(p,p.angle,p.power)]
  signal(g,'launch')
}

function input(g,id,m,now){
  const p=active(g)
  if(!m||g.phase!=='aim'||p.id!==id||m.turn!==g.serial||now>=g.until||g.walk)return false
  const {type,angle,power,weapon,dir}=m
  if(type==='aim'){
    if(!Number.isInteger(angle)||angle<0||angle>180||!Number.isInteger(power)||power<10||power>100)return false
    if(angle===p.angle&&power===p.power)return false
    Object.assign(p,{angle,power})
  }else if(type==='load'){
    if(!Number.isInteger(weapon)||!p.ammo[weapon]||g.weapon===weapon)return false
    g.weapon=weapon
  }else if(type==='drive'){
    if(!p.fuel||![1,-1].includes(dir))return false
    const x=p.x+dir*36
    if(x<54||x>1242||live(g).some(q=>q!==p&&Math.abs(q.x-x)<102))return false
    p.fuel--
    g.walk=dir*36
    g.time=now
    signal(g,'slide')
  }else if(type==='fire')fire(g,now)
  else return false
  g.plan=null
  return true
}

function hurt(g,p,n){
  const loss=Math.min(p.hp,Math.round(n))
  if(loss<=0)return
  p.hp-=loss
  if(p!==active(g)){
    active(g).damage+=loss
    active(g).total+=loss
  }
  const hit=g.hits.find(h=>h.id===p.id)
  if(hit)hit.loss+=loss
  else g.hits.push({id:p.id,loss})
  if(!p.hp)g.effects.push({x:p.x,y:p.y-20,r:76,at:g.time})
}

function blast(g,{x,y}){
  const w=g.weapon,r=radius[w]
  g.effects.push({x,y,r,at:g.time})
  signal(g,'boom')
  for(const p of live(g)){
    const distance=Math.hypot(p.x-x,p.y-16-y)
    hurt(g,p,strength[w]*(1-Math.max(0,distance-24)/r))
  }
  for(let i=0;i<g.land.length;i++){
    const dx=(i*6-x)/(w===4?44:r)
    if(Math.abs(dx)>=1)continue
    const depth=(w===4?158:r*.68)*Math.sqrt(1-dx*dx)
    g.land[i]=clamp(Math.round(y+depth),g.land[i],638)
  }
}

function shoot(g){
  const next=[]
  for(const s of g.shots){
    const hit=advance(g,s)
    if(g.steps%10===0&&s.y>80){
      const trail=active(g).trail
      trail.push([Math.round(s.x),Math.round(s.y)])
      if(trail.length>16)trail.shift()
    }
    if(hit==='miss')continue
    if(hit==='ground'&&g.weapon===3&&!s.bounced){
      s.bounced=true
      s.y=ground(g,s.x)-5
      s.vy=-Math.max(170,Math.abs(s.vy)*.45)
      s.vx*=.58
      signal(g,'knock')
    }else if(hit){
      blast(g,s)
      continue
    }else if(g.weapon===2&&s.vy>=0&&!s.split){
      s.split=true
      for(const dx of [-80,80])next.push({...s,vx:s.vx+dx})
      signal(g,'crash')
    }
    next.push(s)
  }
  g.shots=next
}

// Transfer loose soil down steep faces. Each transfer conserves dirt.
function settle(g){
  let moving=false
  for(let i=1;i<g.land.length;i++){
    const diff=g.land[i]-g.land[i-1]
    if(Math.abs(diff)<=10)continue
    const shift=Math.sign(diff)*Math.min(2,Math.floor((Math.abs(diff)-9)/2))
    g.land[i]-=shift
    g.land[i-1]+=shift
    moving=true
  }
  for(const p of live(g)){
    const y=ground(g,p.x)
    if(p.y<y){
      p.vy+=1100*dt
      const drop=Math.min(y-p.y,p.vy*dt)
      p.fall+=drop
      p.y+=drop
      moving=true
    }
    if(p.y>=y){
      p.y=y
      hurt(g,p,(p.fall-32)*.48)
      p.fall=p.vy=0
    }
  }
  return moving
}

function resolve(g){
  const erosion=g.turn>=g.tanks.length*5&&live(g).length>1
  if(erosion){
    g.contenders=live(g)
    for(const p of g.contenders)p.hp=Math.max(0,p.hp-12)
  }
  g.notice=(g.hits.length?'Hit!':g.effects.length?'Crater':'Wide!')+(erosion?'   •   All −12 HP':'')
  g.phase='impact'
  g.until=g.time+1050
}

function nextTurn(g,now){
  const alive=live(g)
  if(alive.length>1){
    do g.index=(g.index+1)%g.tanks.length
    while(!active(g).hp)
    turn(g,now)
    return
  }
  const winner=alive[0]||g.contenders.sort((a,b)=>b.damage-a.damage)[0]
  winner.wins++
  g.winner=winner.id
  if(g.round===g.rounds||winner.wins===2){
    const champ=[...g.tanks].sort((a,b)=>b.wins-a.wins||b.total-a.total)[0]
    g.winner=champ.id
    g.phase='results'
    signal(g,'win')
  }else{
    g.phase='round'
    g.until=now+3000
    signal(g,'good')
  }
}

function tick(g,now,auto){
  if(g.phase==='results')return false
  if(g.phase==='round'||g.phase==='impact'){
    if(now>=g.until){
      if(g.phase==='round')round(g,now)
      else nextTurn(g,now)
      return true
    }
    return g.phase==='impact'&&g.effects.length>0
  }
  const p=active(g)
  if(g.phase==='aim'&&!g.walk){
    if(now>=g.until){
      fire(g,now)
      return true
    }
    if(auto(p.id)&&now-g.started>=650){
      if(!g.plan)g.plan={...solve(g,p),at:now,from:p.angle,powerFrom:p.power}
      const plan=g.plan,t=clamp((now-plan.at)/900,0,1)
      p.angle=Math.round(plan.from+(plan.angle-plan.from)*t)
      p.power=Math.round(plan.powerFrom+(plan.power-plan.powerFrom)*t)
      g.weapon=plan.weapon
      if(now-plan.at>=1350)fire(g,now)
      return true
    }
    const seconds=Math.ceil((g.until-now)/1000)
    if(g.seconds===seconds)return false
    g.seconds=seconds
    if(seconds<=3)signal(g,'tick')
    return true
  }
  while(g.time+dt*1000<=now+1e-7){
    g.time+=dt*1000
    if(g.walk){
      p.x+=Math.sign(g.walk)
      g.walk-=Math.sign(g.walk)
      const i=Math.floor(p.x/6)
      p.y=g.land[i]+(g.land[i+1]-g.land[i])*(p.x%6)/6
      if(!g.walk)break
    }else{
      g.steps++
      shoot(g)
      const moving=settle(g)
      if(!g.shots.length&&!moving){
        resolve(g)
        break
      }
    }
  }
  return true
}

function view(g,id){
  const p=active(g),me=g.tanks.find(q=>q.id===id)
  const end=['round','results'].includes(g.phase)
  const winner=end?g.tanks.find(q=>q.id===g.winner):null
  const status=end?winner.name+(g.phase==='round'?' wins round '+g.round:' wins!'):
    g.phase==='impact'?g.notice:p.name+' · '+(g.phase==='aim'?'Aiming':weapons[g.weapon])
  return {phase:g.phase,status,cue:g.cue,round:g.round,rounds:g.rounds,turn:g.serial,world:g.world,
    current:p.id,seconds:g.seconds,wind:g.wind,walking:!!g.walk,weapon:g.weapon,
    tanks:g.tanks.map(({id,name,x,y,hp,wins,total,angle,power,trail})=>
      ({id,name,x,y:Math.round(y),hp,wins,total,angle,power,trail})),
    land:String.fromCharCode(...g.land),hits:g.hits,effects:g.effects,
    shots:g.shots.map(({x,y})=>[Math.round(x),Math.round(y)]),
    ...(winner?{winner:winner.id}:{}),...(me?{ammo:me.ammo,fuel:me.fuel}:{})}
}

export const rules={start,input,tick,view}
