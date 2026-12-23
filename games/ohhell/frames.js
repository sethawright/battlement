import {rules} from './rules.js'
import {seeded,finish} from '../../kit/testing.js'

export function frames(){
  const frames=[]
  for(const n of [7,4,3]){
    const players=['ScarletTempest','MidnightEmbers','CinnamonCinder','FlickeringFire','BrambleBurglar','ThunderThistle','PeppercornMist']
      .slice(0,n).map((name,id)=>({name,id,online:true}))
    const g=rules.start({players,now:0,random:seeded(18),options:{length:'full'}})
    const seen=new Set()
    finish(rules,g,{step:100,each(g,now){
      if(seen.has(g.phase))return
      if(n===7){
        if(g.round<7||g.phase==='play'&&g.trick.length!==6||now-g.at<800&&g.phase!=='results')return
      }else if(n===4?g.up!==null||g.phase!=='bid':g.round!==17||g.phase!=='collect'||now-g.at<500)return
      frames.push({players,now,game:rules.view(g,null)})
      seen.add(g.phase)
    }})
  }
  return frames
}
