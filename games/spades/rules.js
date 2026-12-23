import {deck,sortHand,suit,high} from '../../kit/cards.js'
import {deal,followSuit,seatOrder,trickWinner} from '../../kit/tricks.js'

const player=(g,id)=>g.seats.find(p=>p.id===id)
const next=(g,id)=>seatOrder(g.seats.map(p=>p.id),id)[1]
const signal=(g,sound)=>g.cue={id:g.cue.id+1,sound}
const trump=c=>suit(c)===0
const liveNil=p=>p.bid===0&&!p.taken

function start({players,previous,options,random,now}){
  const seats=players.map(({id,name,bot})=>({id,name,bot}))
  for(const name of ['Ray','Luna','Sol','Nova','Orbit','Flare','Comet']){
    if(seats.length===4)break
    if(seats.some(p=>p.name.toLowerCase()===name.toLowerCase()))continue
    seats.push({name,id:[0,1,2,3].find(id=>!seats.some(p=>p.id===id)),bot:true})
  }
  seats.forEach((p,i)=>p.team=i%2)
  const teams=['Sun','Moon'].map(name=>({name,score:0,bags:0}))
  const g={seats,teams,random,target:[200,500].includes(options?.target)?options.target:300,
    dealer:previous?.dealer??seats[2].id,step:previous?.step??0,cue:{id:0},round:0}
  begin(g,now)
  return g
}
function begin(g,now){
  g.round++
  g.step++
  g.dealer=next(g,g.dealer)
  const hands=deal(deck(g.random),4)
  g.seats.forEach((p,i)=>Object.assign(p,{hand:sortHand(hands[i]),bid:null,taken:0}))
  for(const t of g.teams)Object.assign(t,{bid:0,taken:0})
  Object.assign(g,{phase:'bid',turn:next(g,g.dealer),trick:[],number:1,broken:false,at:now,until:now+1200})
  signal(g,'shuffle')
}
export function legal(g,hand){
  if(g.trick.length||g.broken)return followSuit(hand,g.trick)
  const sides=hand.filter(c=>!trump(c))
  return sides.length?sides:hand.slice()
}
function act(g,p,value,now){
  g.step++
  g.at=now
  g.turn=next(g,p.id)
  g.until=now+650+g.random()*300
  if(g.phase==='bid'){
    p.bid=value
    g.teams[p.team].bid+=value
    if(p.id===g.dealer)g.phase='play'
    g.until=now+1100
    signal(g,value?'chip':'turn')
  }else{
    p.hand.splice(p.hand.indexOf(value),1)
    g.trick.push({id:p.id,card:value,at:now})
    signal(g,trump(value)&&!g.broken?['card','chip']:'card')
    if(trump(value))g.broken=true
    if(g.trick.length===4){
      g.winner=trickWinner(g.trick,0).id
      Object.assign(g,{phase:'collect',turn:null,until:now+1460})
    }
  }
  return true
}
function input(g,id,m,now){
  const p=player(g,id)
  if(!p||p.bot||id!==g.turn||m?.step!==g.step||m.type!==g.phase)return false
  if(g.phase==='bid'&&Number.isInteger(m.bid)&&m.bid>=0&&m.bid<=13)return act(g,p,m.bid,now)
  if(g.phase==='play'&&legal(g,p.hand).includes(m.card))return act(g,p,m.card,now)
  return false
}

export function score(g,now){
  g.teams.forEach((t,i)=>{
    const nils=g.seats.filter(p=>p.team===i&&p.bid===0)
    const nil=nils.reduce((sum,p)=>sum+(p.taken?-100:100),0)
    const extra=Math.max(0,t.taken-t.bid)
    const penalty=100*Math.floor((t.bags+extra)/10)
    const contract=(t.taken>=t.bid?10:-10)*t.bid
    const add=contract+extra+nil-penalty
    t.bags=(t.bags+extra)%10
    t.score+=add
    t.detail={contract,extra,nil,penalty,add}
  })
  const [a,b]=g.teams.map(t=>t.score)
  g.limit=g.limit||g.teams.some(t=>t.score>=g.target||t.score<=-200)
  g.winning=g.limit&&a!==b?(a>b?0:1):null
  Object.assign(g,{phase:'score',at:now,until:now+5400})
  signal(g,'reveal')
}

