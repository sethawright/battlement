import {box,disc,ring,poly,line,round,gradient,text} from '../../kit/draw.js'

const dark='#091d35',snow='#edfbff',aqua='#80efdf'
const colors=['#ff7563','#ffd355','#49efbf']
const pick=(c,s,x,y,size,color=snow,max=660)=>text(c,s,x,y,size,{align:'left',color,max})

function sky(c){
  box(c,0,0,1296,720,gradient(c,0,0,0,520,'#07152e','#154666','#42bbbf','#ffc596'))
  for(let i=0;i<150;i++)disc(c,(i*2797)%1296,(i*i*177)%395,i%4*.5+.5,'#fff9')
  for(let i=0;i<90;i++){
    const x=310+i*11,y=130+Math.sin(i*.08)*56+Math.sin(i*.17)*19
    poly(c,[[x,y],[x+12,y+3],[x+130,y-210],[x+114,y-210]],gradient(c,x,y,x+110,y-194,'#68f3be55','#64fbdf00'))
  }
  disc(c,714,202,52,'#fff6db')
  for(let i=-1;i<12;i++){
    const x=i*132,y=290+Math.sin(i*24)*70
    poly(c,[[x-222,490],[x,y],[x+229,490]],'#275072')
    poly(c,[[x,y],[x+229,490],[x+55,420]],'#5684a5')
    poly(c,[[x-83,y+75],[x,y],[x+105,y+92],[x+42,y+56],[x+58,y+92],[x-8,y+26],[x-44,y+71],[x-36,y+46]],'#b3e6ed')
  }
  for(let i=0;i<90;i++){
    const x=i*15,h=48+34*Math.sin(i*7)+45*Math.cos(i*.14)**2
    for(let j=0;j<3;j++)poly(c,[[x-h*.19,475-j*h*.2],[x,475-h*(.62+j*.2)],[x+h*.19,475-j*h*.2]],'#0c3049')
  }
  box(c,0,0,825,480,gradient(c,0,0,818,0,'#071a31','#081e36e8','#091d3500'))
  box(c,0,467,1296,253,dark)
}

function house(c,x,y,r){
  for(const [k,color] of [[1,'#2576bd'],[.67,snow],[.34,'#de4160'],[.09,snow]])disc(c,x,y,r*k,color)
  for(const k of [.67,1])ring(c,x,y,r*k,1,'#11487088')
}

function stone(c,x,y,r,side,angle=0){
  const color=colors[side]
  disc(c,x+1,y+r*.16,r,'#10253760')
  disc(c,x,y,r,dark)
  disc(c,x,y,r*.92,gradient(c,x-r,y-r,x+r,y+r,snow,'#8396a7','#162942'))
  disc(c,x,y,r*.74,color)
  ring(c,x,y,r*.69,r*.06,'#fff7')
  c.save()
  c.translate(x,y)
  c.rotate(angle-.6)
  round(c,-r*.64,-r*.13,r*1.28,r*.44,r*.19,'#101b38aa')
  round(c,-r*.64,-r*.25,r*1.28,r*.4,r*.19,color,dark,r*.06)
  line(c,[[-r*.46,-r*.16],[r*.42,-r*.16]],'#fff9',r*.09)
  c.restore()
}

function broom(c,x,y,k,side){
  c.save()
  c.translate(x,y)
  c.scale(k,k)
  c.rotate(-.24)
  round(c,-4,-82,8,82,4,dark)
  box(c,-2,-74,4,50,colors[side])
  round(c,-10,-19,20,38,6,dark)
  box(c,-7,-15,14,30,colors[side])
  for(let i=-12;i<15;i+=5)box(c,2,i,5,2,dark)
  c.restore()
}

function rink(c){
  round(c,18,478,1260,225,22,'#416181','#88c6df',3)
  round(c,24,484,1248,208,18,gradient(c,0,484,0,692,'#a7d6e8','#e9fbff','#bfe2f3'))
  for(let i=0;i<135;i++){
    const x=52+i*8,y=492+(i*73)%190
    line(c,[[x,y],[x+112,y-6]],'#fff5',1)
  }
  for(const x of [139,1157]){
    house(c,x,588,76)
    box(c,x-1,485,2,206,'#24476b66')
    box(c,x+(x<648?-77:75),485,2,206,'#24476b88')
  }
  for(const x of [397,899])box(c,x-3,485,6,206,'#ce3c57')
  box(c,25,587,1246,2,'#24476b66')
  for(let x=572;x<=710;x+=36)line(c,[[x,548],[x+13,559],[x,570]],'#77afc5',7)
  disc(c,1046,237,232,dark)
  ring(c,1046,237,226,4,aqua)
  disc(c,1046,237,218,'#ccebf6')
  house(c,1046,237,181)
  for(const [x,y] of [[218,0],[0,218]])line(c,[[1046-x,237-y],[1046+x,237+y]],'#143d6377',2)
  box(c,1227,118,2,238,'#24476b88')
}

