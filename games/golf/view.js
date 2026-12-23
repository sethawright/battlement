import {box,round,disc,ring,line,poly,gradient,text,cream,gold,seatColor} from '../../kit/draw.js'
import {launch,step} from './physics.js'
import {course,gateY} from './course.js'

const navy='#073345',mint='#8df2cf',coral='#ff5346'
function palm(c,x,y,s){
  c.save()
  c.translate(x,y)
  c.scale(s,s)
  disc(c,6,8,48,'#05374344')
  for(let i=0;i<9;i++){
    c.rotate(.698)
    const w=i%3===0?72:57
    poly(c,[[0,0],[17,-12],[35,-12],[43,-8],[34,-5],[48,-6],[w,3],[41,8],[33,5],[36,10],[20,12]],i%2?'#007859':'#085746')
    poly(c,[[0,0],[17,-12],[35,-12],[43,-8],[34,-5],[48,-6],[w,3],[30,-2]],i%2?'#8ccc52':'#36a85e')
  }
  for(const [u,v] of [[-8,3],[4,-5],[6,8]])disc(c,u,v,7,'#ffbd47')
  c.restore()
}
function sea(c){
  box(c,0,0,1296,720,gradient(c,0,0,400,720,'#0c6aa0','#19bfc0','#096499'))
  for(let i=0;i<300;i++){
    const x=i*281%1296,y=i*i*43%719
    line(c,[[x,y],[x+10,y-3],[x+20,y],[x+30,y-3]],'#adfff951',2+i%3)
  }
  for(const [x,y,s] of [[28,30,1.4],[910,698,1.2],[1257,40,1.8],[28,710,1.5]]){
    disc(c,x,y,103*s,'#acffdc55')
    disc(c,x,y,88*s,'#fff1bd')
    disc(c,x,y,78*s,'#ffcd79')
    palm(c,x,y,s)
    palm(c,x+52,y-45,.59)
  }
}
function flag(c,x,y){
  disc(c,x,y,22,cream)
  disc(c,x,y,18,navy)
  line(c,[[x,y],[x+43,y-23]],'#10483d55',6)
  line(c,[[x,y],[x,y-90]],navy,8)
  line(c,[[x,y],[x,y-90]],cream,4)
  poly(c,[[x,y-90],[x+57,y-72],[x,y-53]],coral,cream,3)
  disc(c,x,y-92,5,gold)
}
function ball(c,x,y,r,color){
  disc(c,x+2,y+4,r+1,'#042e3266')
  disc(c,x,y,r+2,navy)
  disc(c,x,y,r,color)
  disc(c,x-r*.27,y-r*.32,r*.38,'#fffc')
}
export function cover(c){
  sea(c)
  poly(c,[[0,105],[512,8],[512,144],[0,144]],'#38ab72',cream,8)
  flag(c,436,116)
  ball(c,86,96,36,'#fbf4da')
  palm(c,14,12,.86)
}
function arrows(c,[x,y,w,h],jump){
  round(c,x,y,w,h,6,jump?'#ffae40':'#147e6866',jump?cream:'#94efae',3)
  if(jump){
    for(let i=0;i<5;i++)line(c,[[x+11,y+9+i*34],[x+31,y+21+i*34],[x+11,y+33+i*34]],cream,7)
  }else{
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      const u=x+32+i*54,v=y+30+j*47
      line(c,[[u-13,v+5],[u,v-6],[u+13,v+5]],'#aff6a0',6)
    }
  }
}
function island(c,h){
  c.lineJoin='round'
  c.lineCap='round'
  sea(c)
  for(const [dy,w,color] of [[7,77,'#b0ffe84a'],[8,57,'#ecffde'],[7,51,'#eab86c'],[13,29,'#704230'],[0,32,'#98502f'],[0,25,'#ffaf5d'],[0,17,'#ffe7a6']]){
    poly(c,h.edge.map(([x,y])=>[x,y+dy]),null,color,w)
  }
  poly(c,h.edge,'#38ae70','#116854',6)
  c.save()
  c.clip()
  for(let x=-740;x<920;x+=114)line(c,[[x,720],[x+720,0]],'#c4f86a25',57)
  poly(c,h.edge,null,'#054d463b',32)
  for(let i=1;i<850;i++)box(c,i*439%920,i*i*71%717,3,2,'#deff903d')
  if(h.lake){
    poly(c,h.lake,'#1586ac','#f5f5b9',11)
    poly(c,h.lake,null,'#47d6d1',6)
    c.save()
    c.clip()
    for(let i=0;i<230;i++){
      const x=i*157%890,y=i*67%700
      line(c,[[x,y],[x+10,y-4],[x+20,y]],'#91ffed99',3)
    }
    c.restore()
  }
  for(const [x,y,w,k] of h.sand||[]){
    c.save()
    c.translate(x,y)
    c.scale(w/100,k/100)
    disc(c,0,0,104,'#217b54')
    disc(c,0,3,100,'#ffedac')
    disc(c,0,5,91,'#efbf68')
    for(let i=1;i<92;i++)disc(c,Math.sin(i)*i,Math.cos(i)*i,2+i%3,'#ffe094')
    c.restore()
  }
  if(h.slope)arrows(c,h.slope,false)
  if(h.ramp)arrows(c,h.ramp,true)
  for(const [x,y,r] of h.rocks||[]){
    disc(c,x+5,y+10,r,'#063c4055')
    disc(c,x,y,r,navy)
    disc(c,x,y,r-5,coral)
    ring(c,x,y,r-12,5,cream)
    disc(c,x,y,r*.57,'#c03149')
    disc(c,x,y-5,r*.54,'#fff1bd')
    disc(c,x-7,y-12,r*.23,'#fff')
  }
  h.tunnel?.forEach(([x,y],i)=>{
    disc(c,x,y,45,navy)
    for(let j=0;j<16;j++){
      const a=j*Math.PI/8
      disc(c,x+Math.cos(a)*42,y+Math.sin(a)*42,9,i?'#e4a6fb':gold)
    }
    for(let j=0;j<3;j++)ring(c,x,y-5+j*3,29-7*j,3,i?'#925eb5':'#be803d')
  })
  const [x,y]=h.tee
  ring(c,x,y,30,3,'#fffbd4aa')
  disc(c,x,y,5,cream)
  c.restore()
  flag(c,...h.cup)
}
let cached,background
function green(c,g,now){
  const h=course[g.index]
  if(cached!==h){
    background=document.createElement('canvas')
    background.width=1296
    background.height=720
    island(background.getContext('2d'),h)
    cached=h
  }
  c.drawImage(background,0,0,1296,720)
  if(h.gate){
    const y=gateY(now)
    line(c,[[475,240],[475,480]],'#00534488',5)
    round(c,464,y-64,22,128,11,coral,navy,4)
    for(let j=-2;j<=2;j++)line(c,[[468,y+j*20+5],[482,y+j*20-5]],cream,6)
  }
  const p=g.team[g.current],color=seatColor(p.id)
  for(const q of g.team)if(q!==p&&!q.done&&q.n)ball(c,q.x,q.y,9,seatColor(q.id))
  if(g.phase==='aim'){
    ring(c,p.x,p.y,21,4,cream)
    ring(c,p.x,p.y,26,4,color)
    if(g.aim){
      const b=launch(p,g.aim.a,g.aim.power,now)
      let length=0,next=34
      while(length<360){
        const {x,y}=b
        if(step(b,g.index)||b.warp)break
        length+=Math.hypot(b.x-x,b.y-y)
        if(length>=next){
          disc(c,b.x,b.y,4,next>300?gold:cream)
          next+=16
        }
      }
      c.save()
      c.translate(p.x,p.y)
      c.rotate(g.aim.a)
      poly(c,[[21,-9],[39,0],[21,9]],gold,navy,2)
      const u=-22-g.aim.power*42
      round(c,u-5,-24,10,48,4,cream,navy,3)
      c.restore()
    }
  }
  if(g.phase==='roll'){
    g.trail.forEach(([x,y],i)=>disc(c,x,y,2+i*.55,'#fff9'))
    if(p.z)disc(c,p.x,p.y,12,'#05364c88')
  }
  if(!p.done)ball(c,p.x,p.y-(p.z||0),12+(p.z||0)/8,color)
  if(g.phase==='pause'&&(g.splash||p.done&&p.n===1)){
    const [x,y]=g.splash||h.cup,t=(now-g.since)/1500
    for(let i=0;i<65;i++){
      const k=(g.splash?100:260)*t*(1+i%5/4)
      disc(c,x+Math.cos(i*7)*k,y+Math.sin(i*7)*k+180*t*t-130*t,6,g.splash?cream:seatColor(i))
    }
  }
}
function sunset(c,x,y){
  c.save()
  c.translate(x,y)
  disc(c,0,-38,56,'#ff9366')
  disc(c,0,-38,45,gold)
  for(let i=0;i<6;i++)box(c,-62,-32+i*8,124,2+i,navy)
  poly(c,[[-127,0],[-87,-38],[-61,-19],[-31,-35],[16,0]],'#168078')
  poly(c,[[-88,0],[-41,-25],[-12,-15],[30,-39],[106,0]],'#0e575d')
  line(c,[[-135,0],[134,0]],mint,3)
  for(let i=0;i<4;i++)line(c,[[-67+i*18,9+i*8],[74-i*20,9+i*8]],i%2?gold:'#328d8a',3)
  poly(c,[[53,-10],[90,-68],[90,-10]],cream)
  poly(c,[[95,-51],[113,-10],[95,-10]],coral)
  poly(c,[[44,-7],[123,-7],[112,0],[57,0]],gold)
  for(const [u,v] of [[-92,-75],[-65,-91],[72,-81]])line(c,[[u-8,v-4],[u,v],[u+9,v-5]],cream,3)
  c.restore()
}
function board(c,g){
  const h=course[g.index],p=g.team[g.current],x=1119
  box(c,942,0,354,720,gradient(c,0,0,0,720,'#06465a','#072639'))
  box(c,942,0,6,720,gold)
  text(c,'CORAL KEY',x,45,29,{color:mint})
  text(c,h.name,x,99,44,{face:'serif',max:310})
  text(c,'Hole '+(g.index+1)+' / '+g.holes+'    ·    Par '+h.par,x,142,28,{color:gold})
  line(c,[[969,166],[1270,166]],'#579794',2)
  text(c,'Player',972,204,26,{color:mint,align:'left'})
  text(c,'Hole   All',1217,204,26,{color:mint})
  g.team.forEach((q,i)=>{
    const y=241+i*50,color=seatColor(q.id)
    if(p===q)round(c,958,y-22,324,44,12,'#ffffff1a',color,2)
    disc(c,977,y,8,color)
    text(c,q.name,993,y+9,26,{color,align:'left',max:154})
    if(q.done)ring(c,1181,y,19,2,mint)
    text(c,q.n,1181,y+9,26)
    text(c,q.n+q.total,1250,y+9,26)
  })
  if(g.team.length<=3)sunset(c,x,463)
  const power=g.aim?.power||0
  text(c,g.phase==='aim'?p.name+' · Putt '+(p.n+1):p.name,x,557,30,{color:seatColor(p.id),max:307})
  text(c,g.phase==='aim'?'Power  '+Math.round(power*100)+'%':g.phase==='roll'?'Rolling…':g.note,x,601,34,{color:gold})
  for(let i=0;i<20;i++)round(c,971+i*15,619,12,18,3,i<power*20?i>16?coral:gold:'#38707b')
  text(c,h.hint,x,685,26,{max:310})
}
function card(c,g,now){
  sea(c)
  const final=g.phase==='results',holes=course.slice(0,g.holes)
  const ranking=[...g.team].sort((a,b)=>a.total-b.total)
  round(c,78,39,1140,642,32,navy,cream,5)
  text(c,final?'CORAL KEY    /    FINAL SCORE':'CORAL KEY    /    HOLE '+(g.index+1),648,91,28,{color:mint})
  text(c,g.status,648,151,48,{face:'serif',max:940})
  const step=672/g.holes
  function row(y,name,values,total,color){
    text(c,name,137,y,30,{align:'left',color,max:250})
    values.forEach((v,i)=>text(c,v,402+step*(i+.5),y,30,{color}))
    text(c,total,1135,y,30,{color})
  }
  row(208,'Hole',holes.map((_,i)=>i+1),'All',mint)
  row(259,'Par',holes.map(h=>h.par),holes.reduce((s,h)=>s+h.par,0),gold)
  ranking.forEach((p,j)=>{
    const y=311+j*55
    if(j%2===0)round(c,110,y-36,1075,51,8,'#ffffff10')
    p.scores.forEach((n,i)=>{
      if(n<holes[i].par)ring(c,402+step*(i+.5),y-10,22,3,gold)
    })
    row(y,p.name,p.scores,p.total,seatColor(p.id))
  })
  if(g.team.length<=3){
    sunset(c,648,546)
    for(const x of [255,1041]){
      line(c,[[x-90,537],[x+90,537]],'#24757b',3)
      disc(c,x,537,7,gold)
    }
  }
  text(c,final?'Gold ring · Under par':'Tee off in '+Math.max(1,Math.ceil((4200-now+g.since)/1000)),648,649,27,{color:gold})
  palm(c,93,87,1.3)
  palm(c,1200,652,1.15)
}
export function paint(c,{game:g,now}){
  c.lineJoin='round'
  c.lineCap='round'
  if(['card','results'].includes(g.phase))return card(c,g,now)
  green(c,g,now)
  board(c,g)
}
