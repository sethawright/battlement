import {rules} from './rules.js'
import {seeded,finish} from '../../kit/testing.js'

export function frames(){
  const players=['JacquelineRose','MaximilianWolf','ChristinaJames','MontgomeryHill'].map((name,id)=>({name,id,bot:true}))
  const out=[]
  for(const track of [0,1,2]){
    const g=rules.start({players,options:{track,laps:12},now:0,random:seeded(1)})
    function take(now){
      rules.tick(g,now,()=>true)
      out.push({players,now,game:rules.view(g,null)})
    }
    if(!track)take(1100)
    take(22400)
    if(track===1){
      g.cars[1].off=g.ms+830
      take(22410)
    }
    if(track===2){
      let now=22400
      while(!Number.isFinite(g.deadline))rules.tick(g,now+=100,()=>true)
      take(now)
      take(finish(rules,g,{now}))
    }
  }
  return out
}
