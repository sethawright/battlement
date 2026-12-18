import {rebuildMs,defaultGunHP,trimWalls,ballRadius,aimCell,flightMs,blastMs,wipeMs,layout,key,xy,piece,pool,open,fits,legalGun,capture,onMap,owner,cells,sites,square,compare} from './rules.js'

const aimMs=4000
const duration={choose:10000,arm:8000,battle:aimMs+15000,settle:flightMs+blastMs+wipeMs,repair:rebuildMs,retry:wipeMs+2000,last:4000,tally:5000}
const distance=(a,b)=>Math.hypot(a%64-b%64,Math.floor(a/64)-Math.floor(b/64))
// Walk the 8×8 perimeter clockwise. Each beat adds a domino or a
// three-cell piece, including the bends at the lower corners.
const beats=[3,5,8,10,13,16,19,22,25,28]
const beatMs=300
function perimeter(b){
  let k=b.keeps[b.home]-key(3,3)
  const ring=[]
  for(const step of [1,64,-1,-64]){
    for(let i=0;i<7;i++){ring.push(k);k+=step}
  }
  return ring
}
function reset(b){
  b.walls=perimeter(b)
  b.guns=[]
  capture(b)
}
function build(b,now){
  if(b.safe.length)return
  const beat=Math.min(beats.length-1,Math.floor((now-b.lockTime)/beatMs))
  const count=beats[beat]
  if(b.walls.length===count)return
  b.walls=perimeter(b).slice(0,count)
  if(beat===beats.length-1)capture(b)
}
function lock(b,now){
  b.locked=true
  b.lockTime=now
  build(b,now)
}
export function start(players,rounds,delta,now,handicap=[],gunHP=defaultGunHP){
  const map=layout(players.length,delta)
  const boards=players.map((p,i)=>{
    const b={id:p.id,name:p.name,zone:i,gunHP,kind:map.kind,home:0,bot:!!p.bot,continues:2,out:false,index:0,
      keeps:sites[map.kind][i].slice(0,handicap.includes(p.id)?3:4).map(([x,y])=>key(x,y)),walls:[],guns:[],safe:[],land:[],
      score:0,survived:0,doubles:0,damage:0,ledger:[],hits:0,at:key(6,7)}
    if(b.bot)lock(b,now)
    return b
  })
  return {map,gunHP,boards,rounds,round:1,phase:'choose',until:now+duration.choose,shots:[],impacts:[],rubble:[],bag:[]}
}
function award(b){
  return b.safe.length+Number(b.safe.includes(b.keeps[b.home]))
}
function arm(b){
  delete b.lockTime
  delete b.swept
  const fresh=!b.ledger.length||!b.safe.length
  if(!b.safe.length)reset(b)
  b.at=b.safe[0]-key(2,2)
  b.hits=0
  b.slots=fresh?(b.ledger.length===0&&b.keeps.length===3?2:3):award(b)
  b.invalid=[]
  b.revived=false
  b.error=''
  for(const gun of b.guns)gun.active=gun.hp!==0&&b.land.includes(gun.at)
}
function placeGun(b,at){
  b.guns.push({at,hp:b.gunHP||null,active:true})
  b.slots--
}
function autoPlace(b){
  const available=cells(b).filter(k=>legalGun(b,k))
  const dist=k=>distance(k,b.keeps[b.home])
  available.sort((a,c)=>dist(a)-dist(c))
  for(const k of available){
    if(!b.slots)break
    if(legalGun(b,k))placeGun(b,k)
  }
  b.slots=0
}
function draw(g,b){
  b.turn=0
  const free=cells(b).filter(k=>open(b,k))
  if(!free.length){b.shape=null;return}
  while(true){
    if(b.index>=g.bag.length){
      // Start with compact shapes, then gradually make singles scarce.
      const bag=g.bag.length===0?[0,0,0,1,1,1,1,2,2,3,3,3]:[...pool]
      if(g.bag.length>=24)bag.push(4,5,6,2,3,5)
      for(let i=bag.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1))
        ;[bag[i],bag[j]]=[bag[j],bag[i]]
      }
      g.bag.push(...bag)
    }
    b.shape=g.bag[b.index++]
    for(let t=0;t<4;t++){
      const mask=piece(b.shape,t)
      if(free.some(k=>fits(b,k,mask)))return
    }
  }
}
function beginRepair(g,players){
  g.phase='repair'
  g.rubble=[]
  g.impacts=[]
  for(const b of players){
    delete b.swept
    delete b.aim
    delete b.courtyard
    delete b.flags
    capture(b)
    b.at=(b.safe[0]??b.keeps[b.home])-key(3,3)
    draw(g,b)
  }
}
const castleBonuses=[0,500,700,900,1000,1200]
function tally(g,players){
  g.sweepStart=g.until
  for(const b of players){
    Object.assign(b,trimWalls(b.walls))
    capture(b)
  }
  // No survivor means the same battle is still unresolved. Keep damage
  // and the shared piece queue, and defer all scoring and continue offers.
  if(players.every(b=>!b.safe.length)){
    g.rescues++
    g.phase='retry'
    return
  }
  g.phase='tally'
  for(const b of players){
    const keeps=b.safe.length
    // capture() counts each enclosed cell once, including occupied ground.
    const area=b.land.length,units=award(b)
    const destruction=2*b.hits,bonus=castleBonuses[units]
    const points=destruction+area+bonus
    b.ledger.push({keeps,hits:b.hits,area,units,destruction,bonus,points})
    b.score+=points
    b.survived+=Number(keeps>0)
    b.doubles+=Math.max(0,keeps-1)
    b.damage+=b.hits
    b.slots=award(b)
    for(const gun of b.guns)gun.active=gun.hp!==0&&b.land.includes(gun.at)
    b.offer=!keeps&&g.round<g.rounds&&b.continues>0
    if(!keeps&&!b.offer)b.out=true
    if(b.offer&&b.bot)accept(b)
  }
}
function accept(b){
  b.offer=false
  b.continues--
  b.revived=true
}
function advance(g){
  const {boards,phase}=g
  const players=boards.filter(b=>!b.out)
  if(phase==='choose'){
    g.phase='arm'
    players.forEach(arm)
  }else if(phase==='arm'){
    g.phase='battle'
    g.fireAt=g.until+aimMs
    g.rescues=0
    players.forEach((b,i)=>{
      autoPlace(b)
      for(const gun of b.guns)gun.ready=0
      const rival=players[(i+1)%players.length]
      const [x,y]=xy(rival.keeps[rival.home])
      b.aim={x:x+1,y:y+1}
      b.at=aimCell(b.aim.x,b.aim.y)
      b.courtyard=b.land
      b.flags=b.safe
    })
  }else if(phase==='battle')g.phase='settle'
  else if(phase==='settle'||phase==='retry')beginRepair(g,players)
  else if(phase==='repair')g.phase='last'
  else if(phase==='last')tally(g,players)
  else if(phase==='tally'){
    for(const b of boards)if(b.offer){b.offer=false;b.out=true}
    const alive=boards.filter(b=>!b.out).sort(compare)
    if(g.round===g.rounds||alive.length<2){
      g.phase='results'
      g.winners=alive.filter(b=>b.score===alive[0].score).map(b=>b.id)
      g.until=0
      return
    }
    g.round++
    g.phase='arm'
    alive.forEach(arm)
  }
  for(const b of boards)b.error=''
  g.until+=g.phase==='tally'&&boards.some(b=>b.offer)?8500:duration[g.phase]
}
// Lock one target at launch. A second shell aimed at the same segment
// must not jump to a neighbor after the first one destroys it.
function contactCell(g,from,x,y,cell){
  let best=null,nearest=Infinity
  for(const d of [0,-1,1,-64,64,-65,-63,63,65]){
    const k=cell+d
    const zone=owner(g.map,k)
    if(zone<0||zone===from||g.boards[zone].out)continue
    const b=g.boards[zone]
    if(!b.walls.includes(k)&&!b.guns.some(gun=>gun.hp>0&&square(gun.at).includes(k)))continue
    if(!d)return k
    const [u,v]=xy(k)
    const distance=Math.hypot(Math.max(u-x,0,x-u-1),Math.max(v-y,0,y-v-1))
    if(distance<=ballRadius&&distance<nearest){
      best=k
      nearest=distance
    }
  }
  return best
}
function launch(g,b,x,y,now){
  const gun=b.guns.find(a=>a.active&&a.ready<=now)
  if(!gun)return false
  const level=2-b.continues
  gun.ready=now+3000-level*450
  const at=aimCell(x,y)
  const contact=contactCell(g,b.zone,x,y,at)
  const travel=flightMs-level*100
  g.shots.push({from:b.zone,origin:gun.at,x,y,at,contact,travel,land:now+travel})
  g.shots.sort((a,b)=>a.land-b.land)
  return true
}
export function tick(g,now){
  if(g.phase==='choose'){
    for(const b of g.boards){
      if(!b.locked&&now>=g.until)lock(b,g.until)
      if(b.locked)build(b,now)
    }
    // The last player gets the same animation even when selection timed out.
    if(g.boards.every(b=>b.locked)){
      g.until=Math.max(...g.boards.map(b=>b.lockTime))+beats.length*beatMs
    }
  }
  if(g.phase==='arm'&&g.boards.every(b=>b.out||!b.slots))g.until=Math.min(now,g.until)
  if(g.phase==='results')return
  g.impacts=g.impacts.filter(s=>now-s.land<blastMs)
  while(g.shots.length&&g.shots[0].land<=now){
    const s=g.shots.shift(),b=g.boards[owner(g.map,s.contact)]
    const i=b&&b.zone!==s.from?b.walls.indexOf(s.contact):-1
    if(i>=0){
      b.walls.splice(i,1)
      g.boards[s.from].hits++
      s.hit=true
      g.rubble.push({at:s.contact,land:s.land})
      capture(b)
    }else if(b&&b.zone!==s.from){
      const gun=b.guns.find(a=>a.hp>0&&square(a.at).includes(s.contact))
      if(gun){
        gun.hp--
        s.hit=true
        if(!gun.hp)gun.active=false
      }
    }
    g.impacts.push(s)
  }
  while(g.phase!=='results'&&now>=g.until)advance(g)
}
export function action(g,b,m,now){
  if(!b||m.round!==g.round||m.phase!==g.phase||now>=g.until)return
  if(b.out)return
  const {type,at}=m
  if(g.phase==='tally'){
    if(type==='continue'&&b.offer)accept(b)
    return
  }
  b.error=''
  if(g.phase==='choose'){
    if(b.locked)return
    if(type==='home'&&Number.isInteger(m.home)&&m.home>=0&&m.home<b.keeps.length)b.home=m.home
    if(type==='cycle'&&(m.dir===1||m.dir===-1)){
      b.home=(b.home+m.dir+b.keeps.length)%b.keeps.length
    }
    if(type==='confirm')lock(b,now)
    return
  }
  if(g.phase==='battle'){
    const {x,y}=m
    const cell=aimCell(x,y)
    if(cell===null||!['aim','fire'].includes(type))return
    b.aim={x,y}
    b.at=cell
    if(type!=='fire'||now<g.fireAt)return
    if(!launch(g,b,x,y,now))b.error='Reloading'
    return
  }
  if(!onMap(at))return
  if(g.phase==='arm'){
    b.at=at
    if(type!=='place'||!b.slots)return
    if(legalGun(b,at)){
      placeGun(b,at)
      b.invalid=[]
    }else{
      b.invalid=b.invalid.filter(t=>now-t<1500)
      b.invalid.push(now)
      b.error='Find 2 × 2 clear ground inside'
      if(b.invalid.length>=5){b.slots=0;b.error='Placement finished'}
    }
  }
  if((g.phase==='repair'||g.phase==='last')&&b.shape!==null&&m.index===b.index){
    b.at=at
    if(type==='rotate')b.turn=(b.turn+1)%4
    if(type!=='place')return
    const mask=piece(b.shape,b.turn)
    if(!fits(b,at,mask)){b.error='Blocked · rotate or move';return}
    b.walls.push(...mask.map(d=>at+d))
    capture(b)
    if(g.phase==='last')b.shape=null
    else draw(g,b)
  }
}
