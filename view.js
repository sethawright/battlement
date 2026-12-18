import {rebuildMs,scoreFrame,ballRadius,buildable,blastMs,wipeMs,colors,symbols,xy,key,piece,square,owner,onMap} from './rules.js'

let frame,engine,combatBitmap
export function display(data,localAim){
  // Keep a live reference to the laptop cursor between server snapshots.
  // Only remote reticles need interpolation across the 50 ms network ticks.
  const received=performance.now()
  const previous=frame?.code===data.code&&frame.game.round===data.game.round&&
    frame.game.phase===data.game.phase?frame.game.boards:null
  frame={...data,received,localAim,previous}
  if(engine)return
  engine=new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    script.src='/phaser.js'
    script.onerror=reject
    script.onload=resolve
    document.head.append(script)
  }).then(()=>new Phaser.Game({
    type:Phaser.CANVAS,width:1296,height:720,parent:'sea',pixelArt:true,
    audio:{noAudio:true},banner:false,fps:{target:60},
    scene:{
      create(){
        this.surface=this.textures.createCanvas('chart',1296,720)
        this.add.image(0,0,'chart').setOrigin(0)
      },
      update(){
        if(document.getElementById('sea').offsetWidth)paint(this.surface.context,frame)
      }
    }
  })).catch(()=>document.getElementById('sea').textContent='Battlefield failed to load. Refresh the TV.')
}

