// Tile IDs use a fixed stride so neighbors never wrap into a different row.
export const key=(x,y)=>y*64+x
export const xy=k=>[k%64,Math.floor(k/64)]
export const square=k=>[k,k+1,k+64,k+65]
export const shapes=['#','##','###','##/#.','###/.#.','.##/##.','#./#./##']
export const pool=[0,1,1,1,2,2,3,3,3,4,5,6]
export function piece(shape,turns=0){
  let cells=shapes[shape].split('/').flatMap((row,y)=>
    [...row].flatMap((c,x)=>c==='#'?[[x,y]]:[]))
  for(let i=0;i<turns;i++){
    const bottom=Math.max(...cells.map(c=>c[1]))
    cells=cells.map(([x,y])=>[bottom-y,x])
  }
  return cells.map(([x,y])=>key(x,y))
}
export const width=54,height=30
export const defaultGunHP=7
export const gunOptions=[0,3,5,7,9]
export const ballRadius=10/24
export const flightMs=600,blastMs=520,wipeMs=1000,rebuildMs=25000
// Battle coordinates measure distance from the top-left edge in tile units.
export function aimCell(x,y){
  if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>=width||y<0||y>=height)return null
  return key(Math.floor(x),Math.floor(y))
}
export const neighbors=[-1,1,-64,64,-63,63,-65,65]
export const onMap=k=>Number.isInteger(k)&&k>=0&&k%64<width&&k<64*height
// Sample winding banks once. Server collisions and the TV use the same tile ownership.
const maps=new Map()
export function layout(count,delta=true){
  const kind=count===2?'ford':delta?'fork':'braid'
  if(maps.has(kind))return maps.get(kind)
  const owners=[],zones=Array.from({length:count},()=>[])
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const k=key(x,y)
    let zone
    if(count===2){
      const river=26.5+3*Math.sin(y*.29)+Math.sin(y*.73)
      zone=Math.abs(x-river)<1.2?-1:x<river?0:1
    }else if(delta){
      const branch=27.5+Math.abs(y-15)*1.08+1.7*Math.sin((y-15)*.54)
      const west=15+Math.sin((x-24)*.36)*1.8
      zone=Math.abs(x-branch)<1.28||x<branch&&Math.abs(y-west)<1.05?-1:x>branch?2:y<west?0:1
    }else{
      const a=17+2*Math.sin(y*.4),b=36+2*Math.cos(y*.37)
      zone=Math.min(Math.abs(x-a),Math.abs(x-b))<1.15?-1:x<a?0:x<b?1:2
    }
    owners[k]=zone
    if(zone>=0)zones[zone].push(k)
  }
  const map={kind,width,height,count,delta}
  maps.set(kind,map)
  terrain[kind]={owners,zones}
  return map
}
const terrain={}
function tiles(b){
  if(!terrain[b.kind])layout(b.kind==='ford'?2:3,b.kind==='fork')
  return terrain[b.kind]
}
export const owner=(b,k)=>onMap(k)?tiles(b).owners[k]:-1
export const cells=b=>tiles(b).zones[b.zone]
export const inside=(b,k)=>owner(b,k)===b.zone
export const sites={
  ford:[[[4,7],[14,7],[9,18],[18,24]],[[47,7],[37,7],[42,18],[35,24]]],
  fork:[[[5,5],[13,7],[21,5],[30,3]],[[5,22],[13,24],[21,21],[28,25]],[[45,5],[47,13],[37,14],[45,22]]],
  braid:[[[4,5],[9,10],[5,17],[9,24]],[[25,4],[28,11],[24,18],[28,25]],[[46,5],[42,11],[47,18],[42,24]]]
}
export function open(b,k){
  return inside(b,k)&&!b.walls.includes(k)&&!b.keeps.some(a=>square(a).includes(k))
    &&!b.guns.some(g=>square(g.at).includes(k))
}
export function fits(b,at,cells){
  return inside(b,at)&&cells.every(d=>open(b,at+d))
}
export function buildable(b,k,gun=false){
  return open(b,k)&&(!gun||b.land.includes(k))
}
export function legalGun(b,at){
  return square(at).every(k=>buildable(b,k,true))
}
export function capture(b){
  const walls=new Set(b.walls),seen=new Set()
  b.land=[]
  b.safe=[]
  // Mark each component once. A component touching the shore is flooded.
  for(const start of cells(b)){
    if(walls.has(start)||seen.has(start))continue
    const q=[start]
    seen.add(start)
    let wet=false
    for(const k of q){
      for(const d of neighbors){
        const a=k+d
        if(!inside(b,a)){wet=true;continue}
        if(walls.has(a)||seen.has(a))continue
        seen.add(a);q.push(a)
      }
    }
    if(wet)continue
    const keeps=b.keeps.filter(a=>q.includes(a))
    if(keeps.length){
      b.safe.push(...keeps)
      b.land.push(...q)
    }
  }
}
export function compare(a,b){
  return Number(!!a.out)-Number(!!b.out)||b.score-a.score
}
export const phases={
  choose:'Choose your keep',arm:'Place cannons',battle:'Bombard',settle:'Cease fire',
  repair:'Rebuild',last:'Last piece',retry:'Rebuild again',tally:'Counting points',results:'Final standings'
}
export const colors=['#ff7960','#80b6ff','#ffd352']
export const symbols=['◆','▲','●']

// Count edge contacts against the original board. Newly exposed tips last
// until the next rebuild, even if both ends of a run disappear together.
export function trimWalls(walls){
  const occupied=new Set(walls),kept=[],swept=[]
  const edges=[-1,1,-64,64]
  for(const k of walls){
    if(edges.filter(d=>occupied.has(k+d)).length<2)swept.push(k)
    else kept.push(k)
  }
  return {walls:kept,swept}
}

// The server banks points once. Every screen can reconstruct the same
// intermediate total from the round record, even after a reconnect.
export function scoreFrame(g,b,now){
  if(g.phase!=='tally'||b.ledger.length!==g.round)return {total:b.score}
  const r=b.ledger.at(-1)
  let elapsed=now-g.sweepStart-wipeMs
  let total=b.score-r.points
  if(elapsed<0)return {total}
  for(const [label,value,delay] of [
    ['Destruction',r.destruction,800],
    ['Territory',r.area,1100],
    ['Castle bonus',r.bonus,1300]
  ]){
    if(elapsed<delay){
      const added=Math.floor(value*Math.min(1,elapsed/(delay*.82)))
      return {total:total+added,label,value}
    }
    total+=value
    elapsed-=delay
  }
  return {total:b.score,label:'Round total',value:r.points}
}

// A placement can reach the screen in the first snapshot of the next phase.
export function castleSecured(old,g){
  if(!old||old.round!==g.round||!['choose','repair','last'].includes(old.phase))return false
  return g.boards.some((b,i)=>b.safe.some(k=>!old.boards[i].safe.includes(k)))
}

export function resultAction({players,leader,me}){
  const player=players.find(p=>p.id===me)
  if(!player)return null
  const others=players.filter(p=>p.id!==me)
  if(me===leader&&player.online&&others.length&&others.every(p=>p.online&&p.ready)){
    if(player.ready||others.every(p=>p.bot))return 'Rematch'
  }
  return player.ready?'Unready':'Ready'
}
