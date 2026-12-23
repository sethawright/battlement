import {shuffle} from '../../kit/cards.js'

const flights=[
  [2,3,2,3,3],[2,3,4,3,4],[2,3,3,4,4],
  [3,4,4,5,5],[3,4,4,5,5],[3,4,4,5,5]
]
const size=g=>g.sizes[g.round]
const threshold=g=>g.ids.length>=7&&g.round===3?2:1
const last=g=>g.log.at(-1)
const leader=g=>g.ids[g.index]
const score=g=>g.lamps.filter(l=>l.lit).length

function enter(g,phase,now,sound){
  g.phase=phase
  g.since=now
  g.cue={id:g.cue.id+1,sound}
}
function start({players,options={},random,now,previous}){
  const ids=players.map(p=>p.id),n=ids.length
  const order=shuffle(ids,random),soot=order.slice(0,n===10?4:n>=7?3:2)
  const glow=order.slice(soot.length)
  const prism=options.prism!==false?glow[0]:null,dew=options.dew?glow[1]:null
  const pair=shuffle([soot[0],shuffle(glow.slice(1),random)[0]],random)
  const ally=shuffle(glow.filter(id=>id!==dew),random)[0]
  const roles=Object.fromEntries(ids.map(id=>[id,soot.includes(id)?'Soot':id===prism?'Prism':id===dew?'Dew':'Glow']))
  const index=previous?(previous.index+1)%n:Math.floor(random()*n)
  return {ids,roles,soot,pair,ally,index,random,talk:options.talk??60,sizes:flights[n-5],
    phase:'pick',since:now,cue:{id:1,sound:'shuffle'},round:0,team:[],rejects:0,
    log:[],lamps:[],sealed:new Map()}
}
function settle(g,now,fumes){
  const lit=fumes!==null&&fumes<threshold(g)
  g.lamps.push({lit,fumes})
  enter(g,'light',now,lit?'good':'bad')
}
function seal(g,id,value,now){
  g.sealed.set(id,value)
  if(g.phase==='vote'&&g.sealed.size===g.ids.length){
    const yes=g.ids.filter(i=>g.sealed.get(i))
    const passed=yes.length>g.ids.length/2
    g.log.push({round:g.round,team:g.team,lead:leader(g),yes,passed})
    g.sealed.clear()
    if(!passed)g.rejects++
    enter(g,'roll',now,passed?'reveal':'knock')
  }
}
function input(g,id,m,now){
  if(!g.ids.includes(id)||!m||m.step!==g.cue.id)return false
  if(g.phase==='pick'&&id===leader(g)){
    if(m.type==='wing'&&g.ids.includes(m.seat)){
      if(g.team.includes(m.seat))g.team=g.team.filter(i=>i!==m.seat)
      else if(g.team.length<size(g))g.team.push(m.seat)
      else return false
    }else if(m.type==='discuss'&&g.team.length===size(g))enter(g,'talk',now,'turn')
    else return false
  }else if(g.phase==='talk'&&id===leader(g)&&m.type==='poll')enter(g,'vote',now,'card')
  else if(g.sealed.has(id)||typeof m.value!=='boolean')return false
  else if(g.phase==='vote'&&m.type==='ballot')seal(g,id,m.value,now)
  else if(g.phase==='fly'&&m.type==='wick'&&g.team.includes(id)&&(m.value||g.soot.includes(id)))seal(g,id,m.value,now)
  else return false
  return true
}
function rotate(g,now){
  g.team=[]
  g.index=(g.index+1)%g.ids.length
  enter(g,'pick',now,'turn')
}
function tick(g,now,auto){
  if(g.phase==='results')return false
  const age=now-g.since
  if(g.phase==='pick'&&age>=2500&&auto(leader(g))){
    const rest=shuffle(g.ids.filter(i=>!g.team.includes(i)),g.random)
    g.team.push(...rest.slice(0,size(g)-g.team.length))
    enter(g,'talk',now,'turn')
  }else if(g.phase==='talk'&&((g.talk&&age>=g.talk*1000)||(age>=5000&&auto(leader(g)))))enter(g,'vote',now,'card')
  else if(g.phase==='vote'||g.phase==='fly'){
    const flying=g.phase==='fly'
    if(age>=2500){
      for(const id of flying?g.team:g.ids){
        if(!g.sealed.has(id)&&auto(id))seal(g,id,true,now)
        if(g.phase==='roll')break
      }
    }
    if(flying&&age>=6500&&g.sealed.size===size(g)){
      // Drop the seat mapping before the lantern starts spinning.
      g.mix=shuffle([...g.sealed.values()],g.random)
      g.sealed.clear()
      enter(g,'spin',now,'shuffle')
    }
  }else if(g.phase==='roll'&&age>=3600){
    if(last(g).passed)enter(g,'fly',now,'turn')
    else if(g.rejects===4)settle(g,now,null)
    else rotate(g,now)
  }else if(g.phase==='spin'&&age>=2400){
    settle(g,now,g.mix.filter(v=>!v).length)
    delete g.mix
  }else if(g.phase==='light'&&age>=3800){
    if(score(g)===3||g.lamps.length-score(g)===3)enter(g,'results',now,'win')
    else{
      g.round++
      g.rejects=0
      rotate(g,now)
    }
  }else{
    const frame=Math.floor(now/66)
    if(frame===g.frame)return false
    g.frame=frame
  }
  return true
}
function view(g,id,now){
  const lit=score(g),dark=g.lamps.length-lit
  const status={
    pick:'Choose '+size(g)+' moths',talk:'Discuss the flight',vote:'Vote in private',
    roll:last(g)?.passed?'Flight approved':'Flight grounded',fly:'Tend the wick',
    spin:'Mixing the sparks…',light:g.lamps.at(-1)?.lit?'Lantern lit!':'Lantern dark!',
    results:lit===3?'Glow wins!':'Soot wins!'
  }[g.phase]
  const v={phase:g.phase,status,cue:g.cue,since:g.since,lead:leader(g),round:g.round,
    sizes:g.sizes,need:threshold(g),team:g.team,rejects:g.rejects,log:g.log,lamps:g.lamps,
    lit,dark,sootCount:g.soot.length,seconds:g.phase==='talk'&&g.talk?Math.max(0,Math.ceil(g.talk-(now-g.since)/1000)):null}
  if(g.phase==='results')v.roles=g.roles
  else if(g.ids.includes(id)){
    v.role=g.roles[id]
    v.done=g.sealed.has(id)
    if(v.role==='Soot')v.allies=g.soot.filter(i=>i!==id).sort((a,b)=>a-b)
    if(v.role==='Prism')v.pair=g.pair
    if(v.role==='Dew'&&g.lamps.length>=2)v.ally=g.ally
  }
  return v
}
export const rules={start,input,tick,view}
