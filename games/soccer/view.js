import {box,disc,ring,line,poly,text,seatColor,clamp} from '../../kit/draw.js'

const ink='#121835',white='#fffce7',gold='#ffdf50',kits=['#ff8535','#54e6ff'],shade=['#cf323c','#2852cd']
const teams=['SUN FOXES','SURF OWLS']
function pixels(c,rows,colors,x,y,s){
  rows.forEach((row,j)=>{
    for(let i=0;i<row.length;){
      let end=i+1
      while(row[end]===row[i])end++
      if(colors[row[i]])box(c,x+i*s,y+j*s,(end-i)*s,s,colors[row[i]])
      i=end
    }
  })
}
function crest(c,x,y,t,s){
  const rows=t?['kk.......kk','kbkkkkkkkbk','ktttttttttk','.ktkkkkktk.',
    'kkwwwtwwwkk','kwkkwwwkkwk','kwkkwgwkkwk','kbwwgggwwbk','.kbbbgbbbk.',
    '..ktttttk..','...kkkkk...']:
    ['kk.......kk','ktk.....ktk','ktwkkkkkwtk','kbwtttttwbk','.ktttgtttk.','.ktktttktk.',
      'kkwkwwwkwkk','.kwwkkkwwk.','..kbwkwbk..','...kwwwk...','....kkk....']
  pixels(c,rows,{k:ink,t:kits[t],b:shade[t],w:white,g:gold},x-5.5*s,y-5.5*s,s)
}
// Reuse each bounded animation pose. Repainting every pixel through the
// native canvas bridge for ten runners is expensive on older Apple TVs.
const sprites=new Map()
function player(c,i,x,y,face,pose,now){
  const stride=pose===1?Math.round(Math.sin(now/74+i)*2):0
  const key=[i,face,Math.min(pose,0),stride].join('/')
  if(!sprites.has(key)){
    const tile=document.createElement('canvas')
    tile.width=tile.height=128
    drawPlayer(tile.getContext('2d'),i,64,64,face,pose,stride)
    sprites.set(key,tile)
  }
  c.drawImage(sprites.get(key),x-64,y-64,128,128)
}
function drawPlayer(c,i,x,y,face,pose,stride){
  const t=+(i>=5),keeper=i%5===4
  const skin=['#ffbf80','#b66845','#ffd6a0','#db8252','#ffd3a3'][i%5]
  const colors={k:ink,h:['#58304a','#301d3d','#ffc536','#69313a','#421d32'][i%5],
    s:skin,t:keeper?'#f7ff60':kits[t],b:keeper?'#6e42a9':shade[t],w:white}
  c.save()
  c.translate(x,y)
  c.scale(face*3,3)
  if(pose<0){
    c.translate(0,-3)
    c.rotate(pose===-1?-1:1.45)
    c.translate(0,7)
  }
  for(const side of [-1,1]){
    const dx=side*(2+stride)
    box(c,dx-1,-5,3,5,ink)
    box(c,dx,-4,2,2,white)
    box(c,dx,-2,3,2,ink)
    box(c,dx,-2,2,1,colors.t)
  }
  const dy=Math.abs(stride)===2?-1:0
  for(const side of [-1,1]){
    const ax=side*(5-stride)
    box(c,ax-1,-10+dy,3,4,ink)
    box(c,ax,-9+dy,2,2,keeper?white:skin)
  }
  pixels(c,['...kkkkkk..','..khhhhhhk.','..khhhsssk.','.khhssssssk',
    '..khssksksk','..ksssksksk','...ksssssk.','..kkbwwbkk.',
    '.kttttttttk','.kbktwttkbk','..kbtwttk..','..kbbbbbk..','..kwwkwwk..','..kkkkkkk..'],colors,-5,-17+dy,1)
  c.restore()
}
function football(c,x,y,s){
  pixels(c,['..kkkkk..','.kwwwwwk.','kkwwwwwwk','kwwkkkwwk','kwwkkkwwk','kwwwkwwkk',
    'kbbwwwbbk','.kkbbbkk.','..kkkkk..'],{k:ink,w:'#fff',b:'#bed5ff'},x-s*4.5,y-s*4.5,s)
}
function grass(c){
  box(c,0,0,1296,720,ink)
  for(let i=0;i<14;i++)box(c,i*94,92,94,608,i%2?'#26ae68':'#20a160')
  for(let i=0;i<910;i++)box(c,(i*773)%1296,95+i*i*17%598,7,3,i%2?'#ffffff14':'#00564422')
  const chalk='#c3f5c9'
  c.strokeStyle=chalk
  c.lineWidth=4
  c.strokeRect(88,132,1120,540)
  line(c,[[648,132],[648,672]],chalk,4)
  ring(c,648,402,92,4,chalk)
  disc(c,648,402,6,chalk)
  for(const t of [0,1]){
    c.save()
    c.translate(t?1208:88,402)
    c.scale(t?-1:1,1)
    c.strokeStyle=chalk
    c.strokeRect(0,-175,170,350)
    c.strokeRect(0,-115,67,230)
    disc(c,116,0,5,chalk)
    c.beginPath()
    c.arc(116,0,82,-.84,.84)
    c.stroke()
    for(const y of [-270,270]){
      box(c,-7,y-31,5,33,white)
      poly(c,[[-2,y-32],[24,y-24],[-2,y-16]],gold)
    }
    box(c,-68,-110,68,202,'#09224599')
    for(let i=-68;i<0;i+=11)box(c,i,-110,2,202,'#b7fffc99')
    for(let i=-110;i<94;i+=11)box(c,-68,i,68,2,'#b7fffc99')
    line(c,[[-68,90],[-68,-110],[0,-110],[0,90],[-68,90]],white,6)
    poly(c,[[-68,-110],[0,-110],[0,-90],[-68,-90]],'#eaffff66')
    line(c,[[-68,90],[-52,102],[0,102],[0,90]],'#a4d6ed',4)
    box(c,-4,-91,8,180,kits[t])
    for(const post of [-90,90])disc(c,0,post,6,white)
    c.restore()
  }
  for(const y of [85,700]){
    box(c,0,y,1296,7,'#bfdce0')
    for(let i=0;i<36;i++)box(c,i*36,y+7,33,7,i%4<2?'#344269':'#536593')
  }
}
let pitch
function stadium(c,g,now){
  if(!pitch){
    pitch=document.createElement('canvas')
    pitch.width=1296
    pitch.height=720
    grass(pitch.getContext('2d'))
  }
  c.drawImage(pitch,0,0,1296,720)
  for(let i=0;i<120;i++){
    const x=i%60*22,y=43+Math.floor(i/60)*24-Math.round(Math.max(0,Math.sin(now/120+i*7))*(g.phase==='goal'?18:7))
    if(x>250&&x<1020)continue
    box(c,x,y,17,18,[kits[+(x>650)],white,shade[+(x>650)],gold][i*7%4])
    box(c,x+2,y-12,13,13,i%3?'#ffc18a':'#ba7055')
    box(c,x,y-15,15,6,'#49253d')
    box(c,x-3,y-4,5,12,white)
  }
  for(const x of [40,170,1090,1220]){
    const t=+(x>648),y=11+Math.round(5*Math.sin(now/165+x))
    box(c,x,y,4,39,white)
    for(let j=0;j<5;j++){
      const top=y+Math.round(3*Math.sin(now/115-j+x))
      box(c,x+4+j*8,top,8,18,kits[t])
      box(c,x+4+j*8,top+8,8,6,shade[t])
    }
  }
  box(c,257,0,782,84,ink)
  for(const t of [0,1]){
    const x=t?879:417
    box(c,x-154,74,308,7,kits[t])
    crest(c,x+(t?128:-128),38,t,5)
    text(c,teams[t],x+(t?9:-9),48,28,{color:kits[t],max:162})
    text(c,g.score[t],x+(t?-116:116),56,48,{max:56})
  }
  text(c,g.half===3?'GOLD':g.half===1?'1ST':'2ND',648,27,26,{color:gold,face:'mono'})
  text(c,Math.floor(g.seconds/60)+':'+String(g.seconds%60).padStart(2,'0'),648,65,39,{face:'mono'})
}
function banner(c,g,now){
  const result=g.phase==='results',goal=g.phase==='goal',win=result?g.winner:g.scored
  const title=result?teams[win]+' WIN!':goal?'GOAL!':g.phase==='break'?'HALF-TIME':g.half===3?'GOLDEN GOAL':'KICKOFF'
  if(goal||result)for(let i=0;i<135;i++){
    box(c,(i*179+Math.sin(i+now/330)*32+40)%1296,(i*79+now*.21)%720,9,i%2?7:16,[gold,white,...kits][i%4])
  }
  const y=375+(goal?Math.round(8*Math.sin(now/110)):0)
  poly(c,[[238,y-89],[1090,y-89],[1046,y+90],[194,y+90]],ink,gold,7)
  if(result||goal)for(const x of [336,960])crest(c,x,y,win,10)
  text(c,title,648,y+10,goal?104:67,{max:result?495:720,color:gold,face:'mono'})
  const sub=result?g.score.join(' – ')+'    ★  Match star · '+g.best:goal?g.scorer+' scores!':
    g.phase==='break'?'Catch your breath!':g.half===3?'Next goal wins':'Foxes attack right   •   Owls attack left'
  text(c,sub,648,y+61,32,{max:result||goal?488:680})
}
export function paint(c,{game:g,now,players}){
  stadium(c,g,now)
  const tags=[],live=g.phase==='play'
  const [bx,by,vx,vy]=g.ball,xBall=bx+88,yBall=by+124
  for(const [i,[u,v,f,id,pose]] of g.field.entries()){
    const x=u+88,y=v+132
    c.fillStyle='#08393677'
    c.beginPath()
    c.ellipse(x,y,23,8,0,0,7)
    c.fill()
    if(id!=null){
      ring(c,x,y-10,32,10,ink)
      ring(c,x,y-10,32,6,seatColor(id))
      if(live)tags.push({x,y,id})
    }
    player(c,i,x,y,f,pose,now)
  }
  if(live&&g.arrow){
    const [dx,dy,target]=g.arrow
    if(target>=0){
      const [x,y]=g.field[target]
      ring(c,x+88,y+122,40,4,gold)
    }
    const point=(ahead,side)=>[xBall+dx*ahead-dy*side,yBall+dy*ahead+dx*side]
    poly(c,[point(56,0),point(27,-15),point(33,0),point(27,15)],ink)
    poly(c,[point(50,0),point(32,-10),point(37,0),point(32,10)],target>=0?gold:white)
  }
  if(live){
    const occupied=[]
    for(const {x,y,id} of tags){
      const name=players.find(p=>p.id===id).name,w=Math.min(222,20+name.length*18),u=clamp(x,w/2+5,1291-w/2)
      const options=[-80,55,-120,95,-160,135,-200,175,-240,215,-280,255,-320,295,-360,335].map(d=>y+d)
      const valid=v=>v>103&&v<692&&!occupied.some(a=>Math.abs(a.u-u)<(a.w+w)/2+4&&Math.abs(a.v-v)<38)
      const v=options.find(v=>valid(v)&&!g.field.some(([a,b])=>Math.abs(a+88-u)<w/2+27&&Math.abs(b+110-v)<49)&&
        (Math.abs(xBall-u)>w/2+18||Math.abs(yBall-v)>36))??options.find(valid)
      occupied.push({u,v,w})
      const color=seatColor(id)
      if(Math.abs(v-y)>90)line(c,[[x,y+(v>y?26:-51)],[u,v]],color,3)
      box(c,u-w/2,v-17,w,34,ink)
      text(c,name,u,v+9,26,{color,max:w-10})
    }
  }
  if(Math.hypot(vx,vy)>6)line(c,[[xBall-vx*3,yBall-vy*3],[xBall,yBall]],'#fff6aeaa',10)
  disc(c,xBall,yBall+5,15,'#10342166')
  football(c,xBall,yBall,3)
  if(!live)banner(c,g,now)
}
export function cover(c){
  for(let i=0;i<9;i++)box(c,i*60,0,60,144,i%2?'#159e60':'#198756')
  ring(c,256,72,97,5,'#95e6af')
  line(c,[[256,0],[256,144]],'#95e6af',5)
  for(const t of [0,1]){
    c.save()
    c.translate(t?455:57,119)
    c.scale(2,2)
    player(c,t*5,0,0,t?-1:1,1,75)
    c.restore()
  }
  football(c,100,115,5)
}
