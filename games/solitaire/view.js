import {box,round,poly,line,disc,ring,text,gradient,gold,cream} from '../../kit/draw.js'
import {red,rank,ranks,suit,suits} from '../../kit/cards.js'
import {clock} from './moves.js'

function alpine(c){
  box(c,0,0,1296,720,gradient(c,0,0,0,720,'#062536','#12615f','#5a9382','#efbd79'))
  for(let i=1;i<125;i++)disc(c,i*223%1296,i*i*71%470,i%3*.6+.5,'#fff6cd77')
  disc(c,648,564,144,'#ffdb9177')
  disc(c,648,564,122,'#ffe4ab')
  for(let j=0;j<3;j++){
    const color=['#42746e','#21535a','#103b46'][j]
    for(let i=-1;i<8;i++){
      const x=i*203+j*54,y=435+65*j+Math.sin(i*44+j)*51
      poly(c,[[x-300,720],[x-42,y+38],[x,y],[x+80,y+98],[x+109,y+110],[x+300,720]],color)
      poly(c,[[x-42,y+38],[x,y],[x+48,y+59],[x+5,y+22],[x+19,y+53],[x-6,y+20]],'#ffedbe66')
    }
  }
  for(let i=0;i<100;i++){
    const x=i*13,h=25+Math.sin(i*311)*21+Math.abs(x-648)*.18
    for(let j=0;j<4;j++){
      const w=h*(.1+j*.04),y=720-h+j*h*.22
      poly(c,[[x-w,y+h*.42],[x,y],[x+w,y+h*.42]],'#092e37')
    }
  }
}

function back(c,w,h){
  round(c,0,0,w,h,w*.07,'#fff0ca','#13344b',1)
  const a=w*.04
  round(c,a,a,w-2*a,h-2*a,a,'#203e66','#bc8949',1)
  for(let i=1;i<=5;i++)for(let j=1;j<=7;j++){
    const x=i*w/6,y=j*h/8
    poly(c,[[x-a,y],[x,y-a],[x+a,y],[x,y+a]],(i+j)%2?'#5c88a4':'#e5b96e')
  }
  disc(c,w/2,h/2,w*.32,'#112e50')
  ring(c,w/2,h/2,w*.31,a*.44,gold)
  const star=[]
  for(let i=0;i<16;i++){
    const d=w*(i%2?.09:i%4?.18:.27)
    star.push([w/2+d*Math.sin(i*Math.PI/8),h/2+d*Math.cos(i*Math.PI/8)])
  }
  poly(c,star,gold)
  disc(c,w/2,h/2,a,'#984522')
}

export function face(c,id,x,y,w,h,edge=h,lit=false,small=false){
  c.save()
  c.translate(x,y)
  const r=w*.075
  round(c,1,3,w,h,r,'#03141e66')
  if(lit){
    const glow=small?2:5
    round(c,-glow,-glow,w+glow*2,h+glow*2,r,lit)
  }
  if(id===null)back(c,w,h)
  else{
    round(c,0,0,w,h,r,'#fff9e9','#907f70',1)
    const color=red(id)?'#bb273e':'#152943',mark=suits[suit(id)]
    const size=Math.max(small?10:26,Math.min(w*(small?.49:.34),edge*.95,h*.43))
    text(c,ranks[rank(id)],w*.26,size*.88,size,{color,max:w*.46})
    text(c,mark,w*.75,size*.87,size,{color,face:'serif',max:w*.41})
    if(edge===h){
      if(rank(id)>9){
        c.save()
        c.translate(w/2,h*.69)
        c.scale(w/100,h/134)
        poly(c,[[-31,-19],[-14,-6],[0,-28],[14,-6],[31,-19],[24,14],[-24,14]],color)
        box(c,-24,17,48,5,'#c18437')
        for(const i of [-1,0,1])disc(c,i*31,i?-20:-29,4,'#d39332')
        disc(c,0,0,6,gold)
        c.restore()
      }else{
        text(c,mark,w*.5,h*.88,Math.min(w*.85,h*.58),{face:'serif',color})
      }
    }
  }
  c.restore()
}

export function cover(c){
  c.save()
  c.scale(512/1296,144/720)
  alpine(c)
  c.restore()
  for(const sign of [-1,1])for(let i=0;i<3;i++){
    c.save()
    c.translate(256+sign*(227-33*i),88-i*5)
    c.rotate(sign*(.31-i*.24))
    face(c,i===0?null:sign===1?13*i:12-i,-40,-56,80,112)
    c.restore()
  }
}

export function positions(g,width,height,phone=false){
  const side=phone&&width>height*1.65
  const pitch=phone?width/(side?10.15:7):173
  const w=phone?pitch*.94:130
  const h=phone?Math.min(w*1.47,height*(side?.31:.235)):163
  const row=side?5:phone?h+25:263
  const slots=[],cards=[]
  for(let i=0;i<13;i++){
    const column=i<7,p=g.piles[i]??[]
    const col=column?i:i===12?0:i===7?1:i-5
    const x=side?(column?3.15+i:i>=8&&i<12?.45+(i-8)%2:col)*pitch+pitch*.03:
      (width-pitch*7)/2+(col+.5)*pitch-w/2
    const y=column?row:side?5+(i>=8&&i<12?1+Math.floor((i-8)/2):0)*(height-10)/3:phone?5:72
    const slot={x,y,w,h,i}
    slots.push(slot)
    if(i===12){
      if(g.stock)cards.push({...slot,id:null,index:0,edge:h})
      continue
    }
    const down=column?p.filter(v=>v===null).length:0
    const space=height-row-h-8,up=Math.max(1,p.length-down-1)
    const step=Math.min(phone?w*.72:41,(space-down*Math.min(6,space/24))/up)
    const thin=Math.min(phone?w*.27:17,(space-step*up)/Math.max(1,down))
    const start=column?0:Math.max(0,p.length-(i===7?3:1))
    let top=y
    for(let j=start;j<p.length;j++){
      const edge=j===p.length-1?h:column?p[j]===null?thin:step:h
      cards.push({...slot,x:column?x:x+(j-start)*w*.48,y:top,index:j,id:p[j],edge})
      if(column)top+=edge
    }
  }
  return {slots,cards,width,height}
}

