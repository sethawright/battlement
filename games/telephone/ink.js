export const colors=['#232039','#e43e58','#ff892e','#ffcf37','#19ac75','#2378f6','#974acf','#925439','#ffffff']
export const widths=[4,10,23]
export const maxPoints=6800
export const maxStrokes=160
export const reactions=['Ha!','Wow!','Love!']

// Two nine-bit coordinates fit in three printable characters.
const digits='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
export function point(x,y){
  const snap=v=>Math.max(0,Math.min(511,Math.round(v)))
  const n=snap(x)*512+snap(y)
  return digits[n>>12]+digits[n>>6&63]+digits[n&63]
}
export function count(lines){
  return lines.reduce((n,s)=>n+s.path.length/3,0)
}
export function sketch(c,lines,fraction=1){
  let left=Math.ceil(count(lines)*fraction)
  c.lineJoin=c.lineCap='round'
  for(const {color,size,path} of lines){
    if(left<=0)break
    c.fillStyle=c.strokeStyle=colors[color]
    c.lineWidth=widths[size]
    c.beginPath()
    let x,y
    const end=Math.min(path.length,left*3)
    for(let i=0;i<end;i+=3){
      const n=digits.indexOf(path[i])*4096+digits.indexOf(path[i+1])*64+digits.indexOf(path[i+2])
      const u=n>>9,v=n&511
      if(i)c.quadraticCurveTo(x,y,(x+u)/2,(y+v)/2)
      else c.moveTo(u,v)
      x=u
      y=v
    }
    if(end===3){
      c.beginPath()
      c.arc(x,y,widths[size]/2,0,Math.PI*2)
      c.fill()
    }else{
      c.lineTo(x,y)
      c.stroke()
    }
    left-=end/3
  }
}

export function substitute(){
  const arc=(x,y,r,a,b)=>Array.from({length:41},(_,i)=>{
    const t=a+(b-a)*i/40
    return point(x+r*Math.cos(t),y+r*Math.sin(t))
  }).join('')
  return [
    {color:3,size:2,path:arc(256,256,160,0,Math.PI*2)},
    ...[197,315].map(x=>({color:0,size:2,path:point(x,209)+point(x,233)})),
    {color:0,size:1,path:arc(256,270,74,.25,2.89)},
    {color:1,size:1,path:point(349,151)+point(385,54)+point(408,110)+point(474,119)+point(386,201)+point(349,151)}
  ]
}
