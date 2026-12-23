import {deck,sortHand,high,suit} from '../../kit/cards.js'
import {deal,followSuit,trickWinner,seatOrder} from '../../kit/tricks.js'

const player=(g,id)=>g.seats.find(p=>p.id===id)
const next=(g,id)=>seatOrder(g.ids,id)[1]
const total=g=>g.seats.reduce((sum,p)=>sum+(p.bid??0),0)
function change(g,now,delay,sound){
  g.at=now
  g.until=now+delay
  g.cue={id:++g.step,sound}
  return true
}
function start({players,options={},previous,now,random}){
  const seats=players.map(({id,name,bot})=>({id,name,bot,score:0}))
  const ids=seats.map(p=>p.id),limit=Math.floor(52/seats.length)
  const peak=options.length==='full'?limit:options.length==='short'?3:14-seats.length
  const track=Array.from({length:2*peak-1},(_,i)=>peak-Math.abs(peak-1-i))
  const g={seats,ids,track,random,hook:options.hook!==false,miss:options.miss===1,round:0,
    dealer:ids.includes(previous?.dealer)?previous.dealer:ids.at(-1),step:previous?.step??0}
  begin(g,now)
  return g
}
function begin(g,now){
  g.dealer=next(g,g.dealer)
  g.turn=next(g,g.dealer)
  g.size=g.track[g.round++]
  const cards=deck(g.random),hands=deal(cards,g.ids.length,g.size)
  seatOrder(g.ids,g.turn).forEach((id,i)=>{
    Object.assign(player(g,id),{hand:sortHand(hands[i]),bid:null,taken:0,add:0})
  })
  g.up=cards[g.size*g.ids.length]??null
  g.trump=g.up===null?null:suit(g.up)
  g.trick=[]
  g.number=1
  g.phase='bid'
  return change(g,now,1550,'shuffle')
}
function forbidden(g){
  const gap=g.size-total(g)
  return g.hook&&g.phase==='bid'&&g.turn===g.dealer&&gap>=0?gap:null
}
function bid(g,p,n,now){
  p.bid=n
  if(p.id===g.dealer)g.phase='play'
  g.turn=next(g,p.id)
  return change(g,now,950+g.random()*420,'chip')
}
function play(g,p,card,now){
  p.hand.splice(p.hand.indexOf(card),1)
  g.trick.push({id:p.id,card,at:now})
  if(g.trick.length===g.ids.length){
    g.phase='collect'
    g.turn=null
    g.winner=trickWinner(g.trick,g.trump).id
    player(g,g.winner).taken++
    return change(g,now,1730,['card','point'])
  }
  g.turn=next(g,p.id)
  return change(g,now,740+g.random()*390,'card')
}
function input(g,id,m,now){
  const p=player(g,id)
  if(!p||p.bot||id!==g.turn||m?.step!==g.step)return false
  if(g.phase==='bid'&&m.type==='bid'&&Number.isInteger(m.bid)&&m.bid>=0&&m.bid<=g.size&&m.bid!==forbidden(g))
    return bid(g,p,m.bid,now)
  if(g.phase==='play'&&m.type==='play'&&followSuit(p.hand,g.trick).includes(m.card))
    return play(g,p,m.card,now)
  return false
}
function collect(g,now){
  g.trick=[]
  if(g.number<g.size){
    g.number++
    g.phase='play'
    g.turn=g.winner
    return change(g,now,780,'slide')
  }
  for(const p of g.seats){
    p.add=p.taken===p.bid?10+p.bid:g.miss?p.taken:0
    p.score+=p.add
  }
  if(g.round===g.track.length){
    const best=Math.max(...g.seats.map(p=>p.score))
    g.winners=g.seats.filter(p=>p.score===best).map(p=>p.id)
    g.phase='results'
    return change(g,now,0,'win')
  }
  g.phase='score'
  return change(g,now,5200,'reveal')
}

// Estimate tricks by sampling unseen deals. Each simulated player tries to
// cash high leads, win cheaply when following and shed low cards otherwise.
const strength=(c,trump)=>high(c)+(suit(c)===trump?14:0)
function botBid({size,ids,up,trump,dealer,random},p,blocked){
  const unseen=Array.from({length:52},(_,i)=>i).filter(c=>c!==up&&!p.hand.includes(c))
  const order=seatOrder(ids,dealer),first=order[1]
  let count=0
  for(let i=0;i<40;i++){
    const hands=new Map([[p.id,p.hand.slice()]])
    const pool=unseen.slice()
    for(const id of ids)if(id!==p.id)
      hands.set(id,Array.from({length:size},()=>pool.splice(Math.floor(random()*pool.length),1)[0]))
    let lead=first
    for(let j=0;j<size;j++){
      const trick=[]
      for(const id of seatOrder(ids,lead)){
        const hand=hands.get(id)
        const card=choose(hand,trick,trump,true,ids.length)
        hand.splice(hand.indexOf(card),1)
        trick.push({id,card})
      }
      lead=trickWinner(trick,trump).id
      if(lead===p.id)count++
    }
  }
  const estimate=count/40
  return Array.from({length:size+1},(_,n)=>n).filter(n=>n!==blocked)
    .sort((a,b)=>Math.abs(a-estimate)-Math.abs(b-estimate))[0]
}
function choose(hand,trick,trump,need,n){
  const cards=followSuit(hand,trick).sort((a,b)=>strength(a,trump)-strength(b,trump))
  if(!trick.length){
    if(!need)return cards[0]
    return cards.findLast(c=>suit(c)!==trump&&high(c)>=12)??cards.at(-1)
  }
  const wins=card=>trickWinner([...trick,{card}],trump).card===card
  if(!need)return cards.findLast(c=>!wins(c))??cards[0]
  if(trick.length===n-1)return cards.find(wins)??cards[0]
  return cards.find(c=>wins(c)&&suit(c)===trump&&suit(trick[0].card)!==trump)??cards.findLast(wins)??cards[0]
}
function tick(g,now,auto){
  if(g.phase==='results')return false
  if(g.phase==='collect')return now>=g.until?collect(g,now):true
  if(g.phase==='score')return now>=g.until?begin(g,now):now-g.at<800
  if(now<g.until)return now-g.at<350
  if(!auto(g.turn))return false
  const p=player(g,g.turn)
  if(g.phase==='bid')return bid(g,p,botBid(g,p,forbidden(g)),now)
  return play(g,p,choose(p.hand,g.trick,g.trump,p.taken<p.bid,g.ids.length),now)
}
function view(g,id){
  const {phase,turn,round,size,number,up,trump,track,step,dealer,at,cue,hook,miss}=g
  const v={phase,turn,round,size,number,up,trump,track,step,dealer,at,cue,hook,miss,
    total:total(g),blocked:forbidden(g),trick:g.trick.slice(),
    seats:g.seats.map(({id,name,score,bid,taken,add})=>({id,name,score,bid,taken,add}))}
  if(phase==='results'){
    v.winners=g.winners
    v.status=g.winners.length===1?player(g,g.winners[0]).name+' wins!':'Shared victory!'
  }else if(phase==='score')v.status='Round '+round+' scores'
  else{
    if(phase==='collect'){
      v.winner=g.winner
      v.status=player(g,g.winner).name+' takes trick '+number
    }else v.status=player(g,turn).name+(phase==='bid'?' to bid':g.trick.length?' to play':' leads')
    const p=player(g,id)
    if(p){
      v.hand=p.hand.slice()
      if(id===turn&&phase==='play')v.legal=followSuit(p.hand,g.trick)
    }
  }
  return v
}
export const rules={start,input,tick,view}
