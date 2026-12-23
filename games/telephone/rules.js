import {shuffle} from '../../kit/cards.js'
import {prompts} from './prompts.js'
import {colors,widths,maxPoints,maxStrokes,count,substitute,reactions} from './ink.js'

const titles={prompt:'Start a secret chain',draw:'Draw your clue',guess:'Guess the sketch',reveal:'The big reveal',vote:'Pick a favorite drawing'}
const index=(i,n)=>Number.isInteger(i)&&i>=0&&i<n
const chain=(g,i)=>g.chains[(i+g.seats.length-g.step)%g.seats.length]

function phase(g,name,now,seconds,sound='turn'){
  g.phase=name
  g.since=now
  g.until=now+seconds*1000
  g.cue={id:g.cue.id+1,sound}
}
function round(g,now){
  const draw=g.step%2
  phase(g,draw?'draw':g.step?'guess':'prompt',now,draw?g.seconds:40)
  for(const p of g.seats)Object.assign(p,{done:false,text:'',lines:[],backup:null,version:0})
}
function start({players,options,now,random}){
  const deck=shuffle(prompts,random)
  const seats=players.map(({id,name})=>({id,name,choices:deck.splice(0,3)}))
  const g={seats,chains:seats.map(()=>[]),step:0,length:players.length-(players.length%2===0?1:0),
    seconds:[60,90,150].includes(options?.seconds)?options.seconds:90,cue:{id:0},frame:now}
  round(g,now)
  return g
}
function replay(g,page,now){
  g.page=page
  g.book=Math.floor(page/g.length)
  g.row=page%g.length
  g.entry=g.chains[g.book][g.row]
  g.bursts=[]
  phase(g,'reveal',now,g.entry.lines?8:5,g.row?'card':'reveal')
}
function next(g,now){
  if(g.page+1<g.length*g.seats.length)return replay(g,g.page+1,now)
  g.gallery=g.chains.flat().filter(e=>e.lines&&!e.standin)
  if(!g.gallery.length)return awards(g,now)
  phase(g,'vote',now,45,'good')
  for(const p of g.seats){
    p.ballot=g.gallery.filter(e=>e.id!==p.id)
    p.cursor=0
    p.done=!p.ballot.length
  }
}
function awards(g,now){
  const ranked=[...g.gallery].sort((a,b)=>b.votes-a.votes||b.cheers-a.cheers)
  const winner=ranked[0]
  const other=ranked.filter(e=>e.id!==winner.id).sort((a,b)=>b.cheers-a.cheers)[0]
  g.awards=[]
  for(const e of [winner,other]){
    if(!e)continue
    const {id,lines,votes,cheers}=e
    const title=e===winner?(votes?'Crowd favorite':'Gallery pick'):(cheers?'Biggest buzz':'Encore')
    g.awards.push({id,lines,votes,cheers,title})
  }
  phase(g,'results',now,0,'win')
}
function complete(g,now){
  if(!g.seats.every(p=>p.done))return
  if(g.phase==='vote')return awards(g,now)
  g.seats.forEach(({id,lines,text,choices},i)=>{
    const book=chain(g,i)
    if(g.phase==='draw'){
      const standin=!lines.some(l=>l.color!==colors.length-1)
      book.push({id,lines:standin?substitute():lines,standin,cheers:0,votes:0})
    }else book.push({id,text:text.trim()||(g.step?'A smile from outer space':choices[0])})
  })
  if(++g.step===g.length)replay(g,0,now)
  else round(g,now)
}
function edit(p,{type,color,size,path}){
  if(type==='stroke'){
    if(!index(color,colors.length)||!index(size,widths.length)||typeof path!=='string'||
      !path.length||path.length%3||path.length>maxPoints*3||/[^A-Za-z0-9_-]/.test(path)||
      p.lines.length>=maxStrokes||count(p.lines)+path.length/3>maxPoints)return false
    p.lines.push({color,size,path})
  }else if(type==='clear'&&p.lines.length){
    p.backup=p.lines
    p.lines=[]
  }else if(type==='undo'){
    if(p.lines.length)p.lines.pop()
    else if(p.backup){
      p.lines=p.backup
      p.backup=null
    }else return false
  }else return false
  p.version++
  return true
}
function input(g,id,m,now){
  const p=g.seats.find(q=>q.id===id)
  if(!p||!m||m.turn!==g.cue.id||now>=g.until||g.phase==='results')return false
  if(g.phase==='reveal'){
    if(m.type==='react'){
      if(!index(m.kind,reactions.length)||now<(p.again??0))return false
      p.again=now+550
      g.bursts=g.bursts.filter(b=>b.id!==id)
      g.bursts.push({id,kind:m.kind,at:now})
      if(g.entry.lines){
        g.entry.fans??=new Set()
        g.entry.fans.add(id)
        g.entry.cheers=g.entry.fans.size
      }
    }else if(id===g.seats[g.book].id){
      if(m.type==='next')next(g,now)
      else if(m.type==='back'&&g.page)replay(g,g.page-1,now)
      else return false
    }else return false
    return true
  }
  if(p.done){
    if(m.type!=='edit'||g.phase==='vote')return false
    p.done=false
    return true
  }
  if(g.phase==='vote'){
    if(m.type==='browse'&&index(m.cursor,p.ballot.length)&&m.cursor!==p.cursor){
      p.cursor=m.cursor
      return true
    }
    if(m.type!=='vote'||m.cursor!==p.cursor)return false
    p.ballot[p.cursor].votes++
  }else if(m.type!=='done'){
    if(g.phase==='draw')return edit(p,m)
    if(m.type!=='write'||typeof m.text!=='string'||m.text.length>64||
      /[<>\p{Cc}\p{Cf}\p{Cs}]/u.test(m.text)||m.text===p.text)return false
    p.text=m.text
    return true
  }else if(g.phase==='draw'?!p.lines.length:!p.text.trim())return false
  p.done=true
  complete(g,now)
  return true
}
function tick(g,now,auto){
  if(g.phase==='results')return false
  let changed=false
  if(g.phase==='reveal'){
    if(now>=g.until){
      next(g,now)
      return true
    }
    g.bursts=g.bursts.filter(b=>now-b.at<1800)
  }else{
    for(const p of g.seats)if(!p.done&&(now>=g.until||auto(p.id))){
      p.done=true
      changed=true
    }
    if(changed)complete(g,now)
  }
  const interval=g.phase==='reveal'&&(g.bursts.length||g.entry.lines&&now-g.since<4000)?50:150
  if(!changed&&now-g.frame<interval)return false
  g.frame=now
  return true
}
function view(g,id){
  const {phase,cue,since,until,step,length}=g
  const i=g.seats.findIndex(p=>p.id===id),p=g.seats[i]
  const v={phase,cue,since,until,step,length,status:titles[phase]}
  if(phase==='results'){
    const first=g.awards[0]
    v.awards=g.awards
    v.status=first?first.title+' · '+g.seats.find(q=>q.id===first.id).name:'All chains complete!'
  }else if(phase==='reveal'){
    const {id:author,lines,text,standin}=g.entry
    const book=g.chains[g.book]
    Object.assign(v,{author,lines:lines||book[g.row-1]?.lines,text,standin,owner:book[0].id,
      clue:lines?book[g.row-1].text:undefined,original:book[0].text,book:g.book,row:g.row,bursts:g.bursts})
  }else{
    v.done=g.seats.filter(q=>q.done).map(q=>q.id)
    if(!p)return v
    if(phase==='vote'){
      if(!p.done)Object.assign(v,{cursor:p.cursor,total:p.ballot.length,lines:p.ballot[p.cursor].lines})
    }else if(phase==='draw'){
      Object.assign(v,{clue:chain(g,i).at(-1).text,lines:p.lines,backup:!!p.backup,version:p.version})
    }else{
      v.text=p.text
      if(step)v.lines=chain(g,i).at(-1).lines
      else v.choices=p.choices
    }
  }
  return v
}
export const rules={start,input,tick,view}
