import {randomInt} from 'node:crypto'

// Cards are suit * 13 + rank, with aces low. Only public state goes on g.
const privateDeals=new WeakMap()
const rank=c=>c%13
const suit=c=>Math.floor(c/13)
const value=c=>Math.min(10,rank(c)+1)
const sum=cards=>cards.reduce((n,c)=>n+value(c),0)
const total=points=>Object.values(points).reduce((n,x)=>n+x,0)
const run=cards=>{
  const ranks=cards.map(rank)
  return new Set(ranks).size===cards.length&&Math.max(...ranks)-Math.min(...ranks)===cards.length-1
}

export function scoreHand(hand,starter,crib=false){
  const cards=[...hand,starter]
  const points={fifteens:0,pairs:0,runs:0,flush:0,nobs:0}
  let longest=2
  for(let mask=1;mask<32;mask++){
    const set=cards.filter((_,i)=>mask&(1<<i))
    if(sum(set)===15)points.fifteens+=2
    if(set.length===2&&rank(set[0])===rank(set[1]))points.pairs+=2
    if(set.length>=3&&set.length>=longest&&run(set)){
      if(set.length>longest)points.runs=0
      longest=set.length
      points.runs+=longest
    }
  }
  if(hand.every(c=>suit(c)===suit(hand[0])))points.flush=suit(starter)===suit(hand[0])?5:crib?0:4
  if(hand.some(c=>rank(c)===10&&suit(c)===suit(starter)))points.nobs=1
  return points
}

