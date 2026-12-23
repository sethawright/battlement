import {rules} from './rules.js'
import {seeded} from '../../kit/testing.js'

export function frames(){
  const frames=[]
  for(const n of [5,10]){
    const players=Array.from({length:n},(_,id)=>({id,name:n===10?'WanderlustWing':['Ada','Bo','Mae','Jo','Lou'][id]}))
    const g=rules.start({players,options:{dew:true},now:0,random:seeded(n)})
    let now=0
    const snap=()=>frames.push(structuredClone({players,now,game:rules.view(g,null,now)}))
    const advance=ms=>rules.tick(g,now+=ms,()=>false)
    const act=(id,type,value,seat)=>rules.input(g,id,{type,value,seat,step:g.cue.id},now)
    while(g.phase!=='results'){
      const sample=g.round===(n===10?3:0)
      const lead=g.ids[g.index]
      const team=[...g.ids].sort((a,b)=>Number(g.soot.includes(b))-Number(g.soot.includes(a))).slice(0,g.sizes[g.round])
      for(const id of team)act(lead,'wing',null,id)
      if(sample)snap()
      act(lead,'discuss')
      if(sample)snap()
      act(lead,'poll')
      if(sample)snap()
      for(const id of g.ids)act(id,'ballot',id<n-2)
      if(sample)snap()
      advance(3700)
      if(sample)snap()
      for(const id of team)act(id,'wick',g.round%2===0||!g.soot.includes(id))
      advance(6700)
      if(sample)snap()
      advance(2500)
      if(sample)snap()
      advance(3900)
    }
    snap()
  }
  return frames
}
