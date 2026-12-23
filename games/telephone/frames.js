import {rules} from './rules.js'
import {seeded} from '../../kit/testing.js'
import {substitute,point} from './ink.js'

export function frames(){
  const players=['WilhelminaMoon','ButtercupBeans','SunshineWalrus','MarshmallowMax','MoonlightDaisy','TeacupTrombone','ChristopherFox','JosephineCloud'].map((name,id)=>({name,id}))
  const g=rules.start({players,random:seeded(),now:0})
  const samples=[]
  let now=0
  const snap=()=>samples.push({players,now,game:structuredClone(rules.view(g,null))})
  const act=(id,type,data)=>rules.input(g,id,{turn:g.cue.id,type,...data},now)
  while(g.phase!=='reveal'){
    now+=5000
    for(const {id} of players){
      if(g.phase==='draw'){
        for(const s of substitute())act(id,'stroke',{...s,color:s.color===3?3+id%4:s.color})
        act(id,'stroke',{color:0,size:1,path:point(95,232)+point(40,170)+point(86,196)})
      }else act(id,'write',{text:g.step?'A cheerful lemon wearing a paper crown':'A sleepy sun trying on a pair of lightning bolt earrings'})
      act(id,'done')
      if(id===3&&g.step<3)snap()
    }
  }
  while(g.phase==='reveal'){
    now+=3700
    act(3,'react',{kind:1})
    now+=400
    if(!g.book&&g.row<3)snap()
    act(g.seats[g.book].id,'next')
  }
  snap()
  for(const {id} of players)act(id,'vote',{cursor:0})
  snap()
  return samples
}
