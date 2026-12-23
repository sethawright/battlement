// Painting helpers shared by the browser canvas and the native TV canvas.
export const ink='#101728'
export const cream='#fff4d6'
export const gold='#ffd166'
export const muted='#a9b3cc'
// Seat colors, in join order. Each stays legible on dark ink at couch distance.
export const palette=['#ff7a66','#5fb4ff','#ffd166','#5fe0a5','#c79bff','#ff9fd0','#ffa94d','#6fe3e8','#b7e066','#d8dcea']
export const seatColor=id=>palette[id%palette.length]

export function box(c,x,y,w,h,color){
  c.fillStyle=color
  c.fillRect(x,y,w,h)
}
export function disc(c,x,y,r,color){
  c.beginPath()
  c.arc(x,y,r,0,Math.PI*2)
  c.fillStyle=color
  c.fill()
}
export function ring(c,x,y,r,width,color){
  c.beginPath()
  c.arc(x,y,r,0,Math.PI*2)
  c.lineWidth=width
  c.strokeStyle=color
  c.stroke()
}
// points is [[x,y],…]. Pass fill, stroke or both.
export function poly(c,points,fill,stroke,width=2,closed=true){
  c.beginPath()
  points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
  if(closed)c.closePath()
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
export const line=(c,points,color,width=2)=>poly(c,points,null,color,width,false)
export function round(c,x,y,w,h,r,fill,stroke,width=2){
  c.beginPath()
  c.roundRect(x,y,w,h,r)
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
export function gradient(c,x0,y0,x1,y1,...colors){
  const g=c.createLinearGradient(x0,y0,x1,y1)
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  return g
}
const faces={
  mono:'monospace',
  serif:'Georgia, serif',
  sans:'"Avenir Next", system-ui, sans-serif'
}
export const font=(size,face='sans')=>`800 ${size}px ${faces[face]}`
// y is the text baseline. max squeezes long names into the available width.
export function text(c,s,x,y,size,{color=cream,align='center',max=1200,face='sans'}={}){
  c.textAlign=align
  c.font=font(size,face)
  c.fillStyle=color
  c.fillText(String(s),x,y,max)
}
export function wrap(c,s,width,size,face='sans'){
  c.font=font(size,face)
  const lines=[]
  let current=''
  for(const word of String(s).split(/\s+/)){
    const next=current?current+' '+word:word
    if(current&&c.measureText(next).width>width){
      lines.push(current)
      current=word
    }else current=next
  }
  if(current)lines.push(current)
  return lines
}
export const clamp=(n,low,high)=>Math.min(high,Math.max(low,n))
export const mix=(a,b,t)=>a+(b-a)*t
