import {neon,edges} from './crosscourt.js'

// Shared by the browser canvas and the native TV's Core Graphics adapter.
export function paintCourt(c,{game:g,now,players}){
  const paper='#f6f8ff',muted='#a2aeca'
  function rect(x,y,w,h,color){
    c.fillStyle=color
    c.fillRect(x,y,w,h)
  }
  function dot(x,y,r,color){
    c.fillStyle=color
    c.beginPath()
    c.arc(x,y,r,0,Math.PI*2)
    c.fill()
  }
  function text(str,x,y,size,color=paper,max=240){
    c.fillStyle=color
    c.font='bold '+size+'px monospace'
    c.textAlign='center'
    c.fillText(str,x,y,max)
  }
  rect(0,0,1296,720,'#080d20')
  c.save()
  c.translate(648,360)
  rect(-318,-318,636,636,'#1b2d50')
  rect(-300,-300,600,600,'#101b35')
  for(let i=-270;i<=270;i+=30){
    rect(i,-300,1,600,'#182744')
    rect(-300,i,600,1,'#182744')
    if(i%60===0){
      rect(i-2,-2,5,5,'#496182')
      rect(-2,i-2,5,5,'#496182')
    }
  }
  c.beginPath()
  c.arc(0,0,88,0,Math.PI*2)
  c.strokeStyle='#293e62'
  c.lineWidth=3
  c.stroke()
  for(const p of g.paddles){
    const i=p.id,col=neon[i],x=i%2===0?-482:482,y=i<2?-124:122
    rect(x-127,y-100,254,196,'#121d36')
    rect(x-127,y-100,254,4,p.lives?col:'#41516a')
    text(edges[i].toUpperCase()+'  /  P'+(i+1),x,y-57,24,col)
    text(p.name,x,y-10,34)
    for(let k=0;k<3;k++)rect(x-69+k*49,y+13,40,12,k<p.lives?col:'#34405a')
    const ready=players.find(q=>q.id===i)?.ready
    text(g.phase==='results'&&ready?'READY':p.lives?p.hits+' RETURNS':'OUT',x,y+68,22,muted)
    c.save()
    if(i===1)c.scale(1,-1)
    if(i===2)c.rotate(Math.PI/2)
    if(i===3){c.rotate(-Math.PI/2);c.scale(-1,1)}
    if(p.lives){
      rect(-300,312,600,4,col)
      rect(p.position-70,298,140,22,'#061126')
      rect(p.position-66,300,132,16,col)
      rect(p.position-62,300,124,4,paper)
    }else{
      rect(-300,300,600,16,'#435574')
      for(let k=-296;k<300;k+=24)rect(k,303,14,10,'#26395a')
    }
    c.restore()
  }
  text('CROSSCOURT',-482,-279,34,paper)
  text('BEST  '+g.best,482,-279,24,muted)
  text('RALLY  '+g.rally,0,350,24,muted)
  if(g.phase==='results'){
    const p=g.paddles[g.winner]
    rect(-280,-95,560,190,'#080d20')
    text('LAST PADDLE STANDING',0,-33,26,neon[p.id],500)
    text(p.name+' wins!',0,40,50,paper,500)
  }else if(g.phase==='serve'){
    const {vx,vy}=g.ball,speed=Math.hypot(vx,vy)
    for(let n=1;n<=5;n++)dot(n*23*vx/speed,n*23*vy/speed,4,'#7391be')
    if(g.miss!==null){
      const p=g.paddles[g.miss]
      text(p.name+(p.lives?' missed':' is out'),0,-143,32,neon[p.id],490)
    }
    text(String(Math.max(1,Math.ceil((g.until-now)/1000))),0,22,68)
  }else{
    const {x,y,vx,vy}=g.ball
    for(let i=5;i>0;i--)dot(x-vx*i*.012,y-vy*i*.012,10-i*1.45,['','#98e9ff','#66c6fa','#4986ca','#305188','#213d62'][i])
    dot(x,y,13,'#458ccd')
    dot(x,y,10,paper)
  }
  c.restore()
}
