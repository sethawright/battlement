import {deck} from '../../kit/cards.js'
import {evaluate} from './hand.js'

const live=p=>!p.fold
const able=p=>live(p)&&p.stack>0
const sum=ps=>ps.reduce((n,p)=>n+p.total,0)
const street=['Preflop','','','Flop','Turn','River']
function around(g,i){
  return g.seats.slice(i+1).concat(g.seats.slice(0,i+1))
}
function cue(g,sound){
  g.cue={id:g.cue.id+1,sound}
}
function pay(p,n,now){
  n=Math.min(n,p.stack)
  p.stack-=n
  p.bet+=n
  p.total+=n
  p.at=now
}

function start({players,options,random,now,previous}){
  const seats=players.map(({id,name,bot},i)=>({id,name,bot,i,stack:1000}))
  const g={seats,random,pace:options?.speed==='quick'?2:5,hand:0,cue:{id:0},serial:previous?.serial||0,
    button:Math.floor(random()*seats.length)}
  deal(g,now)
  return g
}
function deal(g,now){
  const ps=g.seats,heads=ps.filter(p=>p.stack).length===2
  // Advance the big blind to the next survivor. Empty seats may carry a dead button.
  if(g.hand){
    const old=g.bb
    g.bb=around(g,old).find(p=>p.stack).i
    if(heads)g.button=around(g,g.bb).find(p=>p.stack).i
    else g.button=g.sb
    g.sb=heads?g.button:old
  }else{
    g.sb=heads?g.button:(g.button+1)%ps.length
    g.bb=(g.sb+1)%ps.length
  }
  g.big=Math.min(8000,20*2**Math.floor(g.hand/g.pace))
  g.hand++
  Object.assign(g,{pack:deck(g.random),board:[],pots:[],last:null,high:g.big,step:g.big,
    news:'Blinds posted',flip:now,refund:'',award:null})
  for(const p of ps)Object.assign(p,{hole:p.stack?[g.pack.pop(),g.pack.pop()]:[],initial:p.stack,
    bet:0,total:0,fold:!p.stack,seen:null,shown:false,action:'',won:0,rank:null,at:now})
  pay(ps[g.sb],g.big/2,now)
  pay(ps[g.bb],g.big,now)
  cue(g,'shuffle')
  next(g,g.bb,now)
}

function limits(g,p){
  const call=Math.min(p.stack,Math.max(0,g.high-p.bet))
  // Multiple incomplete raises can together reopen action.
  const open=p.seen===null||g.high-p.seen>=g.step
  const max=open&&g.seats.some(q=>q!==p&&able(q))&&p.stack+p.bet>g.high?p.stack+p.bet:0
  return {call,max,min:Math.min(max,g.high+g.step)}
}
function pause(g,phase,now,ms){
  Object.assign(g,{phase,turn:null,until:now+ms})
}
function next(g,i,now){
  const active=g.seats.filter(able)
  if(active.length===1)g.high=Math.max(...g.seats.filter(live).map(p=>p.bet))
  const p=around(g,i).find(p=>able(p)&&(p.bet<g.high||active.length>1&&p.seen===null))
  if(p&&g.seats.filter(live).length>1){
    Object.assign(g,{phase:'bet',turn:p.i,until:now+30000,think:now+950+g.random()*850})
    g.serial++
    return
  }
  pause(g,'collect',now,720)
}
function act(g,p,type,to,now){
  const {call,min,max}=limits(g,p)
  if(type==='fold'){
    p.fold=true
    p.action='folds'
  }else if(type==='call'){
    pay(p,call,now)
    p.action=call?'calls '+call:'checks'
  }else if(type==='raise'&&max&&Number.isSafeInteger(to)&&to>=min&&to<=max){
    pay(p,to-p.bet,now)
    p.action=(g.high?'raises to ':'bets ')+to
    g.step=Math.max(g.step,to-g.high)
    g.high=to
    g.last=p.i
  }else return false
  p.seen=g.high
  if(!p.stack)p.action='all-in · '+p.bet
  g.news=p.name+' '+p.action
  cue(g,type==='fold'?'slide':type==='call'&&!call?'tap':'chip')
  next(g,p.i,now)
  return true
}
function input(g,id,m,now){
  const p=g.seats[g.turn]
  if(g.phase!=='bet'||!p||p.id!==id||p.bot||now>=g.until||m?.serial!==g.serial)return false
  return act(g,p,m.type,m.to,now)
}

