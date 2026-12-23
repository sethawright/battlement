import {box,text,disc,ring,poly,line,gradient,seatColor,gold,cream,clamp} from '../../kit/draw.js'
import {drawCard} from '../../kit/cards-view.js'
import {trickTable,felt} from '../../kit/trick-view.js'

const style={felt:'#276565',edge:'#100f26',rail:'#c29961',accent:'#ffe29c',panel:'#12182e',face:'serif'}
function star(c,x,y,r,color){
  poly(c,[[x-r,y],[x-r*.18,y-r*.18],[x,y-r*1.5],[x+r*.18,y-r*.18],
    [x+r,y],[x+r*.18,y+r*.18],[x,y+r*1.5],[x-r*.18,y+r*.18]],color)
}
function jewel(c,x,y,s){
  c.save()
  c.translate(x,y)
  c.scale(s,s)
  for(const d of [-1,1]){
    c.save()
    c.scale(d,1)
    for(let i=0;i<5;i++){
      const h=112-i*13
      poly(c,[[22,i*6],[h,-35+i*17],[h-18,-13+i*15],[22,i*6+4]],i%2?'#c68c49':'#f6d892')
    }
    c.restore()
  }
  const a=[0,-22],b=[24,-39],d=[45,-27],e=[48,-4],f=[0,49],m=[0,13]
  for(const side of [-1,1]){
    c.save()
    c.scale(side,1)
    poly(c,[a,b,d,e,f,[0,0]],'#d72250',gold,4)
    poly(c,[a,b,d,m],side===1?'#fe6876':'#ef455f')
    poly(c,[m,e,f],side===1?'#94163d':'#b70e3a')
    poly(c,[m,d,e],'#da2242')
    c.restore()
  }
  star(c,-22,-23,9,cream)
  c.restore()
}
function sky(c){
  for(let i=1;i<=66;i++){
    const x=(i*739)%1296,y=(i*i*179)%720
    star(c,x,y,i%5?2:6,'#ffdda658')
  }
}
export function cover(c){
  box(c,0,0,512,144,gradient(c,0,0,400,180,'#183e4a','#111329','#336260'))
  sky(c)
  jewel(c,75,72,.93)
  drawCard(c,11,432,79,95,{angle:-.24})
  drawCard(c,13,494,98,96,{angle:.17})
}
function sheet(c,g,now){
  const final=g.phase==='results',t=final?1:clamp((now-g.at)/900,0,1)
  felt(c,style)
  sky(c)
  jewel(c,648,90,.85)
  text(c,g.status,648,192,54,{face:'serif',max:876})
  const note=g.moon!==null?'Moon shot  ·  26 points to each rival':'Low score wins  ·  Limit '+g.target
  text(c,note,648,238,28,{color:gold})
  for(const [x,label] of [[675,'Before'],[833,'Deal '+g.round],[990,'Total']])
    text(c,label,x,301,26,{color:cream})
  g.seats.slice().sort((a,b)=>a.score-b.score).forEach((p,i)=>{
    const y=363+i*72,win=g.winners?.includes(p.id)
    const u=clamp(t*1.6-i*.2,0,1)
    c.save()
    c.translate(-95*(1-u)**2,0)
    c.globalAlpha=u
    line(c,[[250,y-44],[1046,y-44]],'#dabc8277')
    if(win)star(c,274,y-9,16,gold)
    text(c,p.name,304,y,34,{align:'left',color:seatColor(p.id),face:'serif',max:295})
    text(c,p.score-p.add,675,y,32)
    text(c,'+'+p.add,833,y,32,{color:'#ffa398'})
    text(c,p.score,990,y,40,{color:gold})
    c.restore()
  })
  text(c,final?'FINAL STANDINGS':'NEXT   ·   '+['PASS LEFT','PASS RIGHT','PASS ACROSS','HOLD'][g.round%4],648,655,26,{color:gold})
}
export function paint(c,{game:g,players,now}){
  if(['score','results'].includes(g.phase))return sheet(c,g,now)
  const passing=g.phase==='pass',collect=g.phase==='collect'
  const seats=g.seats.map(p=>({...p,online:p.bot||players.find(q=>q.id===p.id)?.online,
    badge:passing?p.ready?'Locked':'Picking':collect&&p.id===g.winner?'Takes +'+g.gain:
      (g.turn===p.id?'Turn':'Deal')+'  +'+p.taken}))
  trickTable(c,{seats,style,now,trick:g.trick,turn:collect?g.winner:g.turn,dealer:g.dealer,
    collect:collect?{id:g.winner,at:g.at+1000}:null,
    decorate(c){
      sky(c)
      for(const [x,a,b] of [[166,'DEAL '+g.round,'Limit '+g.target],[1130,passing?'EXCHANGE':'TRICK '+g.number+' / 13',
        passing?'Three cards':g.broken?'Hearts open':'Hearts closed']]){
        text(c,a,x,65,29,{color:gold})
        text(c,b,x,102,27)
        line(c,[[x-88,120],[x+88,120]],style.rail)
        star(c,x,120,7,gold)
      }
      if(passing){
        for(const i of [-1,0,1])drawCard(c,null,648+i*82,305+Math.abs(i)*19,128,{angle:i*.26,back:'#8d1c41'})
        jewel(c,648,304,.94)
        text(c,g.status,648,488,52,{face:'serif'})
        text(c,'Choose on your phone',648,534,29,{color:gold})
      }else{
        jewel(c,648,360,g.trick.length?.72:1.47)
        if(!g.trick.length)text(c,g.number===1?'2 of clubs leads':'Trick '+g.number,648,506,35,{face:'serif'})
      }
      text(c,passing?'Pass together':g.trick.length?'Led '+['♠','♥','♦','♣'][Math.floor(g.trick[0].card/13)]:
        g.direction==='hold'?'Hold deal':'Pass '+g.direction,157,652,28,{color:gold})
      text(c,'♥ 1    ♠ Q 13',1136,652,28,{color:cream})
    }})
}
