import {box,disc,ring,poly,line,round,gradient,text,wrap,seatColor,clamp} from '../../kit/draw.js'
import {sketch,reactions} from './ink.js'

const ink='#211638',paper='#fff4d9',gold='#ffcf55',pink='#ff6885',mint='#60e2bd'
const label=(c,s,x,y,size,color=paper,max=1200)=>text(c,s,x,y,size,{color,max})
function spark(c,x,y,r,color){
  poly(c,[[x,y-r],[x+r*.22,y-r*.22],[x+r*.72,y],[x+r*.22,y+r*.22],[x,y+r],[x-r*.22,y+r*.22],[x-r*.72,y],[x-r*.22,y-r*.22]],color)
}
function sky(c,t,w=1296,h=720){
  box(c,0,0,w,h,gradient(c,0,0,0,h,'#22183f','#49377c','#2d2056'))
  for(let i=0;i<76;i++){
    const x=i*157%w,y=i*i*61%h
    if(i%4)disc(c,x,y,2,'#fff3')
    else spark(c,x,y,8+4*Math.sin(t+i),'#ffe59d88')
  }
}
function face(c,x,y,smile){
  for(const d of [-1,1]){
    disc(c,x+d*30,y+9,6,'#e83f5966')
    round(c,x+d*19-4,y-10,8,15,4,ink)
    disc(c,x+d*19-1,y-7,1.8,paper)
  }
  line(c,smile?[[x-9,y+6],[x-4,y+11],[x+4,y+11],[x+9,y+6]]:[[x-4,y+9],[x+4,y+9]],ink,4)
}
// A little tin can on each end of the string.
function can(c,x,y,color,done,t){
  c.save()
  c.translate(x,y+Math.sin(t)*5)
  c.rotate(Math.sin(t)*.09)
  for(const d of [-1,1]){
    line(c,[[d*17,28],[d*19,48],[d*28,48]],ink,9)
    line(c,[[d*37,5],[d*53,done?-17:19]],ink,6)
    disc(c,d*53,done?-17:19,7,paper)
  }
  round(c,-40,-39,80,80,13,color,ink,5)
  box(c,22,-32,13,65,'#31123922')
  for(const i of [-34,-26,26,34])round(c,-43,i-3,86,7,3,Math.abs(i)===34?paper:color,ink,3)
  face(c,0,0,done)
  if(done){
    disc(c,37,-32,20,ink)
    disc(c,37,-32,16,mint)
    line(c,[[29,-32],[35,-26],[45,-38]],ink,5)
  }
  c.restore()
}
function cord(c,x,y,n){
  const path=[]
  for(let i=0;i<=n*12;i++){
    const a=i*Math.PI/6
    path.push([x+i*1.25+10*Math.cos(a),y+15*Math.sin(a)])
  }
  line(c,path,ink,9)
  line(c,path,'#af96ec',3)
}
export function cover(c){
  sky(c,1,512,144)
  cord(c,50,77,28)
  can(c,66,68,gold,false,-1)
  can(c,446,68,mint,true,1)
}
function phone(c,x,y,seconds,t){
  c.save()
  c.translate(x,y)
  for(let i=0;i<24;i++){
    c.rotate(Math.PI/12)
    poly(c,[[-3,180],[3,180],[12,226],[-12,226]],'#fff1')
  }
  round(c,-183,100,366,52,26,'#180d3677')
  round(c,-157,57,314,79,25,'#be503f',ink,9)
  poly(c,[[-152,84],[-114,-76],[114,-76],[152,84]],gold,ink,9)
  round(c,-153,65,306,47,16,gold)
  round(c,-133,97,266,7,3,'#ff993d')
  for(const d of [-1,1])round(c,87*d-20,-115,40,60,10,gold,ink,7)
  disc(c,0,7,105,ink)
  ring(c,0,7,83,30,paper)
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6
    disc(c,82*Math.cos(a),7+82*Math.sin(a),10,i<seconds%12?pink:ink)
  }
  label(c,seconds,0,25,53,seconds<=10?pink:paper,110)
  c.rotate(Math.sin(t*3)*.055)
  c.translate(0,-132-5*Math.cos(t*4))
  for(const [color,width] of [[ink,53],[pink,37]]){
    c.beginPath()
    c.moveTo(-136,20)
    c.bezierCurveTo(-132,-47,132,-47,136,20)
    c.lineWidth=width
    c.strokeStyle=color
    c.stroke()
  }
  round(c,-61,-42,122,8,4,'#ffafad')
  for(const d of [-1,1]){
    round(c,d*132-39,0,78,49,16,pink,ink,8)
    round(c,d*132-25,30,50,7,3,'#ae3158')
    for(let i=-1;i<=1;i++)line(c,[[d*184,-14+i*20],[d*208,-14+i*35]],gold,8)
  }
  c.restore()
}
function timer(c,g,now){
  round(c,58,673,1180,12,6,ink)
  round(c,58,673,Math.max(12,1180*clamp((g.until-now)/(g.until-g.since),0,1)),12,6,gold)
}
function waiting(c,{players,game:g,now}){
  const t=now/430
  label(c,g.phase==='vote'?'FINAL BALLOT':'PASS '+(g.step+1)+' OF '+g.length,648,57,27,mint)
  label(c,g.status,648,121,58)
  const split=Math.ceil(players.length/2)
  players.forEach(({id,name},i)=>{
    const right=i>=split,d=right?1:-1,n=right?players.length-split:split
    const y=372+((i%split)-(n-1)/2)*122
    const x=648+d*290,done=g.done.includes(id)
    line(c,[[648,378],[648+d*195,378],[x,y]],ink,7)
    line(c,[[648,378],[648+d*195,378],[x,y]],done?mint:'#c6a7e6',3)
    can(c,x,y,seatColor(id),done,t+i)
    label(c,name,x+d*191,y+1,32,paper,245)
    label(c,done?'Sent!':({draw:'Sketching',prompt:'Thinking',guess:'Guessing',vote:'Choosing'})[g.phase],x+d*191,y+35,26,done?mint:'#cbbcec',224)
  })
  phone(c,648,389,Math.max(0,Math.ceil((g.until-now)/1000)),t)
  label(c,g.done.length+' of '+players.length+' ready',648,635,34,mint)
  timer(c,g,now)
}
function sheet(c,x,y,w,lines,fraction){
  round(c,x+7,y+12,w,w,10,ink)
  round(c,x,y,w,w,10,'#fff')
  c.save()
  c.translate(x,y)
  c.scale(w/512,w/512)
  c.beginPath()
  c.rect(0,0,512,512)
  c.clip()
  sketch(c,lines,fraction)
  c.restore()
  box(c,x+w/2-55,y-13,110,26,'#ffe18ecf')
}
function phrase(c,s,x,y,w,size,color){
  const lines=wrap(c,s,w,size)
  // Bound even very wide glyphs to the space between captions.
  const limit=size===27?3:4
  if(lines.length>limit){
    const words=Array.from(s)
    const width=Math.ceil(words.length/limit)
    lines.length=0
    while(words.length)lines.push(words.splice(0,width).join(''))
  }
  lines.forEach((l,i)=>label(c,l,x,y+(i-(lines.length-1)/2)*size*1.13,size,color,w))
}
function reveal(c,{game:g,players,now}){
  const name=id=>players.find(p=>p.id===id).name
  const elapsed=now-g.since
  label(c,'CHAIN '+(g.book+1)+' / '+players.length+'     •     '+name(g.owner),336,66,31,gold,560)
  label(c,'STEP '+(g.row+1)+' / '+g.length,965,66,28,mint)
  if(g.lines)sheet(c,72,105,526,g.lines,g.text?1:clamp(elapsed/3750,0,1))
  else{
    cord(c,142,404,25)
    c.save()
    c.translate(330,336)
    c.scale(3,3)
    can(c,0,0,seatColor(g.owner),true,now/330)
    c.restore()
  }
  const verb=g.standin?'got a stand-in':!g.row?'started with':g.text?'guessed':'drew'
  label(c,name(g.author),951,177,54,seatColor(g.author),550)
  label(c,verb,951,221,32)
  const quote=g.text||g.clue
  const clue=!g.text&&g.row>1
  if(clue)label(c,'Passed clue',951,293,27,mint)
  const y=clue?422:380
  phrase(c,quote,951,y,550,quote.length>40?33:43,paper)
  if(g.text&&g.row){
    label(c,'Started as',951,536,26,mint)
    phrase(c,g.original,951,593,545,27,gold)
  }
  let bottom=660
  for(const b of [...g.bursts].reverse()){
    const age=(now-b.at)/1800
    const x=637,y=Math.min(bottom-36,620-age*490)
    if(y<103)break
    bottom=y-38
    c.save()
    c.globalAlpha=clamp(4*(1-age),0,1)
    disc(c,x,y,36,seatColor(b.id))
    label(c,reactions[b.kind],x,y+9,26,ink,64)
    c.restore()
  }
  timer(c,g,now)
}
function results(c,{players,game:g}){
  for(let i=0;i<85;i++){
    const x=i*293%1296,y=i*i*37%720
    line(c,[[x,y],[x+Math.sin(i)*10,y+10]],seatColor(i),5)
  }
  label(c,'The Golden Receiver',648,82,59,gold)
  if(!g.awards.length){
    can(c,648,326,gold,true,1)
    label(c,g.status,648,484,50)
  }
  g.awards.forEach(({id,lines,title,votes,cheers},i)=>{
    const x=648+(i-(g.awards.length-1)/2)*595
    label(c,title,x,145,34,mint)
    sheet(c,x-190,175,380,lines,1)
    label(c,players.find(p=>p.id===id).name,x,626,47,paper,510)
    label(c,votes+' vote'+(votes===1?'':'s')+'   •   '+cheers+' fan'+(cheers===1?'':'s'),x,674,28,gold)
  })
}
export function paint(c,r){
  c.lineCap=c.lineJoin='round'
  sky(c,r.now/550)
  if(r.game.phase==='results')results(c,r)
  else if(r.game.phase==='reveal')reveal(c,r)
  else waiting(c,r)
}