// Folded chips count at each level, but only live stacks split eligibility.
export function pots(ps){
  const levels=[...new Set(ps.filter(live).map(p=>p.total))].sort((a,b)=>a-b)
  let low=0
  return levels.map((cap,i)=>{
    const eligible=ps.filter(p=>live(p)&&p.total>=cap)
    const amount=ps.reduce((n,p)=>n+Math.max(0,(i===levels.length-1?p.total:Math.min(cap,p.total))-low),0)
    low=cap
    return {eligible,amount}
  }).filter(p=>p.amount)
}
function collect(g,now){
  const [a,b]=[...g.seats].sort((a,b)=>b.bet-a.bet)
  const back=a.bet-b.bet
  if(back){
    a.stack+=back
    a.total-=back
    g.refund=back+' returned to '+a.name
  }
  for(const p of g.seats)p.bet=0
  g.pots=pots(g.seats)
  const remaining=g.seats.filter(live)
  if(remaining.length===1){
    // A dead small blind can leave a walk with no matched chips.
    if(!g.pots.length)g.pots.push({amount:0,eligible:remaining})
    return settle(g,now)
  }
  if(g.seats.filter(able).length<2||g.board.length===5&&remaining.some(p=>!p.stack)){
    remaining.forEach(p=>p.shown=true)
    g.news='All-in · Cards up'
    pause(g,'runout',now,950)
    cue(g,'reveal')
  }else if(g.board.length===5)show(g,now)
  else reveal(g,now)
}
function reveal(g,now){
  g.pack.pop()
  g.board.push(...g.pack.splice(0,g.board.length?1:3))
  g.flip=now
  g.high=0
  g.step=g.big
  g.last=null
  for(const p of g.seats){
    p.seen=null
    if(able(p))p.action=''
  }
  cue(g,'card')
  if(g.phase==='runout')pause(g,'runout',now,1400)
  else next(g,g.button,now)
}
function show(g,now){
  const order=around(g,g.last===null?g.button:g.last-1).filter(live)
  for(const p of order)p.rank=evaluate(g.board.concat(p.hole))
  g.order=order
  if(order.every(p=>p.shown))return settle(g,now)
  expose(g,now)
}
function expose(g,now){
  const p=g.order.shift()
  p.shown=g.pots.some(({eligible})=>eligible.includes(p)&&
    !eligible.some(q=>q.shown&&q.rank.score>p.rank.score))
  p.action=p.shown?p.rank.name:'Muck'
  g.news=p.name+' · '+p.action
  cue(g,p.shown?'card':'slide')
  pause(g,'showdown',now,1050)
}
function settle(g,now){
  const order=around(g,g.button)
  for(const pot of g.pots){
    const score=p=>p.rank?.score||0
    const best=Math.max(...pot.eligible.map(score))
    pot.winners=order.filter(p=>pot.eligible.includes(p)&&score(p)===best)
    const n=pot.winners.length
    pot.winners.forEach((p,i)=>{
      const share=Math.floor(pot.amount/n)+(i<pot.amount%n?1:0)
      p.stack+=share
      p.won+=share
    })
  }
  for(const p of order){
    p.total=0
    if(!p.stack&&p.initial)p.place=1+order.filter(q=>q.stack||q.initial>p.initial).length
  }
  g.award=g.pots.length-1
  pause(g,'award',now,g.board.length===5?3200:2000)
  cue(g,'good')
}

