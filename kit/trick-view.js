// 1296 x 720 table. Pass 3–7 clockwise seats {id,name,score,badge,online,
// color?}, dealer and turn IDs, now, trick [{id,card,at}] and optionally
// collect {id,at} for a 460ms sweep starting at at. Times are milliseconds.
// style overrides felt, edge, rail, accent, panel and face (name font).
// decorate(c) paints over felt before cards and seats. seatLayout exposes
// seat centers x,y and card centers u,v for game-specific effects.
import {box,round,disc,ring,text,seatColor,mix,clamp,gold,cream} from './draw.js'
import {drawCard} from './cards-view.js'

export function seatLayout(n){
  return Array.from({length:n},(_,i)=>{
    const a=i*2*Math.PI/n,s=Math.sin(a),t=Math.cos(a)
    // Widen the middle gap for the two pairs of side cards.
    const side=n>=6&&Math.abs(s)>.7
    const v=side?(t>0?280:440):360-132*t
    const u=648+(side?Math.sign(s)*220:n===5&&t<0?158*s:244*s)
    return {x:648+486*s,y:360-287*t,u,v}
  })
}
export function felt(c,{felt='#236955',edge='#092329',rail='#bf9459'}={}){
  const light=c.createRadialGradient(648,320,20,648,360,690)
  light.addColorStop(0,felt)
  light.addColorStop(1,edge)
  box(c,0,0,1296,720,light)
  for(const inset of [0,7,24]){
    c.beginPath()
    c.ellipse(648,360,622-inset,332-inset,0,0,Math.PI*2)
    c.strokeStyle=inset===24?'#fff8dc35':rail
    c.lineWidth=inset===0?4:1.5
    c.stroke()
  }
  for(let i=0;i<96;i++){
    const a=i*Math.PI/48
    disc(c,648+606*Math.cos(a),360+316*Math.sin(a),i%4?1.4:3,rail)
  }
}
function seat(c,p,{x,y},turn,dealer,{panel='#0c1f2c',accent=gold,face='sans'}){
  const color=p.color||seatColor(p.id),active=p.id===turn
  c.save()
  c.translate(x,y)
  if(active)round(c,-155,-55,310,110,55,accent)
  round(c,-150,-50,300,100,50,panel,active?cream:color,2)
  disc(c,-99,0,40,color)
  ring(c,-99,0,35,2,panel)
  text(c,p.score,-99,12,35,{color:panel,max:64})
  text(c,p.name,32,-6,29,{color,max:186,face})
  text(c,p.online===false?'Offline':p.badge??'',32,29,26,{color:active?accent:cream,max:184})
  if(p.id===dealer){
    disc(c,-136,-33,20,cream)
    text(c,'D',-136,-24,26,{color:panel})
  }
  c.restore()
}
export function trickTable(c,{seats,trick=[],turn,dealer,now,collect,style={},decorate}){
  const loc=seatLayout(seats.length)
  const place=id=>loc[seats.findIndex(p=>p.id===id)]
  const to=collect&&place(collect.id)
  const f=collect?clamp((now-collect.at)/460,0,1):0
  const sweep=f*f*(3-2*f)
  felt(c,style)
  decorate?.(c)
  for(const {id,card,at} of trick){
    const {x,y,u,v}=place(id)
    const arrive=1-Math.pow(1-clamp((now-at)/260,0,1),3)
    const w=seats.length>5?98:120
    drawCard(c,card,mix(mix(x,u,arrive),to?.x??u,sweep),mix(mix(y,v,arrive),to?.y??v,sweep),
      w*(.8+arrive*.2-sweep*.24),{angle:(x-648)*.00013+(1-arrive)*.32+sweep*.28,
        glow:collect?.id===id&&now>=at+260?style.accent||gold:null})
  }
  seats.forEach((p,i)=>seat(c,p,loc[i],turn,dealer,style))
}