function paint(c,{game:g,now,received,me,localAim,previous,players}){
  const {map,phase,boards}=g
  const time=now+performance.now()-received
  const motion=!document.body.classList.contains('still')
  const contrast=document.body.classList.contains('contrast')
  const pitch=24
  const ink='#251d19',cream='#fff2cd'
  function rect(x,y,w,h,color){
    c.fillStyle=color
    c.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h))
  }
  function dot(x,y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
  }
  function text(x,y,label,color,size){
    c.textAlign='center';c.font='900 '+size+'px system-ui'
    c.lineWidth=4;c.strokeStyle=ink;c.strokeText(label,x,y)
    c.fillStyle=color;c.fillText(label,x,y)
  }
  function point(k,offset=.5){
    const [x,y]=xy(k)
    return [(x+offset)*pitch,(y+offset)*pitch]
  }
  function outline(x,y,w,h,color,size=3){
    c.strokeStyle=color;c.lineWidth=size;c.strokeRect(x,y,w,h)
  }
  if(terrain?.kind!==map.kind||terrain.contrast!==contrast)terrain=landscape(map,contrast)
  c.imageSmoothingEnabled=false
  // Draw the perimeter of the connected mass. Only exposed edges get trim.
  function masonry(walls,stone,col,combat){
    const set=new Set(walls)
    for(const k of walls){
      const [x,y]=point(k,0)
      const left=set.has(k-1),right=set.has(k+1),up=set.has(k-64),down=set.has(k+64)
      rect(x,y,24,24,stone)
      if(combat){
        for(let j=0;j<24;j+=8){
          rect(x,y+j,24,2,'#12122755')
          rect(x,y+j+2,24,2,'#ffffff28')
          rect(x+(j%16?4:16),y+j,2,8,'#17112466')
        }
        if(!down)rect(x+2,y+24,24,5,'#170f0b88')
      }else{
        rect(x,y,12,12,'#ffffff10')
        rect(x+12,y+12,12,12,'#ffffff10')
        if(!down)rect(x,y+14,24,5,'#100a2555')
        if(!right)rect(x+16,y,3,24,'#100a2544')
      }
      function edge(u,v,w,h,light){
        rect(x+u,y+v,w,h,light?'#ffefd8':'#171128')
        rect(x+u+(w<h?1:0),y+v+(w<h?0:1),w<h?w-2:w,w<h?h:h-2,col)
      }
      if(!up)edge(0,0,24,5,true)
      if(!left)edge(0,0,5,24,true)
      if(!down)edge(0,19,24,5,false)
      if(!right)edge(19,0,5,24,false)
      for(let n=0;n<24;n+=8){
        if(!up)rect(x+n,y,4,3,cream)
        if(!down)rect(x+n,y+20,4,3,combat?cream:col)
        if(!left)rect(x,y+n,3,4,cream)
        if(!right)rect(x+20,y+n,3,4,combat?cream:col)
      }
    }
  }
  const sweeping=(phase==='tally'||phase==='retry')&&time<g.sweepStart+wipeMs&&motion
  const sweepX=Math.max(0,(time-g.sweepStart)/wipeMs)*1296
  function scene(combat){
    c.drawImage(combat?terrain.canvas:terrain.tiles,0,0,1296,720)
    boards.forEach((b,i)=>{
      if(b.out&&b.ledger.length!==g.round)return
      const col=colors[b.id],s=pitch
      const stone=(combat?['#a66061','#6669a7','#ce8823']:['#90676b','#63699a','#c88324'])[b.id]
      const floor=['#761617','#141b58','#94410d'][b.id]
      for(const k of combat?b.courtyard:b.land){
        const [x,y]=point(k,0)
        rect(x,y,s,s,contrast?'#11111a':combat||((x+y)/s)%2?floor:'#080914')
        if(combat)for(let j=0;j<3;j++){
          rect(x,y+j*8,24,2,'#0004')
          rect(x+(j%2)*12,y+j*8,2,8,'#0004')
          rect(x+2,y+j*8+2,10,2,'#ffffff12')
        }
      }
      if(sweeping&&b.swept?.length){
        c.save()
        c.beginPath();c.rect(0,0,sweepX,720);c.clip()
        masonry(b.walls,stone,col,false)
        c.restore()
        c.save()
        c.beginPath();c.rect(sweepX,0,1296-sweepX,720);c.clip()
        masonry([...b.walls,...b.swept],stone,col,false)
        c.restore()
      }else masonry(b.walls,stone,col,combat)
      b.keeps.forEach((k,j)=>{
        const [x,y]=point(k,0)
        const held=phase==='choose'?b.home===j:(combat?b.flags:b.safe).includes(k)
        const banner=held?col:'#cbc5b4'
        rect(x+2,y+10,46,38,'#17211388')
        rect(x+4,y+12,40,32,ink)
        rect(x+6,y+14,36,28,held?stone:'#676866')
        for(const u of [0,32]){
          rect(x+u,y+4,16,40,ink)
          rect(x+u+2,y+6,12,34,'#858381')
          rect(x+u+2,y+6,8,32,'#c3bfb1')
          rect(x+u+6,y+16,4,9,ink)
          for(let j=0;j<3;j++)rect(x+u+j*6,y+2,4,8,cream)
          rect(x+u,y+11,16,3,'#605551')
          rect(x+u,y+36,16,4,'#918879')
        }
        rect(x+17,y+28,14,16,ink)
        rect(x+20,y+24,8,4,ink)
        for(const u of [0,32]){
          rect(x+u,y+14,16,2,'#594859')
          rect(x+u+2,y+27,12,2,'#776879')
          rect(x+u+4,y+16,2,8,cream)
          rect(x+u+8,y+3,2,4,'#757380')
        }
        if(held||phase==='choose'){
          rect(x+20,y-13,3,26,ink)
          rect(x+23,y-13,20,10,banner)
          rect(x+35,y-9,12,10,banner)
        }
        text(x+24,y+22,held?symbols[b.id]:'',banner,16)
        if(phase==='choose'&&!b.locked){
          outline(x-3,y-4,54,52,col,held?5:1)
          text(x+24,y+67,held?b.name:String(j+1),col,18)
        }
      })
      for(const gun of b.guns){
        const [x,y]=point(gun.at,1)
        if(gun.hp===0){
          dot(x,y,19,ink)
          for(let j=0;j<19;j++){
            const u=x+Math.sin(j*3.7)*(j+2),v=y+Math.cos(j*3.7)*(j+2)
            rect(u-5,v-4,10,8,j%2?'#584337':'#635e5b')
            rect(u-5,v-4,7,2,'#b29676')
          }
          text(x,y+6,'×','#ff9064',22)
          continue
        }
        c.save();c.translate(x,y)
        if(combat)c.rotate((x>648?-1:1)*.58)
        const iron=['#a96d76','#808bbb','#dba034'][b.id]
        rect(-17,-8,34,24,ink)
        for(const u of [-17,9]){
          rect(u,-10,8,26,'#392215')
          rect(u+2,-8,4,21,'#a46630')
          rect(u+1,0,6,4,'#e6b060')
        }
        rect(-9,-23,18,36,ink)
        rect(-7,-21,14,32,iron)
        rect(3,-18,4,28,'#21173499')
        rect(-5,-19,4,26,'#c5c2b9')
        for(const v of [-22,-15,3]){
          rect(-10,v,20,5,ink)
          rect(-8,v,16,3,'#9f9d94')
        }
        rect(-9,-23,18,4,'#12101b')
        rect(-6,10,12,4,gun.active?col:'#89909e')
        rect(-6,5,5,4,cream)
        c.restore()
        if(!gun.active)text(x,y+6,'×',cream,20)
        if(g.gunHP&&gun.hp<g.gunHP){
          rect(x-15,y+15,30,5,ink)
          rect(x-14,y+16,28*gun.hp/g.gunHP,3,gun.hp<=2?'#ff7050':'#ffcf59')
        }
      }
    })
  }
  const fighting=phase==='battle'||phase==='settle'
  if(fighting){
    // Cache the ungridded low-resolution battle art. Repaint only after a hit.
    const stamp=[map.kind,contrast,g.round,g.until,g.rubble.length,...boards.flatMap(b=>b.guns.map(a=>a.hp))].join('/')
    if(combatBitmap?.stamp!==stamp){
      const bitmap=document.createElement('canvas')
      bitmap.width=648;bitmap.height=360
      const screen=c
      c=bitmap.getContext('2d')
      c.scale(.5,.5)
      c.imageSmoothingEnabled=false
      scene(true)
      for(const damage of g.rubble){
        const [x,y]=point(damage.at)
        dot(x,y+2,14,'#39261f')
        dot(x,y,10,'#171312')
        for(let j=0;j<22;j++){
          const a=damage.at+j*2.4,r=5+j%12
          const u=x+Math.cos(a)*r,v=y+Math.sin(a)*r
          rect(u-3,v-2,7,5,'#241a15')
          rect(u-3,v-3,6,4,['#776658','#ad9072','#4a3c37'][j%3])
          rect(u-3,v-3,4,1,'#ddbb8d')
        }
      }
      c=screen
      combatBitmap={stamp,bitmap}
    }
    c.drawImage(combatBitmap.bitmap,0,0,1296,720)
    if(motion)for(const damage of g.rubble){
      const [x,y]=point(damage.at)
      const age=time-damage.land
      if(age<2200){
        c.globalAlpha=.57*(1-age/2200)
        for(let j=0;j<4;j++){
          const h=((age+j*200)%800)/800
          dot(x+Math.sin(h*5+damage.at)*6,y-h*37,4+h*6,'#38302b')
        }
        c.globalAlpha=1
      }
    }
    if(phase==='settle'&&time>g.until-wipeMs){
      const progress=Math.min(1,1-(g.until-time)/wipeMs)
      const edge=motion?Math.floor(progress*1296):progress>.5?1296:0
      c.save()
      c.beginPath();c.rect(0,0,edge,720);c.clip()
      scene(false)
      c.restore()
      if(motion){
        rect(edge-7,0,14,720,'#ffc14e60')
        rect(edge-2,0,4,720,cream)
      }
    }
  }else{
    combatBitmap=null
    scene(false)
    if(sweeping){
      rect(sweepX-7,0,14,720,'#ffc14e60')
      rect(sweepX-2,0,4,720,cream)
    }
  }
  boards.forEach(b=>{
    const col=colors[b.id],s=pitch
    if(b.out)return
    if(phase==='repair'||phase==='last'||phase==='arm'){
      const at=b.id===me&&localAim?key(Math.round(localAim.x),Math.round(localAim.y)):b.at
      const repair=phase!=='arm'
      if(repair?b.shape===null:!b.slots)return
      const mask=repair?(b.shape===null?[]:piece(b.shape,b.turn)):square(0)
      // Slide the preview between network samples. The outline and
      // legality check stay anchored to the exact destination cells.
      const prior=previous?.[b.zone]
      let offsetX=0,offsetY=0
      if(motion&&b.id!==me&&prior&&prior.index===b.index&&prior.at!==at){
        const [px,py]=point(prior.at),[tx,ty]=point(at)
        const remaining=Math.max(0,1-(time-now)/45)
        offsetX=(px-tx)*remaining
        offsetY=(py-ty)*remaining
      }
      for(const d of mask){
        const ok=buildable(b,at+d,!repair)
        if(!onMap(at+d)){
          const [x,y]=point(at+d)
          text(Math.min(x,1284),Math.min(y+7,715),'×','#ff7660',18)
          continue
        }
        const [x,y]=point(at+d,0)
        c.globalAlpha=.63
        rect(x+offsetX,y+offsetY,s,s,ok?col:'#ff4e51')
        c.globalAlpha=1
        outline(x+1,y+1,s-2,s-2,ok?'white':ink,2)
        if(!ok)for(let j=0;j<3;j++){
          rect(x+2+j*s/3,y+2,s/8,s-4,'#b44247')
        }
        if(!ok)text(x+s/2,y+s*.77,'×',cream,s*.7)
      }
      const [px,py]=point(at)
      text(px,py<36?py+43:py-17,symbols[b.id],col,19)
    }
  })
  if(phase==='battle')for(const b of boards){
    if(b.out)continue
    const local=b.id===me&&localAim
    const target=local||b.aim
    const start=motion&&!local&&previous?.[b.zone]?.aim
    const f=Math.min(1,(time-now)/50)
    const x=(start?start.x+(target.x-start.x)*f:target.x)*pitch
    const y=(start?start.y+(target.y-start.y)*f:target.y)*pitch
    const col=colors[b.id],r=16
    c.beginPath();c.arc(x,y,r,0,Math.PI*2)
    c.strokeStyle=ink;c.lineWidth=7;c.stroke()
    c.strokeStyle=col;c.lineWidth=4;c.stroke()
    for(const sign of [-1,1]){
      rect(x+sign*15-8,y-1,16,3,col)
      rect(x-1,y+sign*15-8,3,16,col)
    }
    dot(x,y,3,ink);dot(x,y,1.6,cream)
    text(x,y-r-6,symbols[b.id],col,20)
    b.guns.filter(gun=>gun.active).forEach((gun,i)=>dot(x-7+i*10,y+r+8,4,gun.ready<=time?col:ink))
  }
  const retry=phase==='retry'&&time>=g.sweepStart+wipeMs
  const finalAim=phase==='battle'&&g.round===g.rounds&&time<g.fireAt-1400
  if(retry||finalAim){
    const top=retry?295:36
    rect(218,top,860,130,ink)
    rect(222,top+4,852,122,'#a39a89')
    rect(228,top+10,840,110,'#123d29')
    c.textAlign='center'
    c.fillStyle='#ffda78'
    c.font='62px Jersey, monospace'
    c.fillText(retry?'NO CASTLES ENCLOSED':'FINAL BATTLE',648,top+61)
    c.fillStyle=cream
    c.font='36px Jersey, monospace'
    c.fillText(retry?'REBUILD AGAIN · '+rebuildMs/1000+' SECONDS · NO LIVES LOST':'HIGHEST-SCORING SURVIVOR WINS',648,top+100)
  }
  if(phase==='results'||phase==='tally'&&now>=g.sweepStart+wipeMs){
    for(const b of boards){
      if(phase==='tally'&&b.ledger.length!==g.round)continue
      const count=scoreFrame(g,b,now)
      const winner=g.winners?.includes(b.id)
      const verdict=winner?(g.winners.length>1?'Shared victory':'Victory'):b.out?'Fort lost':'Defeat'
      const title=phase==='results'?verdict:count.label+' +'+count.value
      // Fixed positions inside each river region keep adjacent banners apart.
      const [x,y]=map.kind==='fork'?[[338,180],[338,540],[1020,360]][b.zone]:
        [1296*(b.zone+.5)/boards.length,360]
      c.save()
      c.translate(Math.round(x),y)
      const tint=colors[b.id],cloth=['#92222c','#183d8d','#995210'][b.id]
      // A stepped stone surround, team pennant and recessed score counter.
      for(let i=0;i<4;i++){
        const w=174-i*5,h=85-i*5
        rect(-w,-h,2*w,2*h,[ink,'#bbb3a2','#635d65',cloth][i])
      }
      for(let j=-144;j<=144;j+=36){
        rect(j-12,-97,24,17,ink)
        rect(j-9,-94,18,14,'#978d88')
        rect(j-9,-94,18,4,'#e8d7bd')
      }
      rect(-156,-67,312,4,tint)
      rect(-142,4,284,58,tint)
      rect(-142,1,284,58,'#0b0a16')
      function line(str,baseline,size,color){
        c.font=size+'px Jersey, monospace'
        c.textAlign='center'
        c.fillStyle='#110d19'
        c.fillText(str,2,baseline+3,294)
        c.fillStyle=color
        c.fillText(str,0,baseline,294)
      }
      if(phase==='tally'&&(b.offer||b.revived)){
        rect(-159,85,318,56,ink)
        rect(-155,85,310,52,cloth)
        line(b.offer?'CONTINUE?  '+b.continues+' LEFT':'FORT RESTORED',109,27,'#ffda59')
        line(b.offer?'TAP PAD / SPACE':'READY NEXT ROUND',131,22,cream)
      }
      if(phase==='results'){
        // Preserve each round's contribution beneath the final score.
        const rows=Math.ceil(g.rounds/4)
        rect(-159,85,318,rows*30+13,ink)
        rect(-155,85,310,rows*30+9,cloth)
        for(let i=0;i<g.rounds;i++){
          const x=((i%4)-1.5)*76
          c.textAlign='center'
          c.font='22px Jersey, monospace'
          c.fillStyle=cream
          c.fillText((i+1)+'. '+(b.ledger[i]?.points??'–'),x,109+30*Math.floor(i/4),72)
        }
      }
      line(b.name+(phase==='results'&&players.find(p=>p.id===b.id)?.ready?' · READY':''),-34,36,cream)
      line(title.toUpperCase(),-6,30,'#ffdf86')
      line(count.total.toLocaleString('en-US'),48,58,winner?'#ffda59':'#ffffff')
      c.restore()
    }
  }
  for(const s of g.shots){
    const [x,y]=point(s.origin,1),a=s.x*pitch,b=s.y*pitch
    const f=Math.min(1,Math.max(0,1-(s.land-time)/s.travel))
    dot(a,b,4,ink);dot(a,b,2,'#ffb851')
    if(motion){
      const u=x+(a-x)*f,v=y+(b-y)*f-78*Math.sin(f*Math.PI)
      dot(u,v,pitch*ballRadius,colors[boards[s.from].id]);dot(u,v,7,ink);dot(u-2,v-3,2,cream)
    }
  }
  for(const s of g.impacts){
    const x=s.x*pitch,y=s.y*pitch
    const f=Math.min(1,Math.max(0,(time-s.land)/blastMs))
    const water=!s.hit&&owner(map,s.at)<0
    if(f>=1)continue
    c.save()
    c.globalAlpha=Math.min(1,(1-f)*2)
    if(!motion)dot(x,y,10,s.hit?'#ffb840':cream)
    else{
      // Expanding pixel lobes, incandescent center, and ballistic stone chips.
      const palette=water?['#257caa','#76c9f2','#f5ffff']:s.hit?['#852b12','#fa651a','#ffd747']:['#5d493a','#b48d5a','#ecc087']
      const reach=(s.hit?31:17)*Math.sin(Math.sqrt(f)*Math.PI)
      for(let layer=0;layer<3;layer++)for(let j=0;j<10;j++){
        const a=j*2.4+s.at
        const r=reach*(1-layer*.3)*(.55+(j%3)*.16)
        const size=Math.ceil((.62-layer*.09)*reach)
        const u=x+r*Math.cos(a),v=y+r*Math.sin(a)-f*16
        rect(u-size,v-size*.6,size*2,size*1.2,palette[layer])
        rect(u-size*.6,v-size,size*1.2,size*2,palette[layer])
      }
      if(f<.3)dot(x,y,Math.max(1,reach*.66),cream)
      for(let j=0;j<16;j++){
        const a=j*2.4+s.at,r=(s.hit?80:42)*f*(.6+j%4*.14)
        const u=x+r*Math.cos(a),v=y+r*Math.sin(a)-f*(1-f)*94
        rect(u-3,v-3,6,6,water?'#ddf8ff':ink)
        rect(u-2,v-3,4,3,palette[2])
      }
    }
    c.restore()
  }
}