function bot(g,p,now){
  const {call,min,max}=limits(g,p)
  const others=g.seats.filter(live).length-1
  const known=p.hole.concat(g.board)
  let wins=0
  // Sample unseen cards independently of the deal, including unknown folded cards.
  for(let i=0;i<32;i++){
    const pool=deck(g.random).filter(c=>!known.includes(c))
    const board=g.board.concat(pool.splice(0,5-g.board.length))
    const score=evaluate(board.concat(p.hole)).score
    let ties=1
    for(let j=0;j<others;j++){
      const rival=evaluate(board.concat(pool.splice(0,2))).score
      if(rival>score){ties=Infinity;break}
      if(rival===score)ties++
    }
    wins+=1/ties
  }
  const flair=[.02,.12,.065,.09][p.i%4],equity=wins/32
  const pot=call+g.seats.reduce((n,q)=>n+Math.min(q.total,p.total+call),0)
  const bluff=g.random()<flair/others&&call<=g.big
  if(max&&(bluff||equity>.47+.18/others-flair&&g.random()<.67+flair)){
    const target=Math.round(g.high+pot*(.42+flair*3+g.random()*.3))
    return act(g,p,'raise',Math.min(max,Math.max(min,target)),now)
  }
  const fold=call&&equity+flair<call/pot+(call>g.big ? .08 : 0)
  return act(g,p,fold?'fold':'call',0,now)
}
function tick(g,now,auto){
  if(g.phase==='results')return false
  const p=g.seats[g.turn]
  if(p&&now>=g.until)return act(g,p,limits(g,p).call?'fold':'call',0,now)
  if(p&&now>=g.think&&auto(p.id))return bot(g,p,now)
  if(now<g.until){
    const moving=now-g.flip<800||g.seats.some(p=>now-p.at<400)
    if(now-g.frame<(moving?40:250))return false
    g.frame=now
    return true
  }
  if(g.phase==='collect')collect(g,now)
  else if(g.phase==='runout')g.board.length===5?show(g,now):reveal(g,now)
  else if(g.phase==='showdown')g.order.length?expose(g,now):settle(g,now)
  else if(g.award>0){g.award--;g.until=now+2800}
  else if(g.seats.filter(p=>p.stack).length===1){
    g.phase='results'
    cue(g,'win')
  }else deal(g,now)
  return true
}
function view(g,id,now){
  const {phase,hand,big,button,cue,serial,news,flip,until,refund,award}=g
  const actor=g.seats[g.turn],me=g.seats.find(p=>p.id===id)
  const winners=g.pots[award]?.winners||[]
  let status=actor?actor.name+' to act':news
  if(winners.length){
    const title=winners.length>1?'Split pot':winners[0].name+' wins'
    const amount=g.pots[award].amount
    status=amount?title+' · '+amount:winners[0].name+' gets a walk'
  }
  if(phase==='results')status=g.seats.find(p=>p.stack).name+' wins!'
  return {phase,hand,big,button,cue,serial,news,flip,until,refund,award,status,street:street[g.board.length],
    board:[...g.board],turn:actor?.id??null,amount:sum(g.seats)||g.pots.reduce((n,p)=>n+p.amount,0),
    pots:g.pots.map(p=>p.amount),winners:winners.map(p=>p.id),best:winners[0]?.rank?.best||[],
    handName:winners[0]?.rank?.name||'',hole:me?[...me.hole]:undefined,
    controls:actor&&actor===me?limits(g,me):undefined,
    seats:g.seats.map(({id,name,stack,bet,fold,shown,rank,action,place,at,won,hole})=>
      ({id,name,stack,bet,fold,action,place,at,won,cards:shown?[...hole]:undefined,
        best:shown&&rank?rank.best:undefined,handName:shown&&rank?rank.name:undefined}))}
}
export const rules={start,input,tick,view}
