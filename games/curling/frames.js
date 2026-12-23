import {rules,measure} from './rules.js'
import {seeded,finish} from '../../kit/testing.js'

export function frames(){
  const samples=[]
  for(const n of [4,3]){
    const players=['SnowcapCharlie','MidnightMarten','FrostedJuniper','NorthernMallow'].slice(0,n).map((name,id)=>({name,id,bot:true}))
    const g=rules.start({players,now:0,options:{ends:2},random:seeded(32)})
    const snap=now=>samples.push(structuredClone({players,game:rules.view(g),now}))
    snap(0)
    const seen=new Set()
    let crowded=false
    finish(rules,g,{each:(g,now)=>{
      if(!crowded&&g.phase==='slide'&&g.index===4*g.sides.length-1&&g.live.x>23){
        crowded=true
        const busy=rules.view(g)
        const spots=[[27.7,.15],[28.4,-.25],[28.2,.9],[26.8,-.4],[29,-.8],[27,-1.2],
          [26.8,1.25],[27.5,-.6],[28.4,1.5],[29.45,.24],[25,.3]]
        busy.stones=spots.slice(0,g.index).map(([x,y],i)=>({x,y,side:i%g.sides.length,angle:i*1.8}))
        busy.stones.push(rules.view(g).stones.at(-1))
        busy.count=measure(busy.stones)
        samples.push(structuredClone({players,game:busy,now}))
      }
      if(seen.has(g.phase)||g.index<4||g.phase==='slide'&&(!g.sweeping||g.live.x<20))return
      seen.add(g.phase)
      snap(now)
    }})
  }
  return samples
}
