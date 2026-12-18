import {action} from './match.js'
import {key,xy,piece,fits,cells,open} from './rules.js'

// Bots use the same placement, reload and targeting checks as phone clients.
export function playBot(g,b,now){
  if(b.out)return
  const act=(type,fields)=>action(g,b,{type,phase:g.phase,round:g.round,index:b.index,...fields},now)
  if(g.phase==='battle'){
    const targets=g.boards.map((q,i)=>i).filter(i=>i!==b.zone&&!g.boards[i].out&&g.boards[i].walls.length)
    if(!targets.length)return
    const target=targets[Math.floor(Math.random()*targets.length)]
    const walls=g.boards[target].walls
    const at=walls[Math.floor(Math.random()*walls.length)]
    const [x,y]=xy(at)
    const offset=()=>.5+(Math.random()-.5)*1.2
    act('fire',{x:x+offset(),y:y+offset()})
  }
  if(!['repair','last'].includes(g.phase)||b.shape===null)return
  const plan=nextFort(b)
  if(!plan)return
  const choice=placement(b,plan)
  if(choice){
    for(let n=0;n<choice.turns;n++)act('rotate',{at:choice.at})
    act('place',{at:choice.at})
  }
}

// Repair the starting ring first. Then prefer unfinished enclosures, breaking
// ties by distance to home. A secondary courtyard leaves room for more guns.
function nextFort(b){
  const home=b.keeps[b.home],[hx,hy]=xy(home)
  const walls=new Set(b.walls)
  let best
  for(const keep of b.keeps){
    if(b.safe.includes(keep))continue
    const [x,y]=xy(keep)
    for(const radius of keep===home?[3]:[2,3,1]){
      const missing=new Set(),interior=new Set()
      for(let i=-radius;i<=radius+1;i++)for(let j=-radius;j<=radius+1;j++){
        const k=key(x+i,y+j)
        if(i===-radius||j===-radius||i===radius+1||j===radius+1){
          if(!walls.has(k))missing.add(k)
        }else interior.add(k)
      }
      if(!missing.size||[...missing].some(k=>!open(b,k)))continue
      const cost=missing.size+Math.hypot(x-hx,y-hy)/100
      if(!best||cost<best.cost)best={missing,interior,cost,walls}
      if(keep===home)return best
      break
    }
  }
  return best
}

function placement(b,{missing,interior,walls}){
  let choice,best=-Infinity
  const masks=Array.from({length:4},(_,t)=>piece(b.shape,b.turn+t))
  // Only try moves that cover a gap. Prefer connected runs that survive
  // the sweep, and keep spare blocks outside the new courtyard.
  masks.forEach((mask,turns)=>{
    for(const gap of missing)for(const offset of mask){
      const at=gap-offset
      if(!fits(b,at,mask))continue
      let value=0
      for(const d of mask){
        const k=at+d
        if(missing.has(k))value+=100
        if(interior.has(k))value-=10
        for(const edge of [-1,1,-64,64])if(walls.has(k+edge))value++
      }
      if(value>best){best=value;choice={at,turns}}
    }
  })
  if(choice)return choice
  // An awkward piece may not fit a narrow breach. Spend it on unused land.
  const reserved=new Set(b.land)
  for(const keep of b.keeps){
    for(let i=-3;i<=4;i++)for(let j=-3;j<=4;j++)reserved.add(keep+key(i,j))
  }
  for(const [turns,mask] of masks.entries()){
    const at=cells(b).find(k=>mask.every(d=>!reserved.has(k+d))&&fits(b,k,mask))
    if(at!==undefined)return {at,turns}
  }
}
