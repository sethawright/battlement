import {box,round,text,gold} from './draw.js'
import {ranks,suits,rank,suit,red} from './cards.js'

const pips=[[],[[0,0]],[[0,-1],[0,1]],[[0,-1],[0,0],[0,1]],
  [[-1,-1],[1,-1],[-1,1],[1,1]],[[-1,-1],[1,-1],[0,0],[-1,1],[1,1]],
  [[-1,-1],[1,-1],[-1,0],[1,0],[-1,1],[1,1]],[[-1,-1],[1,-1],[0,-.5],[-1,0],[1,0],[-1,1],[1,1]],
  [[-1,-1],[1,-1],[0,-.5],[-1,0],[1,0],[0,.5],[-1,1],[1,1]],
  [[-1,-1],[1,-1],[-1,-.34],[1,-.34],[0,0],[-1,.34],[1,.34],[-1,1],[1,1]],
  [[-1,-1],[1,-1],[0,-.67],[-1,-.34],[1,-.34],[-1,.34],[1,.34],[0,.67],[-1,1],[1,1]]]
export const cardRatio=1.42

// Draws a card centered on x,y. id null shows the back. Options: angle in
// radians, glow for a highlight color and dim for cards out of play.
export function drawCard(c,id,x,y,w=100,{angle=0,glow,dim=false,back='#a33b46'}={}){
  const h=w*cardRatio,r=w*.09
  c.save()
  c.translate(x,y)
  if(angle)c.rotate(angle)
  round(c,-w/2+w*.03,-h/2+w*.06,w,h,r,'#0006')
  if(glow)round(c,-w/2-w*.05,-h/2-w*.05,w*1.1,h+w*.1,r*1.4,glow)
  round(c,-w/2,-h/2,w,h,r,'#fffaf0','#b39d7d',Math.max(1,w*.015))
  if(id===null||id===undefined){
    round(c,-w*.43,-h/2+w*.07,w*.86,h-w*.14,r*.7,back)
    for(let i=0;i<4;i++)for(let j=0;j<6;j++){
      text(c,'◆',(i-1.5)*w*.2,(j-2.5)*h*.142+w*.05,w*.13,{color:j%2===i%2?'#ffe3a0':'#ffffff55'})
    }
  }else{
    const color=red(id)?'#c62f3f':'#1b2238',mark=suits[suit(id)],n=rank(id)+1
    for(const turn of [0,Math.PI]){
      c.save()
      if(turn)c.rotate(turn)
      text(c,ranks[n-1],-w*.34,-h*.33,w*.27,{color,face:'serif',max:w*.28})
      text(c,mark,-w*.34,-h*.17,w*.23,{color,face:'serif'})
      c.restore()
    }
    if(n===1)text(c,mark,0,w*.23,w*.66,{color,face:'serif'})
    else if(n<=10)for(const [px,py] of pips[n]){
      text(c,mark,px*w*.15,py*h*.3+w*.09,w*.25,{color,face:'serif'})
    }else{
      round(c,-w*.21,-h*.34,w*.42,h*.68,w*.05,red(id)?'#f9dcd2':'#d9e0f2',color,Math.max(1,w*.012))
      box(c,-w*.21,-w*.02,w*.42,w*.04,gold)
      text(c,['♞','♛','♚'][n-11],0,-w*.07,w*.38,{color,face:'serif'})
      c.save()
      c.rotate(Math.PI)
      text(c,['♞','♛','♚'][n-11],0,-w*.07,w*.38,{color,face:'serif'})
      c.restore()
    }
  }
  if(dim)round(c,-w/2,-h/2,w,h,r,'#0b122677')
  c.restore()
}
// Spread cards evenly around x. Returns the center of each card.
export function fan(count,x,width,step){
  const gap=Math.min(step,count>1?width/(count-1):0)
  return Array.from({length:count},(_,i)=>x+(i-(count-1)/2)*gap)
}