export function board(c,g,layout,age,phone=false,drag=null){
  const {slots,cards}=layout
  const advice=g.advice,source=advice?.type==='draw'?12:advice?.from
  for(const {x,y,w,h,i} of slots){
    const lit=drag?.to===i||advice?.to===i||source===12&&i===12
    round(c,x,y,w,h,w*.08,lit?'#ffdd6044':'#062c3877',lit?gold:'#a7dcca80',lit?4:2)
    const symbol=i===12?'↻':i===7?'':i>=8?suits[i-8]:'K'
    text(c,symbol,x+w/2,y+h*.64,w*.5,{face:'serif',color:lit?gold:'#b6ebd588'})
  }
  const flying=[],last=g.last
  let origin
  if(last&&age<155&&last.from!==12){
    // Reconstruct only the old lengths to fly from the actual exposed edge.
    const piles=Array.from({length:12},()=>[])
    piles[last.from]=Array.from({length:last.index+last.count},(_,j)=>j<last.down?null:0)
    origin=positions({piles},layout.width,layout.height,phone).cards
  }
  for(const card of cards){
    const {id,i,index,x,y,w,h,edge}=card
    const lastCard=index===(g.piles[i]?.length??1)-1
    const lit=source===i&&(i===12||index===advice.index)||advice?.to===i&&lastCard||
      drag?.to===i&&lastCard?gold:last?.to===i&&lastCard?'#6dffcb':false
    if(drag?.from===i&&index>=drag.index){
      flying.push(()=>face(c,id,x+drag.dx,y+drag.dy,w,h,edge,gold,phone))
    }else if(last?.to===i&&age<155&&(lastCard||index>=g.piles[i].length-last.count)){
      const offset=(g.piles[i]?.length??1)-1-index
      const start=origin?.at(-1-offset)??slots[last.from],t=Math.pow(1-age/155,2)
      flying.push(()=>face(c,id,x+(start.x-x)*t,y+(start.y-y)*t,w,h,edge,lit,phone))
    }else face(c,id,x,y,w,h,edge,lit,phone)
  }
  const {x,y,w,h}=slots[12]
  if(g.stock){
    disc(c,x+w/2,y+h/2,w*.32,'#092942')
    text(c,g.stock,x+w/2,y+h/2+w*.14,w*.39,{color:gold})
  }
  for(const draw of flying)draw()
}

export function victory(c,width,height,age){
  if(age>=3400)return
  for(let i=0;i<52;i++){
    const t=(age-i*42)/1400
    if(t<0||t>1)continue
    c.save()
    c.translate(width*(.5+(i%2?1:-1)*t*(.35+i%5*.11)),height*(.83-t*(2.5+i%7*.17)+3.3*t*t))
    c.rotate((i%2?1:-1)*t*5)
    const w=Math.min(width*.18,height*.31,112)
    face(c,i*17%52,-w/2,-w*.65,w,w*1.3)
    c.restore()
  }
}

let sky
export function scenery(c,width,height){
  if(!sky){
    sky=document.createElement('canvas')
    sky.width=1296
    sky.height=720
    alpine(sky.getContext('2d'))
  }
  c.drawImage(sky,0,0,width,height)
}

export function paint(c,{game:g,players,now}){
  scenery(c,1296,720)
  const name=players[0].name,age=now-g.at
  const count=g.piles.slice(8).reduce((n,p)=>n+p.length,0)
  box(c,0,0,1296,55,'#021c29aa')
  line(c,[[0,55],[1296,55]],'#bd9e5a')
  text(c,name,60,38,31,{align:'left',max:340,color:gold})
  text(c,count+' / 52 home',560,38,29)
  text(c,g.moves+' moves',878,38,29,{max:270})
  text(c,clock(g.seconds),1150,38,31,{color:gold,max:190,face:'mono'})
  if(g.phase==='results'||g.phase==='celebrate'){
    c.save()
    c.beginPath()
    c.rect(0,56,1296,664)
    c.clip()
    victory(c,1296,720,age)
    c.restore()
    for(let i=0;i<4;i++){
      c.save()
      c.translate(648+(i-1.5)*105,260+Math.abs(i-1.5)*20)
      c.rotate((i-1.5)*.23)
      face(c,12+13*i,-74,-97,148,194)
      c.restore()
    }
    box(c,0,424,1296,126,'#062736ee')
    text(c,'All four suits complete!',648,509,68,{face:'serif',color:gold})
    return
  }
  const layout=positions(g,1296,720)
  line(c,[[55,249],[1241,249]],'#c7eadd55')
  board(c,g,layout,age)
}
