import {box,disc,ring,line,poly,round,gradient,text,cream,clamp} from '../../kit/draw.js'
import {felt,trickTable} from '../../kit/trick-view.js'
import {drawCard} from '../../kit/cards-view.js'

const night='#11132c',tones=['#ffcb69','#79e6f5'],brass='#c99c68'
const style={panel:night,edge:'#090c22',felt:'#51477d',accent:'#fff1bd',rail:brass,face:'serif'}
const signed=n=>n>0?'+'+n:String(n)
function sky(c){
  for(let i=0;i<180;i++){
    const x=i*547%1296,y=i*i*43%719
    disc(c,x,y,i%7?1:2,'#f7ddac66')
    if(i%9===0)poly(c,[[x,y-8],[x+2,y],[x,y+8],[x-2,y]],cream)
  }
}
function orbit(c,x,y,r,i){
  c.save()
  c.translate(x,y)
  c.scale(r/40,r/40)
  if(i){
    disc(c,0,0,31,tones[1])
    disc(c,10,-8,27,night)
    poly(c,[[12,-20],[16,-9],[26,-5],[16,-2],[12,10],[8,-2],[-2,-5],[8,-9]],cream)
  }else{
    for(let j=0;j<12;j++){
      poly(c,[[-4,-24],[0,-39],[4,-24]],tones[0])
      c.rotate(Math.PI/6)
    }
    disc(c,0,0,21,tones[0])
    ring(c,0,0,17,2,cream)
  }
  c.restore()
}
function compass(c,x,y,r){
  c.save()
  c.translate(x,y)
  c.scale(r/100,r/100)
  for(let i=0;i<32;i++){
    const h=i%4?i%2?92:105:129
    poly(c,[[-7,-67],[0,-h],[7,-67]],i%2?'#f1c38566':brass)
    poly(c,[[0,-67],[0,-h],[7,-67]],'#7a4c63')
    c.rotate(Math.PI/16)
  }
  disc(c,0,0,77,night)
  for(const a of [65,71,98])ring(c,0,0,a,1.5,brass)
  for(const d of [-1,1]){
    c.save()
    c.scale(d,1)
    c.beginPath()
    c.moveTo(0,-53)
    c.bezierCurveTo(9,-31,46,-17,46,6)
    c.bezierCurveTo(46,31,16,38,5,16)
    c.quadraticCurveTo(6,34,24,43)
    c.lineTo(0,43)
    c.closePath()
    c.fillStyle=gradient(c,0,-53,0,43,cream,d<0?tones[0]:tones[1],d<0?'#d57d42':'#4688b2')
    c.fill()
    c.restore()
  }
  c.restore()
}
export function cover(c){
  box(c,0,0,512,144,gradient(c,0,0,512,144,'#584273',night,'#353963'))
  sky(c)
  compass(c,76,72,70)
  drawCard(c,12,425,83,92,{angle:-.25})
  drawCard(c,0,478,70,95,{angle:.17})
}
function meter(c,t,i){
  const x=i?1114:182,color=tones[i]
  round(c,x-160,14,320,149,28,night,color,2)
  orbit(c,x-118,53,33,i)
  text(c,t.name,x-40,65,34,{face:'serif',color})
  text(c,t.score,x+135,67,42,{max:108,align:'right'})
  text(c,t.taken+' / '+t.bid+' tricks',x-137,108,26,{align:'left',max:160})
  text(c,t.bags+' bags',x+137,108,26,{color,align:'right'})
  for(let j=0;j<13;j++){
    const u=x-136+j*21
    round(c,u,124,17,16,3,j<t.taken?j<t.bid?color:cream:'#32344e',j<t.bid?color:null)
  }
}
function ledger(c,g,now){
  const final=g.phase==='results'
  felt(c,style)
  sky(c)
  compass(c,648,78,54)
  text(c,g.status,648,193,55,{face:'serif',color:cream})
  g.teams.forEach((t,i)=>{
    const x=i?921:375,color=tones[i],d=t.detail
    const f=final?1:clamp((now-g.at-i*140)/650,0,1)
    c.save()
    c.translate(x,225+50*(1-f)**2)
    c.globalAlpha=f
    round(c,-251,0,502,379,42,night,color,3)
    orbit(c,-181,57,46,i)
    text(c,t.name,-120,70,43,{align:'left',face:'serif',color})
    text(c,t.score,208,74,56,{align:'right',color,max:148})
    g.seats.filter(p=>p.team===i).forEach((p,j)=>{
      const y=122+j*36
      text(c,p.name,-210,y,28,{align:'left',max:240})
      text(c,p.taken+' / '+(p.bid||'nil'),210,y,27,{align:'right',color})
    })
    line(c,[[-210,177],[210,177]],brass)
    const rows=[['Contract',signed(d.contract),'Nil',signed(d.nil)],['Bags ('+t.bags+')','+'+d.extra,'Fee',signed(-d.penalty)]]
    rows.forEach((row,j)=>row.forEach((s,k)=>text(c,s,[-210,25,63,210][k],216+j*40,26,
      {align:k%2?'right':'left',color:k%2?color:cream})))
    line(c,[[-210,279],[210,279]],brass)
    text(c,'Hand '+g.round,-210,338,32,{align:'left'})
    text(c,signed(d.add),210,340,43,{align:'right',color})
    c.restore()
  })
  round(c,309,622,678,53,26,night)
  text(c,(final?'Final score':g.winning===null?'Next hand':'Match complete')+'   ·   Target '+g.target+'   ·   Floor −200',648,659,27)
}
export function paint(c,{game:g,now}){
  if(g.phase==='score'||g.phase==='results')return ledger(c,g,now)
  const bid=g.phase==='bid',collect=g.phase==='collect'
  const seats=g.seats.map(p=>({...p,color:tones[p.team],score:p.team?'☾':'☀',
    badge:p.bid===null?g.turn===p.id?'Bidding':'Waiting':'Bid '+(p.bid||'nil')+'  ·  Won '+p.taken}))
  trickTable(c,{style,seats,trick:g.trick,now,turn:collect?g.winner:g.turn,dealer:g.dealer,
    collect:collect?{id:g.winner,at:g.at+1000}:null,
    decorate(c){
      sky(c)
      g.teams.forEach((t,i)=>meter(c,t,i))
      if(bid||!g.trick.length){
        compass(c,648,312,119)
        text(c,g.status,648,514,45,{face:'serif',max:600})
      }else{
        const active=seats.find(p=>p.id===(collect?g.winner:g.turn))
        text(c,active.name,648,356,32,{face:'serif',color:active.color,max:306})
        text(c,collect?'wins the trick':'to play',648,389,26)
      }
      text(c,'HAND '+g.round,155,646,28,{color:tones[0]})
      text(c,'Target '+g.target,155,684,28)
      text(c,bid?'BIDDING':'TRICK '+g.number+' / 13',1138,646,28,{color:tones[1]})
      text(c,bid?'Nil ±100':g.broken?'Spades open':'Spades closed',1138,684,28)
    }})
}
