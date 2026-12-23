import {box,disc,ring,round,poly,line,text,gradient,seatColor,clamp} from '../../kit/draw.js'
import {ranks,suits,rank,suit,red} from '../../kit/cards.js'

const honey='#ffcf74',ivory='#fff3d5',night='#101626',mint='#80ffcf'
const label=(c,s,x,y,size=26,color=ivory,max=600)=>text(c,s,x,y,size,{color,max})
function star(c,x,y,r,color){
  const points=[]
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8,d=i%2?r*.31:i%4?r*.65:r
    points.push([x+Math.cos(a)*d,y+Math.sin(a)*d])
  }
  poly(c,points,color)
}
function chip(c,x,y,r,color){
  disc(c,x,y+3,r+1,'#05091a88')
  disc(c,x,y,r,color)
  ring(c,x,y,r*.7,1.5,ivory)
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    line(c,[[x+r*.74*Math.cos(a),y+r*.74*Math.sin(a)],[x+r*.98*Math.cos(a),y+r*.98*Math.sin(a)]],ivory,r*.24)
  }
  star(c,x,y,r*.56,ivory)
}
function card(c,id,x,y,w,lit=false,dim=false){
  c.save()
  c.translate(x,y)
  const h=w*1.38
  round(c,-w/2+2,-h/2+5,w,h,7,'#05131a77')
  if(lit)round(c,-w/2-5,-h/2-5,w+10,h+10,10,honey)
  round(c,-w/2,-h/2,w,h,6,id==null?'#972c43':'#fff8e8',ivory,2)
  if(id==null){
    round(c,5-w/2,5-h/2,w-10,h-10,4,null,honey,1)
    for(const d of [-1,1])for(const e of [-1,1])disc(c,d*(w/2-10),e*(h/2-10),2,honey)
    poly(c,[[0,-h*.34],[w*.34,0],[0,h*.34],[-w*.34,0]],'#591937',honey,1)
    star(c,0,0,w*.34,honey)
  }else{
    const color=red(id)?'#bc2943':night
    label(c,ranks[rank(id)],0,-w*.04,w*.61,color,w*.93)
    label(c,suits[suit(id)],0,w*.52,w*.63,color,w*.9)
  }
  if(dim)round(c,-w/2,-h/2,w,h,6,'#091d2e66')
  c.restore()
}
function desert(c,x,y,scale){
  c.save()
  c.translate(x,y)
  c.scale(scale,scale)
  disc(c,70,62,45,'#ffad54')
  for(let i=0;i<4;i++)box(c,20,66+i*9,100,i+1,'#bb4b39')
  poly(c,[[0,49],[23,58],[32,80],[51,88],[64,82],[68,57],[80,57],[88,52],[93,53],[96,82],[144,104],[144,140],[0,140]],'#9f4244')
  poly(c,[[0,83],[38,94],[60,105],[144,92],[144,150],[0,150]],'#461f37')
  for(const [u,v,h] of [[26,39,72],[17,61,19],[35,52,20],[111,74,39],[119,86,13]]){
    round(c,u,v,6,h,3,night)
  }
  for(const [u,v] of [[17,76],[26,68],[111,95]])round(c,u,v,14,5,2,night)
  poly(c,[[0,97],[49,110],[104,106],[144,113],[144,150],[0,150]],night)
  c.restore()
}
export function cover(c){
  box(c,0,0,512,144,gradient(c,0,0,0,144,'#231b39','#d3523f','#ffb955'))
  // Carry the desert's three ridges across the banner.
  poly(c,[[143,104],[230,128],[512,136],[512,144],[143,144]],'#9f4244')
  poly(c,[[143,92],[205,104],[300,127],[512,118],[512,144],[143,144]],'#461f37')
  poly(c,[[143,113],[260,134],[380,129],[512,136],[512,144],[143,144]],night)
  desert(c,0,0,1)
  c.save()
  c.translate(458,83)
  c.rotate(.25)
  card(c,0,0,0,88)
  c.rotate(-.55)
  card(c,13,-52,18,88)
  c.restore()
  chip(c,100,121,32,'#ce384b')
  chip(c,66,117,26,'#1b7670')
}
let background
function felt(c){
  box(c,0,0,1296,720,gradient(c,0,0,0,720,'#281c37','#dc6544',night,'#23182a'))
  for(const d of [1,-1]){
    c.save()
    c.translate(d===1?0:1296,0)
    c.scale(d,1)
    desert(c,0,8,1.34)
    for(let i=0;i<16;i++)star(c,10+i*13,705-i*i*.41,3+i%4,'#ffcd7c99')
    c.restore()
  }
  for(const [n,color] of [[0,'#090d18'],[5,honey],[8,'#573039'],[17,'#382132'],[28,'#130f20'],[33,'#ca8849'],[36,'#071926']]){
    round(c,22+n,50+n,1252-2*n,620-2*n,300-n,color)
  }
  const cloth=c.createRadialGradient(648,356,25,648,356,595)
  cloth.addColorStop(0,'#228270')
  cloth.addColorStop(.68,'#11534e')
  cloth.addColorStop(1,'#092732')
  round(c,65,93,1166,534,258,cloth)
  for(const inset of [0,6])round(c,89+inset,117+inset,1118-inset*2,486-inset*2,237-inset,null,'#ffd58355',2)
  for(let i=0;i<120;i++){
    const a=i*Math.PI/60
    line(c,[[648+160*Math.cos(a),360+96*Math.sin(a)],[648+332*Math.cos(a),360+165*Math.sin(a)]],'#fff5bc0a',i%3?2:6)
  }
  for(const d of [-1,1]){
    for(let i=0;i<6;i++)star(c,648+d*(196+i*24),254,10-i,honey)
  }
}

