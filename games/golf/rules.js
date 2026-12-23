import {course} from './course.js'
import {launch,step,plan} from './physics.js'

function cue(g,sound){
  g.cue={id:g.cue.id+1,sound}
}
function turn(g,now){
  g.phase='aim'
  g.serial++
  g.since=now
  g.aim=null
  g.trail=[]
  g.result=null
  g.note=''
  cue(g,'turn')
}
function tee(g,now){
  const [x,y]=course[g.index].tee
  for(const p of g.team)Object.assign(p,{x,y,n:0,done:false})
  g.current=0
  turn(g,now)
}
function start({players,options,now,random}){
  const holes=[3,6,9].includes(options?.holes)?options.holes:9
  const team=players.map(({id,name,bot})=>({id,name,bot,scores:[],total:0}))
  const g={holes,team,index:0,serial:0,random,cue:{id:0}}
  tee(g,now)
  return g
}
function putt(g,{a,power},now){
  const p=g.team[g.current]
  g.plan=g.botAt=null
  g.ball=launch(p,a,power,now)
  p.n++
  g.phase='roll'
  g.aim=null
  cue(g,'tap')
}
function input(g,id,m,now){
  const p=g.team[g.current]
  if(g.phase!=='aim'||p.bot||id!==p.id||m?.turn!==g.serial)return false
  if(!['aim','putt'].includes(m.type)||!Number.isFinite(m.a)||Math.abs(m.a)>Math.PI||
    !Number.isFinite(m.power)||m.power<0||m.power>1)return false
  if(m.type==='putt'){
    if(m.power<.05)return false
    putt(g,m,now)
  }else g.aim=m.power?{a:m.a,power:m.power}:null
  return true
}
function settle(g,p,result,now){
  const b=g.ball
  if(result==='water')p.n=Math.min(8,p.n+1)
  else Object.assign(p,{x:b.x,y:b.y})
  p.done=result==='cup'||p.n===8
  g.phase='pause'
  g.since=now
  g.result=result
  g.note=result==='water'?'Splash! +1':result==='cup'?p.n===1?'Hole in one!':'In for '+p.n:
    p.done?'Stroke limit':b.skipped?'Lip out!':'At rest'
  cue(g,result==='water'?'splash':result==='cup'?p.n===1?'cheer':'good':'tick')
}
function advance(g,now){
  if(g.team.some(p=>!p.done)){
    do g.current=(g.current+1)%g.team.length
    while(g.team[g.current].done)
    return turn(g,now)
  }
  for(const p of g.team){
    p.scores.push(p.n)
    p.total+=p.n
  }
  g.since=now
  g.phase=g.index+1===g.holes?'results':'card'
  cue(g,g.phase==='results'?'win':'reveal')
}
function tick(g,now,auto){
  const p=g.team[g.current]
  if(g.phase==='results')return false
  if(g.phase==='card'){
    if(now-g.since>=4200){
      g.index++
      tee(g,now)
    }
    return true
  }
  if(g.phase==='pause'){
    if(now-g.since>=(p.done||g.result==='water'?1500:450))advance(g,now)
    return true
  }
  if(g.phase==='aim'){
    if(auto(p.id)){
      if(!g.botAt)g.botAt=now+1300
      if(now>=g.botAt-700&&!g.plan)g.aim=g.plan=plan(p,g.index,g.botAt,g.random)
      if(now>=g.botAt){
        putt(g,g.plan,now)
      }
      return true
    }
    if(g.botAt){
      g.plan=g.botAt=g.aim=null
      return true
    }
    return !!course[g.index].gate
  }
  const b=g.ball
  while((b.steps+1)*1000<=(now-b.start)*180){
    const result=step(b,g.index)
    if(b.sound)cue(g,b.sound)
    if(b.warp){
      b.warp=false
      g.trail=[]
    }
    if(b.steps%4===0){
      g.trail.push([b.x,b.y-b.z])
      if(g.trail.length>14)g.trail.shift()
    }
    if(result){
      settle(g,p,result,now)
      break
    }
  }
  return true
}
function view(g){
  const {phase,holes,index,current,serial,since,aim,trail,note,cue}=g
  const team=g.team.map(({id,name,x,y,n,done,total,scores})=>({id,name,x,y,n,done,total,scores:[...scores]}))
  const p=team[current]
  let status=p.name+(phase==='aim'?' to putt':phase==='roll'?' is putting':' · '+note)
  if(phase==='card')status='Next up · '+course[index+1].name
  if(phase==='results'){
    const low=Math.min(...team.map(q=>q.total)),leaders=team.filter(q=>q.total===low)
    status=team.length===1?low+' strokes · Par '+course.slice(0,holes).reduce((s,h)=>s+h.par,0):
      leaders.length===1?leaders[0].name+' wins!':'Tie at '+low+' strokes'
  }
  if(phase==='roll')Object.assign(p,{x:g.ball.x,y:g.ball.y,z:g.ball.z})
  const splash=phase==='pause'&&g.result==='water'?[g.ball.x,g.ball.y]:null
  return {phase,holes,index,current,serial,since,aim,trail:[...trail],note,cue,team,status,splash}
}
export const rules={start,input,tick,view}
