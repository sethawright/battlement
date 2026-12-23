import {rules} from './rules.js'
import {seeded} from '../../kit/testing.js'

export function frames(){
  const players=[{id:2,name:'WinterMountain'}],list=[]
  const g=rules.start({players,options:{draw:3},random:seeded(34),now:0})
  const sample=now=>list.push({players,now,game:rules.view(g,null,now)})
  sample(500)
  let now=0
  while(g.phase==='play'){
    rules.tick(g,now+=1400,()=>true)
    if(g.moves===14)sample(now+350)
  }
  sample(now+50)
  while(g.phase==='finish')rules.tick(g,now+=165,()=>true)
  sample(now+1150)
  rules.tick(g,now+=3600,()=>true)
  sample(now)
  return list
}