const slots=[[],[],[1,5],[1,3,7],[1,3,5,7],[0,2,3,5,7],[0,1,2,4,5,6],[0,1,2,3,5,6,7],[0,1,2,3,4,5,6,7]]
const coords=[[314,78],[648,78],[982,78],[1138,360],[982,642],[648,642],[314,642],[158,360]]
function seat(c,g,p,i,now){
  const slot=slots[g.seats.length][i]
  const [x,y]=coords[slot],side=y===360
  const active=g.turn===p.id,win=g.winners.includes(p.id)
  const accent=active?mint:win?honey:seatColor(p.id)
  const face=p.cards||[]
  const state=active?Math.ceil((g.until-now)/1000)+'s · To act':p.won?'+'+p.won+' chips':
    p.place?'Place '+p.place:p.handName||p.action||(!p.stack?'All-in':p.bet?'Blind':'In play')
  c.save()
  c.translate(x,y)
  if(p.fold&&!p.cards)c.globalAlpha=p.place ? .57 : .78
  round(c,-147,-64,294,134,26,'#060b19aa')
  round(c,-146,-64,292,128,25,gradient(c,0,-64,0,64,active?'#196051':'#243044',night),active||win?accent:'#967351',active||win?5:2)
  if(active)round(c,-121,56,242*clamp((g.until-now)/30000,0,1),5,2,mint)
  label(c,p.name,5,-29,28,accent,222)
  if(!p.fold&&state!=='Muck'){
    for(let j=0;j<2;j++){
      const id=face[j],lit=win&&p.best?.includes(id)
      card(c,id,-112+j*53,14,46,lit)
    }
  }else star(c,-84,15,32,'#a3988455')
  if(!p.place){
    for(let k=0;k<Math.min(5,Math.ceil(p.stack/400));k++)chip(c,-7,5-k*3,11,'#cc5742')
    label(c,p.stack,73,9,32,ivory,100)
  }
  label(c,state,52,p.place?22:42,26,active?mint:win?honey:ivory,166)
  if(g.button===i){
    disc(c,-136,-49,22,ivory)
    ring(c,-136,-49,18,2,night)
    label(c,'D',-136,-40,26,night)
  }
  c.restore()
  if(p.bet){
    const t=1-(1-clamp((now-p.at)/310,0,1))**3
    const bx=x+(side?(x<648?184:-184):0),by=y+(side?0:y<360?97:-97)
    round(c,bx-38,by-19,76,38,19,night)
    label(c,p.bet,bx,by+9,26,honey,70)
    const slide=1-t
    chip(c,side?bx:bx-49-68*slide,side?by+48+54*slide:by,16,'#cc5742')
  }
}
function results(c,g){
  const order=[...g.seats].sort((a,b)=>(a.place||1)-(b.place||1))
  for(let i=0;i<12;i++)if(i===0||i>=6&&i!==9)star(c,648+460*Math.cos(i*Math.PI/6),322+175*Math.sin(i*Math.PI/6),12,honey)
  star(c,648,158,72,honey)
  chip(c,648,158,40,'#b0443a')
  label(c,'TABLE CHAMPION',648,265,32,honey)
  text(c,order[0].name,648,345,82,{max:780,face:'serif'})
  label(c,order[0].stack+' chips   ·   '+g.hand+(g.hand===1?' hand':' hands'),648,398,32,mint)
  order.slice(1).forEach((p,i)=>{
    const cols=order.length>5?2:1
    label(c,'#'+p.place+'   '+p.name,cols===1?648:i%2?842:454,463+Math.floor(i/cols)*40,28,seatColor(p.id),355)
  })
}
export function paint(c,{game:g,now}){
  if(!background){
    background=document.createElement('canvas')
    background.width=1296
    background.height=720
    felt(background.getContext('2d'))
  }
  c.drawImage(background,0,0,1296,720)
  if(g.phase==='results')return results(c,g)
  const award=g.phase==='award'
  label(c,'Hand '+g.hand+'   ·   '+g.street+'   ·   Blinds '+g.big/2+' / '+g.big,648,218,26,ivory,530)
  const title=award?(g.award?'Side '+g.award:'Main')+' · '+g.pots[g.award]:'Pot  '+g.amount
  label(c,title,648,267,38,honey,340)
  for(let i=0;i<5;i++){
    const x=648+(i-2)*104,id=g.board[i],lit=g.best.includes(id)
    if(id===undefined){
      round(c,x-46,293,92,128,9,'#06333755','#8cddd366')
      star(c,x,357,25,'#b9fadb44')
      continue
    }
    const t=i<3&&g.board.length===3||i>=3&&i===g.board.length-1?clamp((now-g.flip-(i<3?120*i:0))/430,0,1):1
    c.save()
    c.translate(x,357)
    c.scale(Math.max(.02,Math.abs(Math.cos(t*Math.PI))),1)
    card(c,t<.5?null:id,0,lit?-6:0,91,lit,!!g.best.length&&!lit)
    c.restore()
  }
  label(c,award?g.status:g.news,648,464,30,ivory,660)
  const extra=g.pots.length>1?'Main '+g.pots[0]+'  ·  Side '+g.pots.slice(1).join(' / '):''
  label(c,award?g.handName||g.refund||'Uncontested':g.refund||extra,648,500,27,honey,640)
  g.seats.forEach((p,i)=>seat(c,g,p,i,now))
}