// Paint the static grass, cut banks and river bed at half resolution for a pixel finish.
let terrain
function landscape(map,contrast){
  const canvas=document.createElement('canvas')
  canvas.width=648;canvas.height=360
  const c=canvas.getContext('2d'),tiles=document.createElement('canvas')
  tiles.width=canvas.width;tiles.height=canvas.height
  const t=tiles.getContext('2d')
  for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++){
    const river=owner(map,key(x,y))<0
    t.fillStyle=river?'#146da9':contrast?'#115825':(x+y)%2?'#066d15':'#086514'
    t.fillRect(x*12,y*12,12,12)
  }
  let seed=8739
  function rand(n){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return Math.floor(seed/4294967296*n)
  }
  function fill(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
  for(let y=0;y<360;y++)for(let x=0;x<648;x++){
    const wave=Math.sin(x*.035+y*.042)+Math.cos(y*.109-x*.055)+Math.sin(x*.08)
    const green=127+Math.round(wave*9)+rand(14)
    fill(x,y,1,1,contrast?'#31631d':'rgb('+ Math.max(0,green-121)+','+green+',18)')
  }
  for(let n=0;n<2700;n++){
    const x=rand(648),y=rand(360)
    fill(x,y,rand(3)+1,1,n%2?'#77a33888':'#1c581e77')
    if(n%8===0)fill(x+1,y-1,1,1,'#92b645')
  }
  // Interpolate the four nearest tile centers to soften stair steps without
  // moving the playable banks. Tile centers remain entirely land or water.
  const water=(x,y)=>Number(owner(map,key(Math.max(0,Math.min(map.width-1,x)),Math.max(0,Math.min(map.height-1,y))))<0)
  for(let y=-1;y<map.height;y++)for(let x=-1;x<map.width;x++){
    const a=water(x,y),b=water(x+1,y),d=water(x,y+1),e=water(x+1,y+1)
    if(!(a||b||d||e))continue

    for(let j=0;j<12;j++)for(let i=0;i<12;i++){
      const u=i/12,v=j/12
      const depth=((1-u)*a+u*b)*(1-v)+((1-u)*d+u*e)*v+rand(8)*.015
      t.fillStyle=depth<.38?'#085b11':depth<.46?'#805127':'#166fa8'
      if(depth>.28||((i<6?a:b)&&j<6)||((i<6?d:e)&&j>=6))t.fillRect(x*12+i+6,y*12+j+6,1,1)
      if(depth<.24)continue
      const color=depth<.32?'#466221':depth<.4?'#85592d':depth<.48?'#c58d4d':
        depth<.55?'#755033':depth<.61?'#95c5be':depth<.76?'#4b99b9':
        rand(20)===0?'#4289b8':'#266da1'
      fill(x*12+i+6,y*12+j+6,1,1,color)
    }
  }
  return {canvas,tiles,kind:map.kind,contrast}
}
