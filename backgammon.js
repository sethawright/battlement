import {randomInt} from 'node:crypto'

// White travels 24 to 1, Blue 1 to 24. Both use 25 for bar and 0 for off.
const die=()=>randomInt(1,7)
const color=id=>id?'Blue':'White'
const sign=id=>id?-1:1
const distance=(id,p)=>id?25-p:p
export function startBackgammon(){
  const points=Array(25).fill(0)
  for(const [p,n] of [[24,2],[13,5],[8,3],[6,5]]){
    points[p]=n
    points[25-p]=-n
  }
  const g={points,bar:[0,0],off:[0,0],step:0,last:null}
  let a=die(),b=die()
  while(a===b)b=die()
  g.turn=a>b?0:1
  g.note='Opening roll · White '+a+' / Blue '+b
  roll(g,[a,b])
  return g
}
function candidates(g,d){
  const id=g.turn,s=sign(id),moves=[]
  let far=0
  for(let p=1;p<=24;p++)if(g.points[p]*s>0)far=Math.max(far,distance(id,p))
  const sources=g.bar[id]?[25]:g.points.map((n,p)=>n*s>0?p:0).filter(Boolean)
  for(const from of sources){
    const left=from===25?25:distance(id,from)
    if(d>=left){
      if(far<=6&&(d===left||left===far))moves.push({from,to:0,d})
    }else{
      const to=distance(id,left-d)
      if(g.points[to]*s>=-1)moves.push({from,to,d})
    }
  }
  return moves
}
function apply(g,{from,to,d}){
  const id=g.turn,s=sign(id)
  if(from===25)g.bar[id]--
  else g.points[from]-=s
  if(!to)g.off[id]++
  else{
    if(g.points[to]===-s){
      g.points[to]=0
      g.bar[1-id]++
    }
    g.points[to]+=s
  }
  g.dice.splice(g.dice.indexOf(d),1)
}
function after(g,move){
  const copy={points:g.points.slice(),bar:g.bar.slice(),off:g.off.slice(),dice:g.dice.slice(),turn:g.turn}
  apply(copy,move)
  return copy
}
// A locally valid move can strand another die. Explore both orders and
// expose only first steps of sequences using the maximum number of dice.
function depth(g){
  let best=0
  for(const d of new Set(g.dice)){
    for(const m of candidates(g,d)){
      best=Math.max(best,1+depth(after(g,m)))
      if(best===g.dice.length)return best
    }
  }
  return best
}
export function legalMoves(g){
  let best=0,moves=[]
  for(const d of new Set(g.dice)){
    for(const m of candidates(g,d)){
      const n=1+depth(after(g,m))
      if(n>best){best=n;moves=[]}
      if(n===best)moves.push(m)
    }
  }
  if(best===1){
    const high=Math.max(...moves.map(m=>m.d))
    moves=moves.filter(m=>m.d===high)
  }
  return moves
}
function update(g){
  g.moves=legalMoves(g)
  if(g.moves.length){
    g.phase='move'
    g.status=color(g.turn)+' to move'
  }else{
    if(g.dice.length)g.note+=' · No legal move'
    g.turn=1-g.turn
    g.phase='roll'
    g.status=color(g.turn)+' to roll'
    g.dice=[]
  }
}
function roll(g,[a,b]){
  g.dice=a===b?[a,a,a,a]:[a,b]
  update(g)
}
export function backgammonInput(g,id,m){
  if(g.phase==='results'||g.turn!==id||m.step!==g.step)return false
  if(g.phase==='roll'&&m.type==='roll'){
    const a=die(),b=die()
    g.note=color(id)+' rolled '+a+' and '+b
    roll(g,[a,b])
  }else if(g.phase==='move'&&m.type==='checker'){
    const move=g.moves.find(x=>x.from===m.from&&x.to===m.to&&x.d===m.d)
    if(!move)return false
    const {from,to}=move
    const hit=g.points[to]===-sign(id)
    apply(g,move)
    g.last=move
    g.note=color(id)+' · '+(from===25?'Bar':from)+' → '+(to||'Off')+(hit?' · Hit':'')
    if(g.off[id]===15){
      g.phase='results'
      g.winner=id
      g.status=color(id)+' wins!'
      g.moves=[]
      g.dice=[]
    }else update(g)
  }else return false
  g.step++
  return true
}

export function playBackgammonBot(g){
  if(g.phase==='roll')return backgammonInput(g,g.turn,{type:'roll',step:g.step})
  if(g.phase!=='move')return false
  const side=sign(g.turn)
  function score({from,to,d}){
    const target=g.points[to]*side,source=g.points[from]*side
    return (!to?30:target===-1?22:target===1?14:target===0?-4:0)
      +(source===1?6:source===2?-7:0)+d
  }
  const move=g.moves.reduce((best,m)=>score(m)>score(best)?m:best)
  return backgammonInput(g,g.turn,{type:'checker',step:g.step,...move})
}
