// Each knot gives a position and the handle of its outgoing cubic.
const layouts=[
  [[300,184,158,0],[648,378,105,104],[994,572,138,0],[1204,378,0,-116],
    [994,184,-138,0],[648,378,-105,104],[300,572,-138,0],[92,378,0,-116]],
  [[298,184,176,0],[648,378,95,124],[905,572,139,0],[1194,447,0,-96],
    [1114,252,-62,-96],[878,211,-100,56],[648,378,-114,102],[439,556,-95,54],
    [104,478,-34,-105],[122,273,51,-81]],
  [[282,184,125,0],[648,378,148,89],[1068,572,92,0],[1202,433,0,-88],
    [1144,213,-68,-60],[886,222,-86,68],[648,378,-134,84],[264,572,-98,0],
    [103,409,0,-94]]
]
export function circuit(track){
  const knots=layouts[track],points=[]
  let length=0,bridge
  for(let i=0;i<knots.length;i++){
    const a=knots[i],b=knots[(i+1)%knots.length]
    for(let j=0;j<160;j++){
      const t=j/160,u=1-t
      const axis=k=>u*u*u*a[k]+3*u*u*t*(a[k]+a[k+2])+3*u*t*t*(b[k]-b[k+2])+t*t*t*b[k]
      const x=axis(0),y=axis(1),prev=points.at(-1)
      if(prev)length+=Math.hypot(x-prev.x,y-prev.y)
      if(i===1&&!j)bridge=length
      points.push({x,y,d:length})
    }
  }
  const last=points.at(-1)
  length+=Math.hypot(last.x-knots[0][0],last.y-knots[0][1])
  points.push({...points[0],d:length})
  // Uniform centerline distance keeps every slot on the same clock.
  const n=Math.round(length/4),unit=length/n
  let j=1
  const samples=Array.from({length:n},(_,i)=>{
    const d=i*unit
    while(points[j].d<d)j++
    const a=points[j-1],b=points[j],t=(d-a.d)/(b.d-a.d)
    return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t}
  })
  const get=i=>samples[(i+n)%n]
  samples.forEach((p,i)=>{
    const a=get(i-2),b=get(i+2)
    p.angle=Math.atan2(b.y-a.y,b.x-a.x)
  })
  samples.forEach((p,i)=>{
    const bend=get(i+7).angle-get(i-7).angle
    p.turn=Math.sign(bend)
    p.limit=Math.min(850,Math.max(285,Math.sqrt(850*14*unit/Math.abs(bend))))
  })
  function at(d,offset=0){
    const f=(d%length+length)%length/unit,i=Math.floor(f),t=f-i,a=get(i),b=get(i+1)
    const angle=a.angle+t*Math.atan2(Math.sin(b.angle-a.angle),Math.cos(b.angle-a.angle))
    return {x:a.x+t*(b.x-a.x)-offset*Math.sin(angle),y:a.y+t*(b.y-a.y)+offset*Math.cos(angle),angle}
  }
  return {length,bridge,at,sample:d=>get(Math.floor(d%length/unit))}
}
