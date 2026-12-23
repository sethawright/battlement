import {rules} from './rules.js'
import {seeded,finish} from '../../kit/testing.js'

export function frames(){
  const players=['AlexandriaRose','MountainBadger','ClementineBlue','TangerineComet','PeppermintFizz','MarshmallowFox'].map((name,id)=>({name,id}))
  const g=rules.start({players,options:{rounds:3},now:0,random:seeded(2)})
  const frames=[],seen=new Set()
  function sample(now,key){
    if(seen.has(key))return
    seen.add(key)
    frames.push(structuredClone({now,players,game:rules.view(g,null)}))
  }
  sample(0,g.world)
  finish(rules,g,{each(g,now){
    if(g.phase==='aim')sample(now,g.world)
    if(g.phase==='flight'&&g.steps>44&&g.shots[0]?.y>125)sample(now,'flight')
    if(g.effects.length&&now-g.effects[0].at>=150)sample(now,'blast')
    if(['round','results','impact'].includes(g.phase))sample(now,g.phase)
  }})
  return frames
}
