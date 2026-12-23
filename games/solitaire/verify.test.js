import test from 'node:test'
import assert from 'node:assert/strict'
import {seeded,finish} from '../../kit/testing.js'
import {rules,verified} from './rules.js'

function solve(seed,draw){
  const g=rules.start({players:[{id:4}],options:{draw,deal:'random'},now:0,random:seeded(seed)})
  let now=0
  while(g.phase==='play'&&g.moves<160&&g.passes<2){
    rules.tick(g,now+=1300,()=>true)
    if(now>210000)return false
  }
  if(g.phase==='play')return false
  finish(rules,g,{now,limit:60000})
  return g.piles.slice(8).every(p=>p.length===13)
}

for(const draw of [1,3]){
  if(process.env.FIND_DEALS){
    const pool=[]
    for(let seed=1;pool.length<64;seed++)if(solve(seed,draw))pool.push(seed)
    console.log(draw,pool.join(','))
  }
  test('every stored draw-'+draw+' deal has a legal solution',()=>{
    for(const seed of verified[draw])assert.ok(solve(seed,draw),'seed '+seed)
  })
}
