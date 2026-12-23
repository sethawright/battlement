import {box,disc,ring,poly,line,round,text,gradient,cream,gold,palette} from '../../kit/draw.js'

const night='#10112e',mint='#66ffcf',rose='#ff8c98',mist='#c0cafb'
function oval(c,x,y,w,h,color){
  c.beginPath()
  c.ellipse(x,y,w,h,0,0,Math.PI*2)
  c.fillStyle=color
  c.fill()
}
function woods(c,w,h){
  box(c,0,0,w,h,gradient(c,0,0,0,h,night,'#343370','#be5e82'))
  for(let i=1;i<210;i++){
    const x=(i*2317%997)/997*w,y=(i*i*371%991)/991*h
    disc(c,x,y,i%3+.6,'#fff6d788')
    if(i%13===0)box(c,x-6,y-1,12,2,cream)
  }
  for(let j=0;j<3;j++){
    const color=['#443360','#28224e','#151634'][j]
    for(let x=-30;x<w+60;x+=23){
      const y=h*(.71+j*.09-.17*Math.cos(x/w*6.28))+(x*x%57)
      for(let k=0;k<4;k++)poly(c,[[x,y+k*22],[x-20-k*5,y+69+k*23],[x+20+k*5,y+69+k*23]],color)
      box(c,x-16,y+130,33,h,color)
    }
  }
}
export function moth(c,x,y,s,color,beat){
  c.save()
  c.translate(x,y)
  c.scale(s,s)
  for(const side of [-1,1]){
    c.save()
    c.scale(side*(.92+.08*Math.sin(beat)),1)
    line(c,[[3,-11],[10,-27],[17,-31]],gold,3)
    disc(c,17,-31,3,cream)
    oval(c,18,12,16,18,night)
    oval(c,18,12,13,15,color)
    disc(c,21,18,6,night)
    c.beginPath()
    c.moveTo(0,0)
    c.bezierCurveTo(18,-25,65,-43,51,-9)
    c.bezierCurveTo(44,16,18,17,0,6)
    c.closePath()
    c.fillStyle=color
    c.fill()
    c.strokeStyle=night
    c.lineWidth=3
    c.stroke()
    disc(c,34,-7,10,night)
    disc(c,35,-8,5,cream)
    line(c,[[11,4],[21,-5],[26,4]],night,3)
    c.restore()
  }
  oval(c,0,6,9,20,night)
  disc(c,0,-8,11,night)
  for(const dx of [-5,5])disc(c,dx,-9,2.7,cream)
  for(let i=0;i<3;i++)box(c,-5,4+i*6,10,3,gold)
  c.restore()
}
function lantern(c,x,y,s,shade){
  c.save()
  c.translate(x,y)
  c.scale(s,s)
  const lit=shade===mint,dark=shade===rose
  const glow=c.createRadialGradient(0,0,3,0,0,128)
  glow.addColorStop(0,shade)
  glow.addColorStop(1,shade+'00')
  disc(c,0,0,128,glow)
  ring(c,0,-65,17,5,gold)
  line(c,[[0,60],[0,95]],gold,5)
  poly(c,[[0,78],[10,104],[-10,104]],rose)
  oval(c,0,0,71,69,gradient(c,-70,0,70,0,dark?'#772450':lit?'#109693':'#e45436',shade,dark?'#772450':lit?'#109693':'#e45436'))
  for(let i=-4;i<=4;i++){
    const w=70*Math.sqrt(1-(i*13/69)**2)
    line(c,[[-w,i*13],[w,i*13]],'#50163455',3)
  }
  for(const dy of [-64,64])round(c,-35,dy-7,70,14,5,night,gold,3)
  poly(c,[[0,-45],[12,-12],[35,0],[12,12],[0,45],[-12,12],[-35,0],[-12,-12]],cream)
  if(dark)disc(c,0,0,23,night)
  c.restore()
}
export function cover(c){
  woods(c,512,144)
  lantern(c,446,68,.76,gold)
  moth(c,63,76,1.28,mint,2)
}
function label(c,str,x,y,color=cream,max=420,size=26){
  text(c,str,x,y,size,{color,max})
}
function track(c,g,n){
  box(c,0,0,1296,92,'#0b1025ef')
  label(c,'Moonwick Moths',164,39,gold,305,32)
  label(c,g.roles?'Festival over':g.sootCount+' Soot in hiding',164,74,mist)
  for(let i=0;i<5;i++){
    const x=408+i*119,l=g.lamps[i],active=i===g.round
    if(i<4)line(c,[[x,31],[x+119,31]],'#46497b',4)
    if(active)ring(c,x,31,27,3,gold)
    disc(c,x,31,22,l?l.lit?mint:rose:active?gold:'#3b4067')
    label(c,l?l.lit?'✦':'×':g.sizes[i],x,40,l||active?night:cream)
    label(c,l?l.fumes===null?'Lost':l.fumes+' soot':i===3&&n>=7?'2 soot':'L'+(i+1),x,83,active?gold:mist,112)
  }
  label(c,'Glow '+g.lit+'   •   '+g.dark+' Soot',1120,40,cream,320,32)
  label(c,'Grounded  '+g.rejects+' / 4',1120,75,g.rejects>=3?rose:mist)
}
// A wide orbit with extra room for names along the top and bottom.
function seat(i,n){
  const a=(i-(n%2?0:.5))*Math.PI*2/n
  return [648+516*Math.sin(a),362-216*Math.cos(a)]
}
function badge(c,p,i,n,g,now){
  const [x,y]=seat(i,n),picked=g.team.includes(p.id),lead=g.lead===p.id
  const role=g.roles?.[p.id],vote=g.phase==='roll',yes=g.log.at(-1)?.yes.includes(p.id)
  const color=role?role==='Soot'?rose:mint:palette[i]
  if(picked&&!role)ring(c,x,y,41,5,mint)
  if(lead&&!role&&!vote){
    poly(c,[[x-83,y+12],[x-92,y-18],[x-76,y-8],[x-67,y-25],[x-57,y-8],[x-43,y-18],[x-51,y+12]],gold,night,2)
  }
  if(vote||role){
    const tint=role?color:yes?mint:rose
    round(c,x-58,y-19,116,38,18,tint,night,3)
    label(c,role||(yes?'YES':'NO'),x,y+9,night,105)
  }else moth(c,x,y+3*Math.sin(now/550+i),.91,color,now/270+i)
  round(c,x-111,y+29,222,38,18,night,picked&&!role?mint:'#57568c',2)
  label(c,i+1,x-87,y+57,color,32)
  label(c,p.name,x+19,y+57,cream,167)
}
function ribbon(c,g,players,now){
  box(c,0,634,1296,86,night)
  const back=['pick','talk'].includes(g.phase)?Math.floor((now-g.since)/4800)%Math.max(1,g.log.length):0
  const entry=g.log.at(-1-back)
  if(!entry){
    label(c,'Gold crown leads     •     Mint rings fly     •     First to three lanterns wins',648,688,cream,1200,30)
    return
  }
  label(c,'Poll '+(g.log.length-back)+'  •  L'+(entry.round+1),139,672,gold,245)
  label(c,'Mint rim = flight',139,704,mist,245)
  players.forEach(({id},i)=>{
    const x=275+(i+.5)*995/players.length,yes=entry.yes.includes(id)
    round(c,x-44,644,88,65,14,'#232448',entry.team.includes(id)?mint:'#393961',3)
    label(c,i+1,x,671,palette[i])
    label(c,yes?'Yes':'No',x,701,yes?mint:rose)
  })
}
function detail(g,players){
  const name=players.find(p=>p.id===g.lead).name
  const l=g.lamps.at(-1),poll=g.log.at(-1)
  switch(g.phase){
    case 'pick':return name+'  ·  '+g.team.length+' / '+g.sizes[g.round]
    case 'talk':return name+' leads  ·  '+(g.seconds===null?'Open floor':g.seconds+'s')
    case 'vote':return 'Everyone votes  ·  Ties ground'
    case 'roll':return poll.yes.length+' yes  ·  '+(players.length-poll.yes.length)+' no'
    case 'fly':return g.need+' soot to darken  ·  Flight only'
    case 'spin':return 'No peeking, little moths'
    case 'light':return l.fumes===null?'Four flights grounded':(g.team.length-l.fumes)+' glow  ·  '+l.fumes+' soot'
    default:return 'Glow '+g.lit+'  ·  '+g.dark+' Soot'
  }
}
export function paint(c,{game:g,players,now}){
  woods(c,1296,720)
  oval(c,648,362,517,216,'#111639ac')
  c.beginPath()
  c.ellipse(648,362,517,216,0,0,Math.PI*2)
  c.strokeStyle='#ffda8d66'
  c.lineWidth=3
  c.stroke()
  const spin=g.phase==='spin',age=now-g.since
  const shade=g.phase==='light'||g.roles?(g.roles?g.lit===3:g.lamps.at(-1).lit)?mint:rose:gold
  lantern(c,648,307+5*Math.sin(now/530),spin?.66+.1*Math.sin(age/93):.73,shade)
  for(let i=0;i<14;i++){
    const a=i*2.4+now/1800+(spin?age/123:0)
    disc(c,648+Math.cos(a)*(100+i*5),305+Math.sin(a)*63,i%4+1,shade)
  }
  label(c,g.status,648,433,shade,476,44)
  label(c,detail(g,players),648,472,cream,480,28)
  track(c,g,players.length)
  players.forEach((p,i)=>badge(c,p,i,players.length,g,now))
  ribbon(c,g,players,now)
}