let background
export function paint(c,{game:g,players,now}){
  if(!background){
    background=document.createElement('canvas')
    background.width=1296
    background.height=720
    const bg=background.getContext('2d')
    sky(bg)
    rink(bg)
  }
  c.drawImage(background,0,0,1296,720)
  const name=id=>players.find(p=>p.id===id).name
  const final=g.phase==='results',done=final||g.phase==='end'
  const color=colors[g.side]
  pick(c,final?'FINAL':g.end>g.ends?'EXTRA END':'END  '+g.end+' / '+g.ends,40,52,32,aqua)
  pick(c,'Hammer  ·  '+g.sides[g.hammer].name,296,51,26,snow,380)
  g.sides.forEach((team,i)=>{
    const y=108+i*73
    stone(c,66,y,25,i)
    team.members.forEach((id,j)=>pick(c,name(id),110,y+10+(team.members.length>1?j*31-16:0),28,
      id===g.turn&&!done?colors[i]:snow,300))
    text(c,team.score,464,y+16,48,{color:colors[i]})
    for(let j=0;j<4;j++){
      const x=528+j*34
      if(j<g.used[i])ring(c,x,y,9,2,'#efffff66')
      else disc(c,x,y,10,colors[i])
    }
  })
  const y=g.sides.length===3?335:301
  pick(c,final?g.status:g.phase==='end'?'End complete':name(g.turn)+(g.phase==='aim'?' aims':g.phase==='slide'?' throws':' threw'),40,y,48,done?snow:color,694)
  pick(c,g.phase==='aim'?('Curl '+(g.spin===1?'right':'left')+'   ·   Stone '+(1+Math.floor(g.index/g.sides.length))+' of 4'):
    g.sweeping?'Sweeping':g.note,42,y+46,30,snow,684)
  const count=g.count
  pick(c,count.points?g.sides[count.side].name+'  ·  '+count.points+' counting':'No stones counting',42,448,28,count.points?colors[count.side]:aqua,610)
  for(const zoom of [false,true]){
    const scale=zoom?99:31.8
    const px=x=>zoom?1046+(x-28)*scale:1157+(x-28)*scale
    const py=y=>zoom?237+y*scale:588+y*43.4
    if(zoom){
      c.save()
      c.beginPath()
      c.arc(1046,237,218,0,Math.PI*2)
      c.clip()
    }
    for(const [x,y] of g.guide)disc(c,px(x),py(y),zoom?4:3,'#092949a8')
    if(zoom&&g.guide.length){
      const [x,y]=g.guide.at(-1)
      ring(c,px(x),py(y),14,4,dark)
      ring(c,px(x),py(y),10,4,color)
    }
    const leaders=zoom?g.stones.filter(s=>s.side===count.side)
      .sort((a,b)=>Math.hypot(a.x-28,a.y)-Math.hypot(b.x-28,b.y)).slice(0,count.points):[]
    for(const s of leaders){
      ring(c,px(s.x),py(s.y),18,5,dark)
      ring(c,px(s.x),py(s.y),18,2,snow)
    }
    for(const s of g.stones){
      const x=px(s.x),y=py(s.y)
      if(s.live&&!zoom&&g.canSweep){
        for(const k of [-1,1])broom(c,x+34+k*12,y+(g.sweeping?Math.sin(now/44)*22:k*27),k*.78,g.side)
      }
      stone(c,x,y,zoom?14:7,s.side,s.angle)
    }
    if(zoom)c.restore()
    else if(g.phase==='aim'){
      stone(c,px(0),588,11,g.side)
      broom(c,212,543,.85,g.side)
      broom(c,212,633,-.85,g.side)
    }
  }
}

export function cover(c){
  c.save()
  c.scale(.4,.4)
  sky(c)
  house(c,1130,182,215)
  stone(c,1080,140,67,1)
  stone(c,159,180,126,0)
  broom(c,310,251,2,1)
  c.restore()
}
