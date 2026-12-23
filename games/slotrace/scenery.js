import {box,round,ring,disc,line,poly,gradient,seatColor,ink,cream} from '../../kit/draw.js'
import {circuit} from './circuit.js'

export function motor(c,x,y,angle,color,scale=1){
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  c.scale(scale,scale)
  round(c,-22,-10,47,24,7,'#050719aa')
  for(const a of [-17,9])for(const b of [-12,7])round(c,a,b,10,6,2,'#080916')
  round(c,-21,-10,44,20,7,gradient(c,0,-10,0,10,'#fff',color,color,color,'#0009'),ink,1)
  box(c,-21,-2,43,4,cream)
  round(c,-11,-8,21,16,5,'#13263e')
  poly(c,[[4,-7],[9,-5],[9,5],[4,7]],'#90cfde')
  round(c,-8,-7,10,14,2,color)
  box(c,-21,-11,4,22,ink)
  box(c,-21,-10,2,20,color)
  for(const y of [-7,4]){
    box(c,18,y,4,3,'#fff')
    box(c,-17,y,2,3,'#ff3424')
  }
  c.restore()
}
function scenery(c,track){
  const [a,b,leaf,light]=[
    ['#76ab57','#377355','#226047','#90c855'],
    ['#efb664','#b35332','#8d4328','#ffc445'],
    ['#edf9fd','#7aaec2','#245274','#79baac']
  ][track]
  box(c,0,0,1296,720,gradient(c,0,90,0,670,a,b))
  for(let x=-200;x<1400;x+=94)poly(c,[[x,0],[x+47,0],[x+337,720],[x+290,720]],'#fff1')
  let seed=239
  const rand=n=>(seed=seed*16807%2147483647)/2147483647*n
  for(let i=0;i<1800;i++)box(c,rand(1296),rand(720),rand(7),2,'#fff2')
  for(const [cx,cy,r] of [[0,100,140],[1280,80,190],[50,680,135],[1250,660,180],
    [630,120,115],[370,450,65],[990,392,114],[560,645,100],[750,636,79]]){
    for(let i=0;i<26;i++){
      const x=cx+rand(r*2)-r,y=cy+rand(r*2)-r,s=10+rand(18)
      disc(c,x+6,y+9,s,'#12233655')
      disc(c,x,y,s,leaf)
      disc(c,x-2,y-4,s*.82,gradient(c,x,y-s,x,y+s,light,leaf))
      disc(c,x-s*.27,y-s*.48,s*.28,'#ffffda44')
    }
  }
  const water=track===2?['#809ab9','#c0e9ff','#9ed5f9','#bfe7fc']:
    track===1?['#964929','#bc6336','#d58148','#ed995c']:['#ebd699','#287992','#319cb3','#52becb']
  water.forEach((color,i)=>{
    const r=[85,78,69,57][i]
    disc(c,973,380,r,color)
    disc(c,1036,403,.68*r,color)
  })
  if(track===1){
    for(const [x,y,h] of [[936,380,41],[1024,422,69],[977,411,82]]){
      poly(c,[[x-26,y+14],[x+28,y-4],[x+49,y+19],[x-7,y+32]],'#66292b88')
      poly(c,[[x-28,y+14],[x-13,y-h],[x+12,y-h],[x+23,y+11]],'#a44129')
      poly(c,[[x-28,y+14],[x-13,y-h],[x+2,y-h],[x-7,y+20]],'#ffac55')
      poly(c,[[x-13,y-h],[x+5,y-h-5],[x+12,y-h],[x+2,y-h+6]],'#ffe59c')
    }
  }else{
    for(let i=0;i<22;i++)box(c,920+rand(118),346+rand(74),rand(17),2,'#fff6')
    for(const [x,y] of [[954,388],[1016,417]]){
      if(track===2){
        for(let i=0;i<3;i++){
          const w=26-i*5,v=y-i*16
          poly(c,[[x-w,v],[x,v-38],[x+w,v]],leaf)
          poly(c,[[x-w*.75,v-8],[x,v-38],[x+w*.75,v-8],[x+3,v-15]],'#fff')
        }
      }else{
        poly(c,[[x-19,y],[x+20,y],[x+11,y+9],[x-12,y+9]],ink)
        poly(c,[[x,y-37],[x,y-3],[x-18,y-3]],cream)
        poly(c,[[x+3,y-29],[x+3,y-3],[x+16,y-3]],'#ff6348')
      }
    }
  }
  // Service apron, garage shutters and spare tires.
  c.save()
  c.translate(300,369)
  c.rotate(-.17)
  round(c,-126,-67,252,138,28,'#36404c')
  round(c,-118,-60,236,116,20,'#909397')
  box(c,-124,24,248,33,'#4d5861')
  for(let x=-108;x<115;x+=23)box(c,x,40,13,2,cream)
  for(let i=0;i<4;i++){
    const x=i*52-102
    box(c,x+4,-49,51,62,'#23314288')
    box(c,x,-54,50,59,ink)
    box(c,x,-57,49,44,gradient(c,x,-57,x,-13,cream,'#a3acad'))
    box(c,x,-26,49,12,seatColor(i))
    for(let k=0;k<4;k++)box(c,x+5,-11+k*4,39,2,'#8499a0')
    for(let k=0;k<3;k++)ring(c,x+10+k*10,14,4,4,ink)
  }
  motor(c,-48,41,0,'#eee')
  c.restore()
}
export const laneOffset=(lane,n)=>(lane-(n-1)/2)*29

