import {seeded,finish} from '../../kit/testing.js'
import {rules} from './rules.js'

export function frames(){
  const players=['MarigoldRising','MidnightHarbor','GoldenMeridian','SilverStarling'].map((name,id)=>({id,name,online:true}))
  const g=rules.start({players,now:0,random:seeded(91)})
  const samples=[],seen=new Set()
  finish(rules,g,{each(g,now){
    if(seen.has(g.phase)||g.phase==='bid'&&g.turn!==3||
      g.phase==='play'&&(g.number<8||g.trick.length!==3||now-g.at<300)||
      g.phase==='collect'&&(g.number<10||now-g.at<550)||g.phase==='score'&&now-g.at<1100)return
    seen.add(g.phase)
    samples.push({players,now,game:rules.view(g,null)})
  }})
  return samples
}
