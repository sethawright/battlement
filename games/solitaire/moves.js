import {rank,suit,red} from '../../kit/cards.js'

// Seven columns, waste, four suits. Stock is separate.
export function targets(piles,from,index){
  const pile=piles[from],card=pile[index],out=[]
  if(card==null||from>=7&&index!==pile.length-1)return out
  const home=8+suit(card)
  if(index===pile.length-1&&piles[home].length===rank(card))out.push(home)
  for(let i=0;i<7;i++){
    if(i===from)continue
    const top=piles[i].at(-1)
    if(top==null?rank(card)===12:red(top)!==red(card)&&rank(top)===rank(card)+1)out.push(i)
  }
  return out
}

export function hint({piles,stock}){
  let best,score=0
  for(let from=7;from>=0;from--){
    const pile=piles[from]
    for(let index=0;index<pile.length;index++){
      const card=pile[index]
      if(card==null)continue
      for(const to of targets(piles,from,index)){
        const exposes=index>0&&pile[index-1]===null
        const safe=rank(card)<2||piles.slice(8).every((p,i)=>red(i*13)===red(card)||p.length>=rank(card))
        const value=to>=8&&safe?50:exposes?30+index:from===7?20:to>=8?15:
          index===0&&piles[to].length?10:0
        if(value>score){
          best={type:'move',from,index,to}
          score=value
        }
      }
    }
  }
  return best??(stock||piles[7].length?{type:'draw'}:null)
}

export function clock(seconds){
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
}
