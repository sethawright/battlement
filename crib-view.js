export const ranks=['A','2','3','4','5','6','7','8','9','10','J','Q','K']
export const suits=['♠','♥','♦','♣']
export const pegs=['#ff997b','#88d9ff','#fdd368']
const gold='#ffda83',cream='#fff5d9',ink='#152239'
function box(c,x,y,w,h,color){
  c.fillStyle=color
  c.fillRect(x,y,w,h)
}
function text(c,s,x,y,size,color=cream,max=1200){
  c.textAlign='center'
  c.font='bold '+size+'px monospace'
  c.fillStyle=color
  c.fillText(String(s),x,y,max)
}
function card(c,id,x,y){
  box(c,x-48,y+6,104,146,'#0d292b')
  box(c,x-53,y-1,106,148,'#7d6546')
  box(c,x-51,y+1,102,144,cream)
  if(id===null){
    box(c,x-46,y+6,92,134,'#a13b41')
    for(let i=0;i<5;i++)text(c,'◆ ◆ ◆',x,y+27+i*25,18,gold)
    return
  }
  const suit=Math.floor(id/13),color=suit===1||suit===2?'#be323c':ink
  text(c,ranks[id%13],x-32,y+29,26,color)
  text(c,suits[suit],x-32,y+50,20,color)
  text(c,suits[suit],x,y+94,56,color)
  text(c,ranks[id%13],x+32,y+135,26,color)
}
export function cribCover(c){
  box(c,0,0,512,144,'#12524d')
  for(let i=0;i<25;i++)for(const y of [9,128])box(c,12+i*20,y,8,8,gold)
  c.save()
  c.scale(.75,.75)
  card(c,4,69,22)
  card(c,23,614,22)
  c.restore()
}
export function paintCrib(c,{game:g,players}){
  box(c,0,0,1296,720,'#113e3e')
  box(c,0,0,1296,188,'#392937')
  const rows=g.scores.length
  g.scores.forEach((score,i)=>{
    const y=94+(i-(rows-1)/2)*56
    const name=g.seats.length===4?'TEAM '+(i+1):g.seats[i].name
    text(c,name,118,y+10,30,pegs[i],205)
    for(let j=0;j<=120;j++){
      const x=240+j*7+Math.floor(j/5)*4
      box(c,x,y-4,5,9,j<=score?pegs[i]:'#73565a')
      if(j===score)box(c,x-3,y-13,11,26,cream)
    }
    text(c,score,1225,y+12,40,pegs[i])
  })
  for(const [i,s] of g.seats.entries()){
    const w=1296/g.seats.length,x=w*(i+.5),active=g.turn===i
    box(c,x-w/2+8,201,w-16,100,active?'#246b5c':'#132e38')
    const offline=!players.find(p=>p.id===s.id)?.online
    text(c,s.name+(s.bot?' · BOT':''),x,242,34,pegs[s.team],w-32)
    const detail=g.phase==='discard'?(g.remaining[i]===4?'READY':'CHOOSING'):active?(g.phase==='claim'?'COUNTING':'TO PLAY'):g.show?'':g.remaining[i]+' LEFT'
    const badges=[g.dealer===i?'DEALER':'',offline?'OFFLINE':detail]
    text(c,badges.filter(Boolean).join(' · '),x,282,24,cream,w-32)
  }
  text(c,'STARTER',112,363,26,gold)
  card(c,g.starter,112,388)
  const cards=g.show?.cards??g.pile
  const gap=Math.min(122,782/Math.max(1,cards.length-1))
  if(g.phase==='discard'){
    text(c,'Send '+(g.seats.length===2?'two cards':'one card')+' to the crib',657,443,43)
    text(c,g.seats[g.dealer].name+' owns the crib',657,502,32,gold)
  }else{
    text(c,g.show?g.status:'PLAYED CARDS',652,349,30,gold,830)
    cards.forEach((id,i)=>{
      const offset=i-(cards.length-1)/2
      c.save()
      c.translate(652+offset*(g.show?99:gap),g.show?459+offset*offset*6:461)
      if(g.show){
        c.rotate(offset*.095)
        c.scale(1.2,1.2)
      }
      card(c,id,0,-73)
      c.restore()
    })
  }
  text(c,'DEAL '+g.deal,1170,363,26,gold)
  text(c,g.show?'GOAL':'COUNT',1170,433,27)
  text(c,g.show?121:g.count,1170,514,76,gold)
  box(c,0,589,1296,131,ink)
  text(c,g.note,648,644,34,cream,1220)
  text(c,g.phase==='results'?g.status:g.manual?'MANUAL COUNT · FIRST TO 121':'FIRST TO 121',648,693,29,gold)
}
