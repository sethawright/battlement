import {box,round,disc,ring,line,poly,text,gradient,seatColor,cream,gold,clamp} from '../../kit/draw.js'
import {weapons} from './game.js'

const ink='#171932'
const worlds=[
  ['#553881','#ff936c','#ffe3a1','#d57979','#9a5168','#582c49','#ac5251','#f38b50','#ffdc89'],
  ['#234584','#8adaef','#fff4e1','#83b6dc','#5584b7','#203658','#365b91','#7bcef5','#f2ffff'],
  ['#137998','#7ddacc','#fff3ac','#78ba98','#409987','#243744','#555047','#77ad47','#d3f474']
]
function scenery(c,w){
  const [top,mid,low,far,near]=worlds[w]
  box(c,-12,0,1320,720,gradient(c,0,50,0,510,top,mid,low))
  const sun=w===1?328:936
  for(const r of [116,88,65])disc(c,sun,211,r,r===65?'#fff6bf':'#fff8cc26')
  for(let i=0;i<67;i++){
    const x=i*2791%1296,y=92+i*i*67%207
    disc(c,x,y,1+i%3,'#fffeeaa0')
    if(i%9===1){
      for(let j=0;j<4;j++)round(c,x+j*28-60,y-[7,21,14,4][j],50,[14,28,21,11][j],7,'#fff7dc59')
    }
  }
  for(let layer=0;layer<2;layer++){
    const color=layer?near:far
    for(let i=-2;i<12;i++){
      const x=i*151+layer*70,y=279+layer*104+Math.sin(7*i+layer)*57
      if(w===0){
        poly(c,[[x-137,610],[x-48,y+88],[x-39,y],[x+36,y],[x+48,y+92],[x+140,610]],color)
        box(c,x-39,y,75,9,'#ffd49b65')
        poly(c,[[x+17,y+9],[x+36,y+9],[x+48,y+92],[x+120,560],[x+10,560]],'#612d6033')
        box(c,x-42,y+46,82,7,'#ffc08a42')
      }else if(w===1){
        poly(c,[[x-214,588],[x,y-52],[x+233,588]],color)
        poly(c,[[x,y-52],[x+233,588],[x+43,588]],'#2c529440')
        poly(c,[[x-54,y+39],[x,y-52],[x+58,y+39],[x+17,y+20],[x+7,y+43],[x-16,y+13]],'#ebffff')
      }else{
        round(c,x-110,y,233,438,116,color)
        disc(c,x-53,y+65,16,'#fffec633')
      }
    }
  }
  const forest=['#914765','#496799','#367975'][w]
  const hills=Array.from({length:33},(_,i)=>[(i-1)*45,468+Math.sin((i-1)*.4)*58])
  poly(c,[...hills,[1320,720],[-20,720]],forest)
  for(let i=0;i<31;i++){
    const x=i*45,y=400+Math.sin(i*.4)*58+31*Math.cos(i*3),color=forest
    box(c,x,y,10,130,color)
    if(w===0){
      round(c,x-16,y+10,12,32,6,color)
      box(c,x-10,y+33,10,9,color)
    }else if(w===1){
      for(let j=0;j<3;j++)poly(c,[[x-28,y+j*20],[x+5,y+j*20-57],[x+38,y+j*20]],color)
    }else{
      disc(c,x+5,y,30,color)
      disc(c,x-8,y-10,8,'#dbffb467')
    }
  }
}

function terrain(c,g){
  const [base,soil,edge,cap]=worlds[g.world].slice(5)
  const points=Array.from(g.land,(v,i)=>[i*6,v.charCodeAt(0)])
  points.unshift([-12,points[0][1]])
  points.push([1308,points.at(-1)[1]])
  for(const [offset,color] of [[0,ink],[3,cap],[11,edge],[26,soil],[95,base]]){
    const path=points.map(([x,y])=>[x,y+offset+(offset>11?offset*.14*Math.sin(x/28):0)])
    poly(c,[...path,[1310,720],[-12,720]],color)
  }
  for(let i=0;i<175;i++){
    const x=i*127%1296,y=points[Math.round(x/6)+1][1]+36+i*i*17%264
    if(y>655)continue
    round(c,x,y,6+i%15,5+i%6,3,i%2?'#130f303d':'#fff5d62a')
  }
}