function rails(c,road,ids,start,end,bridge){
  const edge=ids.length*14.5+4
  const stripe=(offset,width,color,from=start,to=end)=>{
    const points=[]
    for(let d=from;d<to+5;d+=5){
      const {x,y}=road.at(Math.min(d,to),offset)
      points.push([x,y])
    }
    line(c,points,color,width)
  }
  c.lineJoin='round'
  c.save()
  c.translate(5,bridge?17:8)
  stripe(0,edge*2+19,'#0a132868')
  c.restore()
  stripe(0,edge*2+17,'#141d2c')
  stripe(0,edge*2+11,bridge?'#ffc854':'#fff4dc')
  for(let d=start;d<end;d+=36)stripe(0,edge*2+11,bridge?ink:'#e54a39',d,Math.min(end,d+18))
  stripe(0,edge*2,'#242937')
  stripe(0,edge*2-6,'#414552')
  for(let d=start;d<end;d+=86){
    const {x,y,angle}=road.at(d)
    c.save()
    c.translate(x,y)
    c.rotate(angle)
    box(c,-1,-edge,2,edge*2,'#101624aa')
    for(const side of [-1,1])disc(c,0,side*(edge-4),2,'#b8b9b7')
    c.restore()
  }
  ids.forEach((id,i)=>{
    const o=laneOffset(i,ids.length)
    stripe(o,12,'#1d2230')
    stripe(o,9,'#93969a')
    stripe(o,5,'#090e1b')
    stripe(o+10,3,seatColor(id)+'bc')
  })
  if(!bridge){
    const {x,y}=road.at(24)
    for(let j=0;j<ids.length*4;j++)for(let i=0;i<2;i++)
      box(c,x+i*7.25,y-ids.length*14.5+j*7.25,7.5,7.5,(i+j)%2?ink:cream)
  }
}
let cache
export function board(track,ids){
  const key=track+':'+ids
  if(cache?.key===key)return cache
  const road=circuit(track)
  function layer(){
    const image=document.createElement('canvas')
    image.width=1296
    image.height=720
    return image
  }
  const base=layer(),deck=layer(),c=base.getContext('2d')
  scenery(c,track)
  rails(c,road,ids,0,road.length,false)
  rails(deck.getContext('2d'),road,ids,road.bridge-168,road.bridge+168,true)
  cache={key,road,base,deck}
  return cache
}
