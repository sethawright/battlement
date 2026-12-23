import {circuit} from './circuit.js'
import {game} from './game.js'

const top=660,step=10
function start({players,options,now,random}){
  const track=options.track===-1?Math.floor(random()*3):options.track??0
  const cars=players.map(({id,bot,name},lane)=>({
    id,bot,name,lane,d:0,v:0,power:0,expires:0,slide:0,off:0,penalty:false,
    lap:0,last:0,best:0,time:0,next:120+random()*300,skill:.92+random()*.16,gas:0
  }))
  return {phase:'lights',track,road:circuit(track),random,cars,laps:options.laps??5,
    origin:now,ms:-3000,deadline:Infinity,cue:{id:1,sound:'tick'}}
}
function cue(g,sound){
  g.cue={id:g.cue.id+1,sound}
}
function input(g,id,m,now){
  if(g.phase==='results'||m?.type!=='drive'||!Number.isInteger(m.power)||
    m.power< -1||m.power>100||Object.keys(m).length!==2)return false
  const p=g.cars.find(q=>q.id===id)
  if(!p||p.bot||p.time)return false
  if(g.phase==='lights'&&m.power>0&&!p.penalty){
    p.penalty=true
    cue(g,'bad')
  }
  p.power=m.power
  p.expires=now-g.origin-3000+480
  return true
}
function ahead(g,p,seconds){
  let limit=850
  for(let d=0;d<=p.v*seconds;d+=16)limit=Math.min(limit,g.road.sample(p.d+d).limit)
  return limit
}
function drive(g,p,auto){
  if(p.time||g.ms<p.off||p.penalty&&g.ms<1500)return
  let power=g.ms<p.expires?p.power:0
  if(auto(p.id)){
    if(g.ms>=p.next){
      p.next=g.ms+95+g.random()*85
      const target=ahead(g,p,.23)*p.skill
      if(g.random()<.035)p.gas=100
      else if(p.slide>.25||p.v>target+50)p.gas=-1
      else p.gas=p.v<target-25?100:Math.min(100,target/top*100)
    }
    power=p.gas
  }
  const target=top*power/100
  p.v=Math.max(0,p.v+(power<0?-15:Math.max(-6,Math.min(8,target-p.v))))
  const {limit}=g.road.sample(p.d)
  const before=p.slide
  p.slide=Math.max(0,p.slide+(p.v>limit?(p.v/limit-1)*.10:-.045))
  if(before<.18&&p.slide>=.18)cue(g,'slide')
  if(p.slide>=1){
    p.off=g.ms+1650
    p.v=p.slide=0
    cue(g,'crash')
    return
  }
  p.d+=p.v*step/1000
  const line=(p.lap+1)*g.road.length
  if(p.d>=line){
    const time=g.ms-(p.d-line)*1000/p.v
    p.best=Math.min(p.best||Infinity,time-p.last)
    p.last=time
    if(++p.lap===g.laps){
      p.time=time
      p.d=line
      p.v=p.slide=0
      g.deadline=Math.min(g.deadline,g.ms+10000)
      cue(g,'cheer')
    }else cue(g,'turn')
  }
}
function tick(g,now,auto){
  if(g.phase==='results')return false
  const end=now-g.origin-3000,old=g.ms
  while(g.ms+step<=end){
    g.ms+=step
    if(g.ms<0){
      if(g.ms%1000===0)cue(g,'tick')
      continue
    }
    if(!g.ms){
      g.phase='race'
      cue(g,'launch')
      continue
    }
    for(const p of g.cars)drive(g,p,auto)
    if(g.ms>=g.deadline||g.cars.every(p=>p.time)){
      g.phase='results'
      cue(g,'win')
      break
    }
  }
  return old!==g.ms
}
function view(g,id){
  const order=[...g.cars].sort((a,b)=>b.d-a.d||a.time-b.time||a.lane-b.lane)
  const leader=order[0],phase=g.phase
  const cars=order.map(p=>({
    id:p.id,lane:p.lane,pos:Math.round(p.d%g.road.length*10),lap:p.lap,
    gap:Math.floor((leader.d-p.d)/g.road.length*100),best:Math.round(p.best),time:Math.round(p.time),
    off:Math.max(0,p.off-Math.max(0,g.ms)),slide:Math.round(p.slide*100),
    jump:p.penalty&&g.ms<1500
  }))
  const p=order.find(q=>q.id===id)
  const status=phase==='results'?leader.name+' wins!':phase==='lights'?'Wait for green':
    leader.time?'Finish in '+Math.ceil((g.deadline-g.ms)/1000)+'s':'Lap '+(leader.lap+1)+' / '+g.laps
  const frame={phase,status,cue:g.cue,cars,laps:g.laps,track:g.track,
    title:game.options[1].choices[g.track][1],ms:g.ms,left:leader.time?g.deadline-g.ms:0}
  if(p)frame.dial={speed:Math.round(p.v/top*100),risk:Math.min(100,Math.round(80*p.v/ahead(g,p,.38)))}
  return frame
}
export const rules={start,input,tick,view}
