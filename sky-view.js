// Brass-winged couriers above a chain of drifting gardens.
export const silks=['#ff795d','#76caff']
const night='#15182f', ivory='#fff4cc', gold='#ffd467'
function box(c,x,y,w,h,color){
  c.fillStyle=color
  c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
}
function circle(c,x,y,r,color){
  c.fillStyle=color
  c.beginPath()
  c.arc(x,y,r,0,Math.PI*2)
  c.fill()
}
function label(c,str,x,y,size,color,max=520){
  c.textAlign='center'
  c.font='bold '+size+'px monospace'
  c.fillStyle=color
  c.fillText(str,x,y,max)
}
function horizon(c){
  const sky=['#16264b','#213961','#275174','#336981','#47869a','#62a4ac','#8abbac',
    '#b8cfac','#eddb9b','#ffc37c','#f5956e','#ee796b']
  for(let i=0;i<sky.length;i++)box(c,0,i*60,1296,60,sky[i])
  let seed=24
  const rand=n=>((seed=Math.imul(seed,1664525)+1013904223>>>0)*n/4294967296)|0
  for(let i=0;i<180;i++)box(c,rand(1296),rand(230),i%3+1,i%3+1,'#f8ebbb')
  for(const [r,color] of [[135,'#fac774'],[118,'#ffe193'],[104,'#fff7c7']])circle(c,648,284,r,color)
  for(let i=0;i<22;i++){
    const x=rand(1296),y=160+rand(350)
    for(let k=0;k<9;k++)box(c,x+rand(150),y-rand(5)*4,12+rand(70),4,k<6?'#f8dfaa':'#ffeec3')
  }
  for(const [h,color,lit] of [[415,'#658d91','#8cac98'],[495,'#396477','#497e85'],[575,'#243950','#365168']]){
    for(let i=-140;i<1340;i+=95){
      const y=h+rand(125),w=70+rand(70)
      for(let k=0;k<w;k+=6){
        box(c,i-k,y+k*1.4,k+7,720,color)
        box(c,i,y+k*1.4,k+6,720,lit)
      }
      if(i%2){
        box(c,i-5,y-46,10,50,color)
        for(let j=1;j<6;j++)box(c,i-4*j,y-64+6*j,8*j,6,color)
      }
    }
  }
  for(let i=0;i<5;i++){
    const x=42+i*291,y=216+rand(180)
    box(c,x,y,56,7,'#32536a')
    box(c,x+12,y+7,32,8,'#32536a')
    box(c,x+18,y+15,20,9,'#32536a')
    box(c,x+25,y-30,5,30,'#32536a')
    box(c,x+29,y-30,18,9,'#ffd476')
  }
  box(c,0,654,1296,66,night)
  for(let i=0;i<1296;i+=36){
    box(c,i,658,34,53,'#293953')
    box(c,i,663,34,9,'#476175')
    box(c,i+7,679,17,21,'#1b2642')
  }
  box(c,0,654,1296,6,gold)
}
function dock(c,{x,y,w}){
  for(let i=0;i<9;i++){
    const half=Math.floor(w/2-i*12)
    box(c,x-half,y+i*8,2*half,8,night)
    if(i<7)box(c,x-half+9,y+8*i,half*2-18,8,i%2?'#305565':'#40687a')
  }
  for(const off of [-1,1]){
    box(c,x+off*70-8,y+14,16,24,night)
    box(c,x+off*70-4,y+18,8,12,gold)
    for(let n=0;n<4;n++)box(c,x+off*(48+n*12)-3,y+21+n*4,5,28+n%2*15,'#266457')
  }
  box(c,x-w/2-4,y-4,w+8,15,night)
  box(c,x-w/2,y-4,w,6,'#bbec9c')
  box(c,x-w/2,y+2,w,6,'#318375')
  circle(c,x,y+33,16,night)
  circle(c,x,y+33,11,gold)
  circle(c,x,y+33,6,'#aa6339')
}
function rider(c,p,now){
  const tint=silks[p.id],shade=p.id?'#2452a4':'#ae3344'
  const palette={k:night,t:tint,s:shade,g:gold,w:ivory,b:'#966036',v:'#32687b',a:'#a3f7da'}
  const sprite=(rows,x,y)=>{
    rows.forEach((row,j)=>{
      for(let i=0;i<row.length;i++)if(palette[row[i]])box(c,i+x,j+y,1,1,palette[row[i]])
    })
  }
  c.save()
  c.translate(Math.round(p.x),Math.round(p.y))
  c.scale(4*p.face,4)
  const beat=now-p.flapAt<180?(now-p.flapAt)/180:1
  const wave=Math.sin(now/95+p.id)
  for(let k=0;k<10;k++){
    const y=-11+Math.round(Math.sin(k*.65+now/130)*k*.16)
    box(c,-3-k,y,1,2,k%3?shade:tint)
  }
  // Rider, visor, pennant and long copper spar.
  sprite(['..ttttt...','ttsssktk..','...kkkkkk.','..kggwwggk','..kgttttgk',
          '..kkkkkkkk','..kskawkk.','...kgggk..','..kttskkk.','..ksttkgk.','..kksskk..'], -5,-18)
  box(c,2,-8,17,2,night)
  box(c,3,-8,15,1,gold)
  sprite(['..gg..','ggwwgg','..bb..'],16,-9)
  sprite(['.............kkkkk..','........kkkkkgwwwgk.','kkkkkkkkggggkgkaakk.',
          '.kggbbgbtttskgkaakk.','..kkkkkksssskkgggk..','........kkkkkkkkk...','.........k..k..k....',
          '.........kk.kk.kk...'],-11,-8)
  // Hinged, translucent-looking wings. The shoulder stays fixed on each stroke.
  c.save()
  c.translate(-1,-5)
  c.rotate(p.ground ? 0.14 : (beat<1 ? 0.96-beat*1.45 : 0.36+wave*.28))
  sprite(['.kkkkkk.....','kaawwwwkk...','.kvaaaaawk..','..kkvvaaaakk','....kkkkkkkk'],-12,-5)
  c.restore()
  c.restore()
}
let landscape
export function paintSky(c,{game:g,now}){
  if(!landscape){
    landscape=document.createElement('canvas')
    landscape.width=1296
    landscape.height=720
    const bg=landscape.getContext('2d')
    horizon(bg)
    g.ports.forEach(port=>dock(bg,port))
  }
  c.drawImage(landscape,0,0,1296,720)
  if(g.ring){
    for(let i=0;i<20;i++){
      const a=now*.003+i*Math.PI/10
      circle(c,g.ring.x+44*Math.cos(a),g.ring.y+44*Math.sin(a),i%2?5:8,i%2?ivory:gold)
    }
  }
  for(const p of g.riders){
    const x=p.id?1048:248,color=silks[p.id]
    box(c,x-220,12,440,56,night)
    box(c,x-220,66,440,5,color)
    label(c,p.name,x-75,49,28,color,245)
    for(let n=0;n<g.goal;n++){
      circle(c,x+76+29*n,40,10,n<p.score?gold:'#465674')
    }
    if(g.phase==='point'&&p.id!==g.scorer&&Math.floor(now/95)%2)continue
    for(const offset of [0,p.x<648?1296:-1296]){
      if(offset!==0&&Math.abs(p.x-648)<550)continue
      const x=p.x+offset
      rider(c,{...p,x},now)
      const tag=p.y<174?p.y+10:p.y-96
      box(c,x-20,tag,40,20,night)
      label(c,'P'+(p.id+1),x,tag+16,17,color)
    }
  }
  if(g.spark&&now-g.spark.at<280){
    const t=(now-g.spark.at)/280
    for(let i=0;i<14;i++){
      const a=i*Math.PI/7
      box(c,g.spark.x+Math.cos(a)*90*t,g.spark.y+Math.sin(a)*90*t,9,9,i%2?gold:ivory)
    }
  }
  label(c,'FIRST TO '+g.goal,648,48,26,gold,275)
  if(g.phase==='flight'){
    label(c,g.ring?'FLY THROUGH THE GOLD RING':'HIGHER RIDER SCORES',648,699,24,ivory)
    return
  }
  const title=g.phase==='launch'?'Launch in '+Math.max(1,Math.ceil((g.until-now)/1000)):
    g.riders[g.scorer].name+(g.phase==='results'?' wins!':' +1')
  box(c,328,187,640,124,night)
  box(c,328,187,640,5,gold)
  label(c,title,648,252,48,ivory,592)
  label(c,g.phase==='launch'?'Flap to climb  ·  Dive to strike':g.reason,648,290,26,gold,598)
}
export function skyCover(c){
  c.save()
  c.scale(512/1296,144/365)
  c.translate(0,-106)
  horizon(c)
  for(let id=0;id<2;id++){
    c.save()
    c.translate(id?1134:162,id?360:303)
    c.scale(1.92,1.92)
    rider(c,{id,face:id?-1:1,x:0,y:0,flapAt:820},900)
    c.restore()
  }
  c.restore()
}
