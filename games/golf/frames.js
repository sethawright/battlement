import {rules} from './rules.js'
import {finish,seeded} from '../../kit/testing.js'

export function frames(){
  const players=Array.from({length:6},(_,id)=>({id,name:'WatermelonBay'+id,bot:true}))
  const g=rules.start({players,now:0,random:seeded(4)})
  const samples=[],seen=new Set()
  finish(rules,g,{each:(state,now)=>{
    if(g.phase==='aim'&&g.aim&&g.team.every(p=>p.n&&!p.done)&&!seen.has('crowd')){
      samples.push({players,game:rules.view(state),now})
      seen.add('crowd')
    }
    const key=g.phase==='aim'&&g.aim?g.index:g.phase==='roll'&&g.ball.z>40?'jump':
      g.phase==='pause'&&g.note==='Hole in one!'&&now-g.since===600?'ace':
      g.phase==='card'&&g.index===7?'card':g.phase==='results'?'results':null
    if(key===null||seen.has(key))return
    seen.add(key)
    samples.push({players,game:rules.view(state),now})
  }})
  return samples
}
