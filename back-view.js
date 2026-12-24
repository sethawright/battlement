const ink='#101b33',cream='#fff2d1',blue='#58afff',gold='#ffce6c'
function rect(c,x,y,w,h,color){
  c.fillStyle=color
  c.fillRect(x,y,w,h)
}
function circle(c,x,y,r,color){
  c.beginPath()
  c.arc(x,y,r,0,Math.PI*2)
  c.fillStyle=color
  c.fill()
}
function text(c,s,x,y,size,color=cream,max=1100){
  c.textAlign='center'
  c.font='bold '+size+'px monospace'
  c.fillStyle=color
  c.fillText(String(s),x,y,max)
}
function chip(c,x,y,id){
  circle(c,x,y+3,30,ink)
  circle(c,x,y,28,id?blue:cream)
  circle(c,x,y,22,id?'#286ac6':'#dfb880')
  circle(c,x,y,18,id?blue:cream)
}
function dice(c,x,y,d){
  rect(c,x-25,y-22,50,50,ink)
  rect(c,x-25,y-25,50,50,cream)
  if(d%2)circle(c,x,y,5,ink)
  for(const s of [-1,1]){
    if(d>1)circle(c,x+s*14,y-s*14,5,ink)
    if(d>3)circle(c,x+s*14,y+s*14,5,ink)
    if(d===6)circle(c,x+s*14,y,5,ink)
  }
}
export function backCover(c){
  rect(c,0,0,512,144,'#233456')
  for(let i=0;i<16;i++)rect(c,i*32,0,30,144,i%2?'#88412e':'#b66439')
  rect(c,0,20,512,104,ink)
  chip(c,40,49,0)
  chip(c,40,101,1)
  dice(c,470,43,5)
  dice(c,470,101,3)
}
export function paintBack(c,{game:g,players},selected=null,hover=null){
  rect(c,0,0,1296,720,ink)
  rect(c,99,55,1098,610,'#b6774a')
  rect(c,108,64,1080,592,'#283856')
  rect(c,612,64,72,592,'#70412f')
  for(let i=0;i<24;i++){
    const top=i>=12,k=i%12,p=top?k+13:12-k
    const x=150+k*84+(k>=6?72:0),y=top?64:656,s=top?1:-1
    const target=g.moves.some(m=>m.from===selected&&m.to===p)
    if(target||selected===p)rect(c,x-41,y,82,s*240,p===hover?'#4bd4b5':target?'#247267':'#86602b')
    const tint=selected===p?gold:target?'#62ffd1':p%2?'#b75a43':'#edc688'
    for(let j=0;j<40;j++)rect(c,x-40+j,y+s*j*6,80-2*j,s*6,tint)
    const n=Math.abs(g.points[p])
    for(let j=0;j<Math.min(n,4);j++)chip(c,x,y+s*(31+j*57),g.points[p]<0)
    if(n>4)text(c,n,x,y+s*202+10,32,ink)
    if(target)circle(c,x,top?30:690,23,p===hover?gold:'#62ffd1')
    text(c,p,x,top?41:701,30,target?ink:g.last?.to===p?gold:cream)
  }
  for(const id of [0,1]){
    const y=id?161:547,color=id?blue:cream
    if(g.bar[id]){
      chip(c,648,y,id)
      text(c,g.bar[id],648,y+10,31,ink)
    }
    if(g.turn===id&&g.moves.some(m=>m.from===selected&&!m.to))rect(c,1199,y-41,93,98,hover===0?'#187263':'#2e5959')
    text(c,'OFF',1245,y,25,color)
    text(c,g.off[id],1245,y+43,38,color)
    const p=players.find(p=>p.id===id)
    text(c,p.name+(p.online?'':' · offline'),id?326:972,336,30,color,410)
  }
  text(c,g.phase==='results'?g.status:g.status+'  ·  '+g.note,648,398,28,gold,1030)
  g.dice.forEach((d,i)=>dice(c,648+(i-(g.dice.length-1)/2)*60,327,d))
  text(c,'BAR',49,345,24,gold)
  text(c,g.bar[1],49,298,34,blue)
  text(c,g.bar[0],49,402,34,cream)
}
