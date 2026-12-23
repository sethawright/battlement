import {rules} from './rules.js'
import {seeded} from '../../kit/testing.js'

export function frames(){
  const players=['Alexandriabelle','ClementineRose','MaximilianJohn','PenelopeViolet'].map((name,id)=>({id,name:name.slice(0,14)}))
  const g=rules.start({players,options:{teams:1},now:0,random:seeded()})
  const sample=()=>({game:rules.view(g),players,now:g.time})
  const list=[sample()]
  rules.tick(g,2400,()=>false)
  list.push(sample())
  for(const [phase,half] of [['goal',1],['break',1],['kickoff',3],['results',3]]){
    Object.assign(g,{phase,half,left:0,score:phase==='kickoff'?[2,2]:[3,2],winner:0,scored:0,scorer:players[0].name,best:players[0].name})
    list.push(sample())
  }
  return list
}
