import {deck,high,suit,sortHand,suitNames} from '../../kit/cards.js'
import {deal,followSuit,trickWinner,seatOrder} from '../../kit/tricks.js'

const queen=11,two=40,heart=c=>suit(c)===1
export const points=c=>c===queen?13:heart(c)?1:0
const offsets=[1,3,2,0]
const names=['left','right','across','hold']
const player=(g,id)=>g.seats.find(p=>p.id===id)
const ids=g=>g.seats.map(p=>p.id)
const signal=(g,sound)=>g.cue={id:g.cue.id+1,sound}
const targetSeat=(g,p)=>seatOrder(ids(g),p.id)[offsets[(g.round-1)%4]]

function start({players,options,now,random,previous}){
  const seats=players.map(({id,name,bot})=>({id,name,bot}))
  for(const name of ['Clover','Briar','Fern','Aster','Ash','Reed']){
    if(seats.length===4)break
    if(seats.some(p=>p.name.toLowerCase()===name.toLowerCase()))continue
    seats.push({id:[0,1,2,3].find(id=>!seats.some(p=>p.id===id)),name,bot:true})
  }
  for(const p of seats)p.score=0
  const g={seats,target:options?.target===100?100:50,round:0,random,cue:{id:0},
    step:previous?previous.step+1:0,dealer:previous?.dealer??seats[3].id}
  begin(g,now)
  return g
}
function begin(g,now){
  g.round++
  g.dealer=seatOrder(ids(g),g.dealer)[1]
  const hands=deal(deck(g.random),4)
  seatOrder(ids(g),g.dealer).forEach((id,i)=>{
    Object.assign(player(g,id),{hand:sortHand(hands[(i+3)%4]),taken:0,pass:null,received:[]})
  })
  Object.assign(g,{broken:false,trick:[],number:1,phase:'pass',turn:null,at:now,until:now+1350})
  signal(g,'shuffle')
  if(g.round%4===0)open(g,now)
}
function open(g,now){
  if(g.phase==='pass'&&g.round%4){
    for(const p of g.seats)player(g,targetSeat(g,p)).received=p.pass
    for(const p of g.seats){
      p.hand=sortHand(p.hand.filter(c=>!p.pass.includes(c)).concat(p.received))
      p.pass=null
    }
  }
  g.step++
  Object.assign(g,{phase:'play',turn:g.seats.find(p=>p.hand.includes(two)).id,at:now,until:now+1250})
  signal(g,'card')
}
export function legal(g,hand){
  if(!g.trick.length&&g.number===1)return [two]
  const cards=followSuit(hand,g.trick)
  const allowed=cards.filter(c=>(g.number!==1||!points(c))&&(g.trick.length||g.broken||!heart(c)))
  return allowed.length?allowed:cards
}
function reason(g,hand){
  if(!g.trick.length)return g.number===1?'Lead the 2 of clubs':'Hearts aren’t broken yet'
  const s=suit(g.trick[0].card)
  return hand.some(c=>suit(c)===s)?'Follow '+suitNames[s]:'No points on the first trick'
}
function pass(g,p,cards,now){
  p.pass=cards.slice()
  if(g.seats.every(q=>q.pass))open(g,now)
  else signal(g,'tap')
  return true
}
function play(g,p,card,now){
  p.hand.splice(p.hand.indexOf(card),1)
  p.received=[]
  g.trick.push({id:p.id,card,at:now})
  g.step++
  g.at=now
  signal(g,heart(card)&&!g.broken?['card','chip']:'card')
  if(heart(card))g.broken=true
  if(g.trick.length===4){
    g.phase='collect'
    g.turn=null
    g.winner=trickWinner(g.trick).id
    g.gain=g.trick.reduce((n,t)=>n+points(t.card),0)
    g.until=now+1460
  }else{
    g.turn=seatOrder(ids(g),p.id)[1]
    g.until=now+620+g.random()*320
  }
  return true
}
function input(g,id,m,now){
  const p=player(g,id)
  if(!p||p.bot||m?.step!==g.step)return false
  if(g.phase==='pass'&&m.type==='pass'&&!p.pass){
    const a=m.cards
    if(Array.isArray(a)&&a.length===3&&new Set(a).size===3&&
      [0,1,2].every(i=>p.hand.includes(a[i])))return pass(g,p,a,now)
  }
  if(g.phase==='play'&&id===g.turn&&m.type==='play'&&p.hand.includes(m.card)&&
    legal(g,p.hand).includes(m.card))return play(g,p,m.card,now)
  return false
}
export function scoreDeal(g,now){
  const moon=g.seats.find(p=>p.taken===26)
  for(const p of g.seats){
    p.add=moon?(p===moon?0:26):p.taken
    p.score+=p.add
  }
  g.moon=moon?.id??null
  g.phase='score'
  g.at=now
  g.until=now+4700
  signal(g,moon?'cheer':'reveal')
}
function settle(g,now){
  if(!g.seats.some(p=>p.score>=g.target))return begin(g,now)
  const low=Math.min(...g.seats.map(p=>p.score))
  g.winners=g.seats.filter(p=>p.score===low).map(p=>p.id)
  g.phase='results'
  signal(g,'win')
}