export function tank(c,p){
  const color=seatColor(p.id)
  c.save()
  c.translate(p.x,p.y)
  round(c,-32,-7,64,11,5,'#14112e55')
  round(c,-29,-17,58,19,10,ink)
  for(let i=-2;i<=2;i++){
    disc(c,i*10,-7,4.4,'#788397')
    disc(c,i*10,-7,2,ink)
  }
  round(c,-31,-25,62,14,6,color,ink,4)
  box(c,-26,-22,51,3,'#ffffff99')
  c.save()
  c.translate(0,-27)
  c.rotate(-p.angle*Math.PI/180)
  round(c,0,-5,39,10,4,color,ink,4)
  round(c,32,-8,11,16,3,cream,ink,4)
  c.restore()
  round(c,-18,-42,36,24,10,color,ink,4)
  round(c,-12,-38,20,4,2,'#ffffffaa')
  round(c,-11,-32,22,9,4,ink)
  for(const x of [-5,5])disc(c,x,-28,2.4,cream)
  c.restore()
}

function burst(c,x,y,r,t){
  if(t<0||t>=1)return
  c.save()
  c.globalAlpha=1-t*t
  for(let i=0;i<15;i++){
    const a=i*2.4,k=r*(.3+t)*(1+i%4*.24)
    disc(c,x+Math.cos(a)*k,y+Math.sin(a)*k+64*t*t,r*.064,i%2?gold:'#ff572f')
    const b=r*(.22+t*.55)
    disc(c,x+b*Math.cos(a),y+b*Math.sin(a)-56*t,r*(.23+i%3*.07)*(1-t),t>.44?'#42364c':'#f75026')
  }
  disc(c,x,y-20*t,r*.67*(1-t),gold)
  disc(c,x,y-20*t,r*.47*(1-t),'#fffbe3')
  ring(c,x,y,r*(.5+t),4*(1-t),'#fff6c3')
  c.restore()
}

function scores(c,g,end){
  box(c,0,0,1296,80,ink)
  const step=Math.min(386,1296/g.tanks.length)
  g.tanks.forEach((p,i)=>{
    const x=648+(i-(g.tanks.length-1)/2)*step,color=seatColor(p.id)
    const chosen=p.id===(end?g.winner:g.current)
    if(chosen){
      round(c,x-step/2+4,3,step-8,74,14,'#ffffff14',color,3)
      poly(c,[[x-13,77],[x,89],[x+13,77]],color)
    }
    text(c,p.name,x,32,28,{color:p.hp||end?color:'#9c9eb3',max:step-26})
    if(end)text(c,p.wins+' W  •  '+p.total+' DMG',x,65,26,{max:step-28})
    else{
      const width=step-111,left=x-step/2+17
      round(c,left,48,width,15,7,'#080b1c')
      if(p.hp)round(c,left,48,Math.max(5,width*p.hp/100),15,7,color)
      text(c,p.hp||'KO',left+width+34,65,26)
      if(p.wins)disc(c,left+width+70,55,9,gold)
    }
  })
}

