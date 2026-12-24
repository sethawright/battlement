// Brass-winged couriers above a chain of drifting gardens.
export const silks=['#ff795d','#76caff','#ffd166','#5fe0a5']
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
}
function magma(c,now,top){
  // Hot surface, drifting crust and rising sparks.
  box(c,0,top,1296,720-top,'#ac2038')
  box(c,0,top,1296,40,'#ef3d21')
  box(c,0,top,1296,17,'#ff941c')
  box(c,0,top,1296,5,'#fff784')
  for(let i=0;i<36;i++){
    const t=now/330+i*1.6
    const x=i*36,h=Math.round(3+3*Math.sin(t))
    box(c,x,top-h,36,5,'#ffed71')
    box(c,x,top+9+h,23,6,'#ffca2b')
    box(c,x,top+26+h*2,36,12,'#ed4220')
    box(c,x,top+48+h,30,13,'#761937')
    if(i%3===0){
      const y=(now/24+i*47)%51
      box(c,x+14+9*Math.sin(t),top-y,5,6,y<28?'#ffea74':'#ff7732')
    }
  }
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
  const tint=silks[p.id],shade=['#ae3344','#2452a4','#bd6525','#187c69'][p.id]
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
let landscape,layout
export function paintSky(c,{game:g,now}){
  if(layout!==g.riders.length){
    layout=g.riders.length
    landscape=document.createElement('canvas')
    landscape.width=1296
    landscape.height=720
    const bg=landscape.getContext('2d')
    horizon(bg)
    g.ports.forEach(port=>dock(bg,port))
  }
  c.drawImage(landscape,0,0,1296,720)
  magma(c,now,g.lava)
  if(g.ring){
    for(let i=0;i<20;i++){
      const a=now*.003+i*Math.PI/10
      circle(c,g.ring.x+44*Math.cos(a),g.ring.y+44*Math.sin(a),i%2?5:8,i%2?ivory:gold)
    }
  }
  const slot=1296/g.riders.length
  for(const [i,p] of g.riders.entries()){
    const x=slot*(i+.5),color=silks[p.id],w=Math.min(472,slot-16)
    box(c,x-w/2,10,w,60,night)
    box(c,x-w/2,66,w,5,p.out?'#52526b':color)
    label(c,'P'+(p.id+1),x-w/2+30,49,24,color)
    label(c,p.name,x-31,49,26,p.out?'#a5a6bb':ivory,w-178)
    const end=x+w/2-16
    for(let n=0;n<g.goal;n++){
      circle(c,end-19*(4-n),40,7,n<p.score?gold:'#465674')
    }
    if(p.out){
      const t=(now-p.outAt)/550
      if(t<1)for(let n=0;n<12;n++){
        const vx=(n-5.5)*18
        box(c,p.x+vx*t,p.y-(95+n%3*35)*4*t*(1-t),9,9,n%2?color:gold)
      }
      label(c,'OUT',x,93,19,ivory)
      continue
    }
    for(const offset of [0,p.x<648?1296:-1296]){
      if(offset!==0&&Math.abs(p.x-648)<550)continue
      const x=p.x+offset
      rider(c,{...p,x},now)
      const tag=p.y<191?p.y+10:p.y-96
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
  box(c,371,669,554,40,night)
  if(g.phase==='flight'){
    label(c,g.ring?'FLY THROUGH THE GOLD RING':g.riders.filter(p=>!p.out).length+' FLYING   ·   FIRST TO '+g.goal,648,697,24,ivory)
    return
  }
  label(c,'ROUND '+g.round+'   ·   FIRST TO '+g.goal,648,697,24,gold)
  const scorer=g.riders.find(p=>p.id===g.scorer)
  const title=g.phase==='launch'?'Launch in '+Math.max(1,Math.ceil((g.until-now)/1000)):
    !scorer?'Draw':scorer.name+(g.phase==='results'?' wins!':' +1')
  box(c,328,187,640,124,night)
  box(c,328,187,640,5,gold)
  label(c,title,648,252,48,ivory,592)
  label(c,g.phase==='launch'?'Strike from above  ·  Avoid the lava':g.reason,648,290,26,gold,598)
}
export function skyCover(c){
  c.save()
  c.scale(512/1296,144/365)
  c.translate(0,-106)
  horizon(c)
  magma(c,0,426)
  for(let id=0;id<2;id++){
    c.save()
    c.translate(id?1134:162,id?360:303)
    c.scale(1.92,1.92)
    rider(c,{id,face:id?-1:1,x:0,y:0,flapAt:820},900)
    c.restore()
  }
  c.restore()
}