export function estimate(hand){
  const spades=hand.filter(trump).length
  let value=0
  for(let s=0;s<4;s++){
    const ranks=hand.filter(c=>suit(c)===s).map(high)
    if(ranks.includes(13))value+=1
    if(ranks.includes(12))value+=s===0||ranks.length>1 ? .78 : .35
    if(ranks.includes(11)&&ranks.length>=3)value+=s===0 ? .65 : .35
    if(s&&ranks.length<2&&spades>=3)value+=.45*(2-ranks.length)
  }
  const exposed=hand.some(c=>trump(c)?high(c)>8:
    high(c)>=11&&hand.filter(x=>suit(c)===suit(x)&&high(x)<9).length<2)
  if(value<.65&&spades<=2&&!exposed)return 0
  return Math.max(1,Math.min(13,Math.round(value+Math.max(0,spades-3)*.8)))
}
// Only public seats and the acting player's cards enter the strategy.
export function choose({seats,teams,trick,legal:cards},id){
  const me=seats.find(p=>p.id===id),team=teams[me.team]
  const mate=seats.find(p=>p.team===me.team&&p!==me)
  const foe=seats.find(p=>p.team!==me.team&&liveNil(p))
  const cover=liveNil(mate),need=team.taken<team.bid
  const sorted=cards.slice().sort((a,b)=>high(a)-high(b))
  const low=sorted[0],big=sorted.at(-1)
  if(!trick.length){
    if(liveNil(me)||!cover&&(foe||!need))return low
    return big
  }
  const top=trickWinner(trick,0)
  const wins=sorted.filter(card=>trickWinner([top,{id,card}],0).id===id)
  const ducks=sorted.filter(c=>!wins.includes(c))
  if(liveNil(me))return ducks.at(-1)??low
  // Once a nil partner has ducked, play for the contract as usual.
  if(cover&&top.id===mate.id)return wins[0]??low
  if(cover&&!trick.some(t=>t.id===mate.id))return wins.at(-1)??low
  if(foe&&(top.id===foe.id||!trick.some(t=>t.id===foe.id)))return ducks[0]??low
  if(!need)return ducks.at(-1)??big
  if(top.id===mate.id)return ducks[0]??low
  if(!wins.length)return low
  return trick.length===3||trump(wins[0])?wins[0]:wins.at(-1)
}
function tick(g,now,auto){
  if(g.phase==='results')return false
  if(now<g.until)return g.phase==='collect'||g.phase==='score'&&now-g.at<1000||
    g.phase==='play'&&g.trick.length>0&&now-g.at<300
  if(g.phase==='score'){
    if(g.winning===null)begin(g,now)
    else{
      g.phase='results'
      signal(g,'win')
    }
  }else if(g.phase==='collect'){
    const p=player(g,g.winner)
    p.taken++
    g.teams[p.team].taken++
    g.trick=[]
    if(g.number===13)score(g,now)
    else{
      g.number++
      Object.assign(g,{phase:'play',turn:p.id,until:now+700,at:now})
      signal(g,'slide')
    }
  }else{
    const p=player(g,g.turn)
    if(!p.bot&&!auto(p.id))return false
    act(g,p,g.phase==='bid'?estimate(p.hand):choose(view(g,p.id),p.id),now)
  }
  return true
}
function view(g,id){
  const {phase,round,step,cue,at,turn,dealer,number,target,broken}=g
  const scoring=phase==='score'||phase==='results'
  const v={phase,round,step,cue,at,turn,dealer,number,target,broken,trick:g.trick.slice(),
    seats:g.seats.map(({id,name,team,bot,bid,taken})=>({id,name,team,bot,bid,taken})),
    teams:g.teams.map(({name,score,bags,bid,taken,detail})=>({name,score,bags,bid,taken,...(scoring?{detail}:{})}))}
  if(scoring){
    v.winning=g.winning
    v.status=phase==='results'?g.teams[g.winning].name+' wins!':g.limit&&g.winning===null?'Tie! Play another hand':'Hand '+round+' scores'
  }else{
    if(phase==='collect'){
      v.winner=g.winner
      v.status=player(g,g.winner).name+' takes trick '+number
    }else v.status=player(g,turn).name+(phase==='bid'?' to bid':g.trick.length?' to play':' leads')
    const p=player(g,id)
    if(p){
      v.hand=p.hand.slice()
      if(phase==='play'&&turn===id)v.legal=legal(g,p.hand)
    }
  }
  return v
}
export const rules={start,input,tick,view}