function panel(c,g,p,end){
  const color=seatColor(p.id)
  box(c,0,651,1296,69,ink)
  box(c,0,651,1296,4,end?gold:color)
  if(end){
    text(c,['Copper Dusk','Snowglass Ridge','Moss Hollow'][g.world]+'   •   Round '+g.round,648,697,32)
    return
  }
  text(c,p.name,168,698,34,{color,max:294})
  text(c,g.phase==='impact'?g.status:weapons[g.weapon]+'    '+p.angle+'°    '+p.power+'%',525,698,32,{max:382})
  const dir=Math.sign(g.wind)
  text(c,'WIND '+Math.abs(g.wind),823,698,29,{color:gold})
  for(let i=0;i<5;i++){
    const x=972+(i-2)*22*dir
    line(c,[[x-8*dir,674],[x+4*dir,686],[x-8*dir,698]],i*2<Math.abs(g.wind)?gold:'#525268',7)
  }
  text(c,g.phase==='aim'?g.seconds+'s':'R'+g.round,1180,700,42,{color:g.phase==='aim'&&g.seconds<=5?'#ff7264':cream})
}

let backdrop,world
export function paint(c,{game:g,now}){
  const p=g.tanks.find(t=>t.id===g.current),end=g.winner!==undefined
  if(!backdrop||world!==g.world){
    backdrop=document.createElement('canvas')
    backdrop.width=1296
    backdrop.height=720
    world=g.world
    scenery(backdrop.getContext('2d'),world)
  }
  c.save()
  c.lineJoin=c.lineCap='round'
  c.drawImage(backdrop,0,0,1296,720)
  c.save()
  const age=now-(g.effects.at(-1)?.at??-1000)
  if(age<220)c.translate(Math.sin(now)*6,Math.cos(now*.72)*5)
  terrain(c,g)
  for(const t of g.tanks){
    const color=seatColor(t.id)
    if(!end)for(const [x,y] of t.trail){
      disc(c,x,y,5,'#15173270')
      disc(c,x,y,3.5,color)
    }
    if(!t.hp)continue
    tank(c,t)
    if(t===p&&!end&&g.phase==='aim'){
      const y=t.y-94
      poly(c,[[t.x-17,y],[t.x,y+20],[t.x+17,y]],color,ink,4)
      round(c,t.x-41,y-19,82,14,6,ink)
      round(c,t.x-38,y-16,.76*t.power,8,4,color)
    }
  }
  for(const [x,y] of g.shots){
    if(y<99)poly(c,[[x-13,114],[x,95],[x+13,114]],gold,ink,3)
    else{
      disc(c,x,y,13,ink)
      disc(c,x,y,9,gold)
      disc(c,x-3,y-3,4,cream)
    }
  }
  if(!end){
    for(const e of g.effects)burst(c,e.x,e.y,e.r,(now-e.at)/740)
    for(const hit of g.hits){
      const t=g.tanks.find(q=>q.id===hit.id),y=t.y-85-clamp(age/15,0,43)
      round(c,t.x-44,y-36,88,49,18,ink)
      text(c,'−'+hit.loss,t.x,y,34,{color:gold})
    }
  }
  c.restore()
  scores(c,g,end)
  panel(c,g,p,end)
  if(end){
    for(let i=0;i<93;i++){
      const x=i*151%1296,y=111+i*i*23%350
      poly(c,[[x,y],[x+8,y-3],[x+14,y+11],[x+6,y+14]],seatColor(i%6))
    }
    const winner=g.tanks.find(t=>t.id===g.winner)
    poly(c,[[169,140],[1127,140],[1082,208],[1127,276],[169,276],[214,208]],ink)
    text(c,g.status,648,215,61,{max:830,color:seatColor(winner.id)})
    text(c,winner.wins+(winner.wins===1?' win':' wins')+'  •  '+winner.total+' damage dealt',648,255,28)
  }
  c.restore()
}

export function cover(c){
  box(c,0,0,512,144,gradient(c,0,0,0,144,'#493382','#fe8260','#ffe29e'))
  disc(c,419,57,47,'#fff2b1')
  poly(c,[[0,100],[95,105],[245,150],[512,85],[512,144],[0,144]],'#662f52')
  for(const id of [0,1]){
    c.save()
    c.translate(id?454:58,id?106:111)
    c.scale(1.65,1.65)
    tank(c,{id,x:0,y:0,angle:id?145:34})
    c.restore()
  }
  burst(c,388,22,32,.24)
}
