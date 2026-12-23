import {box,disc,round,poly,gradient,seatColor,text,cream,ink,gold,muted} from '../../kit/draw.js'
import {motor,board,laneOffset} from './scenery.js'

export function cover(c){
  box(c,0,0,512,144,gradient(c,0,0,512,144,'#345052',ink,'#344453'))
  for(const x of [64,448]){
    c.save()
    c.translate(x,72)
    c.rotate(-1.08)
    box(c,-160,-50,320,100,'#353846')
    for(let i=-160;i<160;i+=20)box(c,i,-55,20,10,i%40?cream:'#f54330')
    box(c,-160,-8,320,16,muted)
    box(c,-160,-5,320,10,ink)
    motor(c,0,0,0,x===64?seatColor(0):gold,3.1)
    c.restore()
  }
}
const seconds=ms=>(ms/1000).toFixed(2)+'s'
function racer(c,road,p,n){
  const d=p.pos/10,turn=road.sample(d).turn
  const {x,y,angle}=road.at(d,laneOffset(p.lane,n))
  const t=p.off?(1650-p.off)/1650:0,slip=p.slide/100
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  const fly=Math.sin(Math.PI*t)
  if(t||slip){
    for(let i=0;i<9;i++){
      const r=(t?fly:slip)*(20+i*6)
      disc(c,-14-r*.72,Math.sin(i*3.9)*r*.54,2+i*.42,t?i%2?gold:'#ff652b':'#fff9')
    }
  }
  if(t){
    c.translate(46*fly,-turn*82*fly)
    disc(c,5,25*fly,15,'#0006')
    c.scale(1+fly*.56,Math.cos(4*Math.PI*t))
  }
  motor(c,0,-turn*slip*7,turn*(slip*.65+t*4*Math.PI),seatColor(p.id),1.09)
  c.restore()
}
function timing(c,g,name){
  const w=1296/g.cars.length
  box(c,0,0,1296,94,ink)
  g.cars.forEach((p,i)=>{
    const x=i*w,color=seatColor(p.id)
    poly(c,[[x,0],[x+67,0],[x+46,88],[x,88]],color)
    text(c,i+1,x+27,60,44,{color:ink})
    text(c,name(p),x+75,38,31,{align:'left',color,max:w-90})
    const gap=p.time?seconds(p.time):g.ms<0?'GRID':!i?'LEAD':!p.gap?'<1%':'−'+p.gap+'%'
    const info=g.phase==='results'&&!p.time?'DNF   '+gap:p.jump?'FALSE START +1.5s':p.off?'OFF TRACK':p.slide>15?'SLIDING':
      (p.time?'FIN':'L'+(p.lap+1)+'/'+g.laps)+'   '+gap
    text(c,info,x+72,75,26,{align:'left',color:p.jump||p.off?gold:cream,max:w-85})
    box(c,x,87,w,5,'#404859')
    box(c,x,87,w*p.lap/g.laps,5,color)
  })
  box(c,0,663,1296,57,ink)
  text(c,g.title.toUpperCase(),22,701,29,{align:'left',color:gold,max:310})
  const best=g.cars.filter(p=>p.best).sort((a,b)=>a.best-b.best)[0]
  text(c,best?'FASTEST   '+name(best)+'   '+seconds(best.best):'FASTEST   —',667,701,27,
    {color:best?seatColor(best.id):muted,max:600})
  text(c,g.left>0&&g.phase==='race'?Math.ceil(g.left/1000)+'s LEFT':seconds(Math.max(0,g.ms)),1270,701,30,{align:'right'})
}
function podium(c,g,name){
  box(c,0,94,1296,569,'#07122be0')
  for(let i=0;i<98;i++){
    const x=i*731%1296,y=100+i*197%548
    if(y<190||x<115||x>1181)box(c,x,y,6,11,seatColor(i%4))
  }
  text(c,g.status,648,190,62,{color:gold,max:930})
  const n=Math.min(3,g.cars.length)
  g.cars.slice(0,n).forEach((p,i)=>{
    const x=648+(n===2?i-.5:[0,-1,1][i])*350,y=[344,408,453][i],color=seatColor(p.id)
    motor(c,x,y-64,-.1,color,2.8)
    box(c,x-171,y,342,557-y,gradient(c,x,y,x,557,color,ink))
    box(c,x-171,y,342,6,cream)
    text(c,i+1,x,y+50,48,{color:ink})
    text(c,name(p),x,y+91,31,{max:322})
  })
  const fourth=g.cars[3]
  if(fourth)text(c,'4    '+name(fourth),648,621,32,{color:seatColor(fourth.id)})
}
export function paint(c,{game:g,players}){
  const name=p=>players.find(q=>q.id===p.id).name
  const ids=[...g.cars].sort((a,b)=>a.lane-b.lane).map(p=>p.id)
  const {road,base,deck}=board(g.track,ids)
  c.drawImage(base,0,0,1296,720)
  for(const upper of [false,true]){
    if(upper)c.drawImage(deck,0,0,1296,720)
    for(const p of g.cars)if(!p.time&&(Math.abs(p.pos/10-road.bridge)<200)===upper)racer(c,road,p,ids.length)
  }
  timing(c,g,name)
  if(g.phase==='results')podium(c,g,name)
  else if(g.ms<850){
    round(c,525,104,246,104,22,ink,'#c7cbd0',4)
    for(let i=0;i<3;i++){
      const x=578+70*i
      disc(c,x,139,26,'#020a18')
      disc(c,x,139,21,g.ms>=0?'#41ffa3':g.ms>=-3000+i*1000?'#ff4135':'#472531')
      disc(c,x-5,131,7,'#fff5')
    }
    text(c,g.ms<0?'HOLD':'GO!',648,196,30)
  }
}