export function pegScore(cards){
  const count=sum(cards)
  const points={}
  if(count===15||count===31)points[count]=2
  let same=1
  while(same<cards.length&&rank(cards.at(-1-same))===rank(cards.at(-1)))same++
  if(same>1)points.pairs=same*(same-1)
  for(let i=0;i<=cards.length-3;i++){
    if(run(cards.slice(i))){points.run=cards.length-i;break}
  }
  return points
}
const next=(g,i)=>(i+1)%g.seats.length
export function startCrib(players,first=randomInt(players.length),manual=false){
  const seats=players.map(({id,name,bot},i)=>({id,name,bot,team:players.length===4?i%2:i}))
  const g={seats,manual,dealer:first,deal:0,scores:Array(players.length===4?2:players.length).fill(0)}
  deal(g)
  return g
}
function deal(g){
  const deck=Array.from({length:52},(_,i)=>i)
  for(let i=51;i>0;i--){
    const j=randomInt(i+1)
    ;[deck[i],deck[j]]=[deck[j],deck[i]]
  }
  const hands=g.seats.map(()=>deck.splice(0,g.seats.length===2?6:5).sort((a,b)=>rank(a)-rank(b)))
  privateDeals.set(g,{hands,crib:g.seats.length===3?[deck.pop()]:[],starter:deck.pop()})
  Object.assign(g,{deal:g.deal+1,phase:'discard',turn:null,starter:null,count:0,pile:[],show:null,
    status:'Choose discards',note:g.seats[g.dealer].name+' deals',remaining:hands.map(h=>h.length)})
}
function legal(g,hand){
  return hand.filter(c=>g.count+value(c)<=31)
}
export function cribView(g,id){
  const seat=g.seats.findIndex(s=>s.id===id)
  if(seat<0)return g
  const hand=privateDeals.get(g).hands[seat]
  const hint=g.phase==='claim'&&g.turn===seat?privateDeals.get(g).hint:null
  return {...g,hand,hint,legal:g.phase==='peg'&&seat===g.turn?legal(g,hand):[]}
}
function award(g,i,points,action){
  const seat=g.seats[i],n=total(points)
  const detail=Object.entries(points).filter(([,v])=>v).map(([k,v])=>k+' +'+v).join(' · ')
  g.note=seat.name+' · '+action+(detail?' · '+detail:'')
  g.scores[seat.team]+=n
  if(g.scores[seat.team]>=121){
    g.phase='results'
    g.turn=null
    g.winner=seat.team
    g.status=(g.seats.length===4?'Team '+(seat.team+1):seat.name)+' wins!'
    return true
  }
  return false
}
function setTurn(g,i){
  g.turn=i
  g.status=g.seats[i].name+' to play'
}
function discard(g,i,cards){
  const d=privateDeals.get(g),hand=d.hands[i]
  if(!Array.isArray(cards)||hand.length<=4||cards.length!==hand.length-4||
    new Set(cards).size!==cards.length||!cards.every(c=>hand.includes(c)))return false
  d.crib.push(...cards)
  d.hands[i]=hand.filter(c=>!cards.includes(c))
  g.remaining[i]=4
  if(g.remaining.every(n=>n===4)){
    d.kept=d.hands.map(h=>h.slice())
    g.starter=d.starter
    g.phase='peg'
    setTurn(g,next(g,g.dealer))
    if(rank(g.starter)===10)award(g,g.dealer,{heels:2},'Jack cut')
    else g.note='Starter turned · Play up to 31'
  }
  return true
}
function play(g,i,card){
  const {hands}=privateDeals.get(g)
  if(i!==g.turn||!legal(g,hands[i]).includes(card))return false
  hands[i].splice(hands[i].indexOf(card),1)
  g.remaining[i]--
  if(!g.count)g.pile=[]
  g.pile.push(card)
  g.count+=value(card)
  const points=pegScore(g.pile)
  const end=!hands.some(h=>legal(g,h).length)
  if(end&&g.count!==31)points.last=1
  if(award(g,i,points,'Count '+g.count))return true
  // A player who cannot fit a card automatically says go. Keep the
  // completed sequence visible until the next lead.
  if(end)g.count=0
  if(g.remaining.every(n=>!n)){
    g.phase='count'
    g.status='Pegging complete'
    g.turn=null
    return true
  }
  let j=next(g,i)
  while(!legal(g,hands[j]).length)j=next(g,j)
  setTurn(g,j)
  return true
}
export function cribInput(g,id,m){
  const i=g.seats.findIndex(s=>s.id===id)
  if(i<0||m.deal!==g.deal)return false
  if(g.phase==='discard'&&m.type==='discard')return discard(g,i,m.cards)
  if(g.phase==='claim'&&m.type==='claim'&&g.turn===i&&m.index===g.show.index){
    if(!Number.isInteger(m.points)||m.points<0||m.points>29)return false
    const points=scoreHand(g.show.cards,g.starter,g.show.crib)
    if(m.points!==total(points)){
      privateDeals.get(g).hint=m.points<total(points)?'Too low. Count again.':'Too high. Count again.'
    }else finishCount(g,points)
    return true
  }
  if(g.phase==='peg'&&m.type==='play')return play(g,i,m.card)
  return false
}
function reveal(g){
  const d=privateDeals.get(g),index=(g.show?.index??-1)+1
  if(index>g.seats.length){
    g.dealer=next(g,g.dealer)
    deal(g)
    return
  }
  const crib=index===g.seats.length
  const i=crib?g.dealer:(g.dealer+1+index)%g.seats.length
  const cards=crib?d.crib.slice().sort((a,b)=>rank(a)-rank(b)):d.kept[i]
  g.show={index,cards,crib,seat:i}
  d.hint=null
  if(g.manual&&!g.seats[i].bot){
    g.phase='claim'
    g.turn=i
    g.status=g.seats[i].name+' counts '+(crib?'the crib':'their hand')
    g.note='Include the starter · Enter the total on your phone'
  }else finishCount(g,scoreHand(cards,g.starter,crib))
}
function finishCount(g,points){
  g.phase='count'
  g.turn=null
  const title=g.show.crib?'Crib':'Hand'
  g.status=title+' · '+total(points)+' points'
  award(g,g.show.seat,points,title)
}
function botDiscard(hand){
  // Compare keeps against a sample of possible starters, without looking
  // at the actual cut or another player's cards.
  const cuts=Array.from({length:13},(_,r)=>[r,r+13,r+26,r+39].find(c=>!hand.includes(c))).filter(c=>c!==undefined)
  let best=-1,choice
  for(let mask=1;mask<1<<hand.length;mask++){
    const keep=hand.filter((_,i)=>mask&(1<<i))
    if(keep.length!==4)continue
    const score=cuts.reduce((n,c)=>n+total(scoreHand(keep,c)),0)
    if(score>best){best=score;choice=hand.filter(c=>!keep.includes(c))}
  }
  return choice
}
export function advanceCrib(g){
  if(g.phase==='count'){reveal(g);return true}
  const {hands}=privateDeals.get(g)
  if(g.phase==='discard'){
    const i=g.seats.findIndex((s,i)=>s.bot&&hands[i].length>4)
    return i>=0&&discard(g,i,botDiscard(hands[i]))
  }
  if(g.phase==='peg'&&g.seats[g.turn].bot){
    const score=c=>total(pegScore([...(g.count?g.pile:[]),c]))
    const cards=legal(g,hands[g.turn])
    return play(g,g.turn,cards.sort((a,b)=>score(b)-score(a))[0])
  }
  return false
}
