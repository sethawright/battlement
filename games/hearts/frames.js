import {rules} from './rules.js'
import {seeded,finish} from '../../kit/testing.js'

export function frames(){
  const players=['MoonlitMeadows','ScarletSparrow','VelvetMidnight','BrambleThicket'].map((name,id)=>({name,id,online:id!==2}))
  const g=rules.start({players,now:0,random:seeded(44)})
  const frames=[],seen=new Set()
  function sample(g,now){
    if(seen.has(g.phase)||g.phase==='play'&&(g.trick.length!==3||now-g.at<300)||
      g.phase==='collect'&&(!g.gain||now-g.at<600)||g.phase==='score'&&now-g.at<1200)return
    seen.add(g.phase)
    frames.push({players,now,game:rules.view(g,null)})
  }
  sample(g,0)
  finish(rules,g,{each:sample})
  return frames
}
