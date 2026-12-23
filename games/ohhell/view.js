import {box,round,disc,ring,poly,line,text,seatColor,cream,gold,gradient,mix,clamp} from '../../kit/draw.js'
import {drawCard} from '../../kit/cards-view.js'
import {felt} from '../../kit/trick-view.js'
import {suitNames,suit} from '../../kit/cards.js'

const dark='#220f29',mint='#77f5c4',rose='#ff896d',brass='#dd8950'
function imp(c,x,y,s){
  c.save()
  c.translate(x,y)
  c.scale(s,s)
  for(const d of [-1,1]){
    c.save()
    c.scale(d,1)
    c.beginPath()
    c.moveTo(17,-43)
    c.quadraticCurveTo(52,-52,57,-88)
    c.quadraticCurveTo(85,-45,55,-12)
    c.fillStyle=gold
    c.fill()
    poly(c,[[41,-28],[91,-34],[61,6],[43,8]],'#fe6045')
    poly(c,[[47,-16],[75,-26],[58,-4]],'#90183c')
    c.restore()
  }
  disc(c,0,0,62,'#ac183d')
  disc(c,0,-5,59,'#ff5138')
  disc(c,0,-12,51,'#ff6945')
  for(const d of [-1,1]){
    c.save()
    c.scale(d,1)
    disc(c,25,-10,17,cream)
    disc(c,19,-9,9,dark)
    disc(c,22,-12,3,cream)
    poly(c,[[3,-12],[9,-24],[49,-34],[37,-20]],dark)
    disc(c,42,10,8,'#ff392e')
    c.restore()
  }
  c.beginPath()
  c.moveTo(-39,11)
  c.quadraticCurveTo(3,27,40,7)
  c.bezierCurveTo(26,56,-18,59,-39,11)
  c.fillStyle=dark
  c.fill()
  poly(c,[[-30,15],[-17,18],[-20,30]],cream)
  poly(c,[[17,16],[30,11],[23,28]],cream)
  poly(c,[[-19,37],[-7,31],[0,34],[9,29],[20,35],[4,42],[-8,42]],'#f74b6a')
  c.restore()
}
function burst(c,x,y,r){
  c.save()
  c.translate(x,y)
  for(let i=0;i<24;i++){
    c.rotate(Math.PI/12)
    poly(c,[[0,0],[r,-r*.07],[r,r*.07]],'#ffb35418')
    disc(c,r,0,i%2?2:4,brass)
  }
  c.restore()
}
export function cover(c){
  box(c,0,0,512,144,gradient(c,0,0,512,144,'#ae2546',dark,'#70203f'))
  burst(c,78,80,85)
  imp(c,78,84,.87)
  drawCard(c,0,432,86,95,{angle:-.23})
  drawCard(c,13,487,84,98,{angle:.21})
}
function backdrop(c){
  felt(c,{felt:'#982848',edge:'#270e2d',rail:'#e98a5344'})
  for(let i=0;i<87;i++){
    const x=i*617%1296,y=i*i*157%720,r=2+i%5
    poly(c,[[x-r,y],[x,y-r*1.8],[x+r,y],[x,y+r*1.8]],'#ffc27e4d')
  }
  for(let i=0;i<36;i++){
    const x=i*38,h=18+(i*67)%66
    c.beginPath()
    c.moveTo(x-38,720)
    c.quadraticCurveTo(x-18,719-h,x+10,720-h)
    c.quadraticCurveTo(x-3,720-h*.55,x+36,720)
    c.fillStyle=i%2?'#ff4a3638':'#ff9a3938'
    c.fill()
  }
}
function track(c,g){
  box(c,0,641,1296,65,'#190e25d9')
  text(c,'ROUND '+g.round+' / '+g.track.length,116,684,27,{color:gold,max:208})
  const gap=Math.min(68,1015/g.track.length)
  g.track.forEach((size,i)=>{
    const x=755+(i-(g.track.length-1)/2)*gap,active=i===g.round-1
    if(active)round(c,x-gap*.49,649,gap*.98,49,12,gold)
    text(c,size,x,683,27,{color:active?dark:i<g.round?'#c398aa':cream,max:gap-6})
  })
}
const row=(n,i)=>354+(i-(n-1)/2)*Math.min(110,540/n)
function board(c,g){
  round(c,17,19,493,602,28,'#210f28f5',brass,3)
  const bidding=g.phase==='bid'
  for(const [x,label] of [[146,'PLAYER'],[277,'PTS'],[355,'BID'],[447,'TAKEN']])
    text(c,label,x,65,26,{color:gold})
  line(c,[[35,83],[490,83]],brass)
  g.seats.forEach((p,i)=>{
    const y=row(g.seats.length,i),active=p.id===(g.phase==='collect'?g.winner:g.turn)
    const color=seatColor(p.id),diff=p.taken-p.bid
    if(active)round(c,26,y-36,475,72,18,'#702444',gold,3)
    else if(i)line(c,[[48,y-39],[475,y-39]],'#ffffff1a')
    disc(c,56,y,21,color)
    text(c,i+1,56,y+9,26,{color:dark})
    const label=p.id===g.dealer?'Dealer':active?bidding?'Bidding':g.phase==='collect'?'Takes it':'Playing':''
    text(c,p.name,87,y+(label?-3:10),28,{align:'left',color,max:154})
    if(label)text(c,label,87,y+26,26,{align:'left',color:gold})
    text(c,p.score,277,y+11,30,{max:63})
    text(c,p.bid??'–',355,y+11,34,{color:gold})
    const tint=diff>0?rose:diff<0?cream:mint
    text(c,bidding?'–':p.taken,447,y+(bidding?10:-2),31,{color:bidding?cream:tint})
    if(!bidding)text(c,diff>0?'Over':diff<0?'Short':'Exact',447,y+26,26,{color:tint,max:94})
  })
}
function sheet(c,g,now){
  const final=g.phase==='results'
  imp(c,132,115,1)
  imp(c,1164,115,1)
  text(c,g.status,648,78,55,{face:'serif',max:798})
  text(c,final?'FINAL STANDINGS':'Next hand   •   '+g.track[g.round]+(g.track[g.round]===1?' card':' cards'),648,123,28,{color:gold})
  round(c,145,157,1006,460,30,dark,brass,3)
  for(const [x,s] of [[365,'PLAYER'],[610,'BID'],[745,'TAKEN'],[905,'GAIN'],[1050,'TOTAL']])text(c,s,x,202,26,{color:gold})
  const seats=g.seats.slice().sort((a,b)=>b.score-a.score)
  seats.forEach((p,i)=>{
    const y=425+(i-(seats.length-1)/2)*Math.min(88,385/seats.length)
    const win=g.winners?.includes(p.id),u=final?1:clamp((now-g.at-i*55)/400,0,1)
    c.save()
    c.globalAlpha=u
    c.translate(-70*(1-u)**2,0)
    if(win)round(c,159,y-26,978,52,16,'#76233f')
    else line(c,[[180,y-27],[1116,y-27]],'#ffe6b832')
    if(win)text(c,'★',197,y+10,34,{color:gold})
    text(c,p.name,229,y+10,31,{color:seatColor(p.id),max:312,align:'left'})
    text(c,p.bid,610,y+10,30)
    text(c,p.taken,745,y+10,30)
    text(c,'+'+p.add,905,y+10,30,{color:p.taken===p.bid?mint:rose})
    text(c,p.score,1050,y+12,36,{color:gold})
    c.restore()
  })
}
function stage(c,g,now){
  const bidding=g.phase==='bid',won=g.phase==='collect',diff=g.total-g.size
  burst(c,626,128,108)
  if(g.up!==null)drawCard(c,g.up,626,128,129,{angle:-.1,glow:gold})
  else imp(c,626,132,1)
  text(c,g.up===null?'NO TRUMP':suitNames[g.trump].toUpperCase()+' TRUMP',893,75,34,{color:gold,max:327})
  text(c,g.total+' bid  /  '+g.size+(g.size===1?' trick':' tricks'),893,137,37,{max:330})
  text(c,bidding?'Bids open':diff===0?'Even table':Math.abs(diff)+(diff>0?' overbid':' underbid'),893,184,29,{color:diff>0?rose:mint})
  burst(c,1170,124,101)
  imp(c,1170,138,1.13)
  text(c,g.status,902,295,46,{face:'serif',max:715})
  if(!g.trick.length){
    for(let i=-1;i<=1;i++)drawCard(c,null,902+i*89,432+i*i*13,123,{angle:i*.27,back:'#541438'})
    imp(c,902,444,.64)
  }
  const n=g.seats.length,gap=Math.min(145,747/n),w=Math.min(126,gap-13)
  const index=id=>g.seats.findIndex(p=>p.id===id)
  const f=won?clamp((now-g.at-1260)/460,0,1):0,sweep=f*f*(3-2*f)
  for(const [j,t] of g.trick.entries()){
    const i=index(t.id),offset=j-(n-1)/2,u=1-(1-clamp((now-t.at)/300,0,1))**3
    const x=mix(515,904+offset*gap,u),y=mix(row(n,i),425+offset*offset*2,u)
    const best=won&&g.winner===t.id
    c.save()
    c.translate(mix(x,510,sweep),mix(y,won?row(n,index(g.winner)):y,sweep))
    c.globalAlpha=1-sweep
    drawCard(c,t.card,0,0,w,{angle:offset*.012+(1-u)*.25,glow:best?gold:seatColor(t.id)})
    disc(c,0,w*.7,22,seatColor(t.id))
    text(c,i+1,0,w*.7+9,26,{color:dark})
    c.restore()
  }
  const note=bidding?g.blocked!==null?'Dealer hook   •   No bid of '+g.blocked:g.hook?'Dealer can’t balance the bids':'Dealer may bid freely':
    'Trick '+g.number+' / '+g.size+(g.trick.length?'   •   '+suitNames[suit(g.trick[0].card)]+' led':'   •   Any suit can lead')
  text(c,note,902,604,29,{color:gold})
}
export function paint(c,{game:g,now}){
  backdrop(c)
  if(g.phase==='score'||g.phase==='results')sheet(c,g,now)
  else{
    stage(c,g,now)
    board(c,g)
  }
  track(c,g)
}