// Keep small spades as cover. Strip short side suits and shed high liabilities.
function risk(hand,c){
  const length=hand.filter(x=>suit(x)===suit(c)).length
  if(suit(c)===0)return high(c)<11?-1:high(c)+18-length*2
  return high(c)+(heart(c)?3:length<=2?5:0)
}
function botCard(g,p){
  const cards=legal(g,p.hand)
  const worst=()=>cards.slice().sort((a,b)=>risk(p.hand,b)-risk(p.hand,a))[0]
  if(!g.trick.length){
    const safe=cards.filter(c=>suit(c)===0&&high(c)<11&&!p.hand.includes(queen))
    return safe.at(-1)??cards.sort((a,b)=>high(a)-high(b))[0]
  }
  const top=trickWinner(g.trick)
  if(suit(cards[0])!==suit(top.card))return cards.includes(queen)?queen:worst()
  const under=cards.filter(c=>high(c)<high(top.card))
  if(under.includes(queen))return queen
  if(g.number===1||g.trick.length===3&&!g.trick.some(t=>points(t.card))){
    const safe=cards.filter(c=>c!==queen)
    if(safe.length)return safe.at(-1)
  }
  return under.at(-1)??cards[0]
}
function tick(g,now,auto){
  if(g.phase==='results')return false
  if(now<g.until)return g.phase==='collect'||g.phase==='score'&&now-g.at<1200||
    g.phase==='play'&&g.trick.length>0&&now-g.at<300
  if(g.phase==='score')settle(g,now)
  else if(g.phase==='collect'){
    player(g,g.winner).taken+=g.gain
    g.trick=[]
    if(g.number===13)scoreDeal(g,now)
    else{
      g.phase='play'
      g.number++
      g.turn=g.winner
      g.at=now
      g.until=now+660
      signal(g,'slide')
    }
  }else if(g.phase==='pass'){
    const p=g.seats.find(p=>!p.pass&&(p.bot||auto(p.id)))
    if(!p)return false
    g.until=now+350
    pass(g,p,p.hand.slice().sort((a,b)=>risk(p.hand,b)-risk(p.hand,a)).slice(0,3),now)
  }else if(player(g,g.turn).bot||auto(g.turn)){
    const p=player(g,g.turn)
    play(g,p,botCard(g,p),now)
  }else return false
  return true
}
function view(g,id){
  const {phase,round,number,broken,turn,at,target,dealer,cue,step}=g
  const p=player(g,id),direction=names[(round-1)%4]
  const scoring=phase==='score'||phase==='results'
  const v={phase,round,number,broken,turn,at,target,dealer,cue,step,direction,
    seats:g.seats.map(({id,name,bot,taken,score,add,pass})=>({id,name,bot,taken,score,
      ...(scoring?{add}:{}),ready:!!pass})),trick:g.trick.slice()}
  if(phase==='pass')v.status='Pass three '+direction
  if(phase==='play')v.status=player(g,turn).name+(g.trick.length?' to play':' leads')
  if(phase==='collect'){
    v.winner=g.winner
    v.gain=g.gain
    v.status=player(g,g.winner).name+' takes '+(g.gain?'+'+g.gain:'the trick')
  }
  if(scoring){
    v.moon=g.moon
    v.status=g.moon===null?'Deal '+round+' scores':player(g,g.moon).name+' shot the moon!'
    if(phase==='results'){
      v.winners=g.winners
      v.status=g.winners.length===1?player(g,g.winners[0]).name+' wins!':'Shared victory!'
    }
  }else if(p){
    v.hand=p.hand.slice()
    if(phase==='pass')v.recipient=player(g,targetSeat(g,p)).name
    if(p.received.length)v.received=p.received.slice()
    if(turn===id){
      v.legal=legal(g,p.hand)
      v.reason=reason(g,p.hand)
    }
  }
  return v
}
export const rules={start,input,tick,view}
