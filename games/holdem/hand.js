import {high,suit} from '../../kit/cards.js'

const names=['High card','Pair','Two pair','Three of a kind','Straight','Flush','Full house','Four of a kind','Straight flush']
const descending=(a,b)=>high(b)-high(a)

function straight(cards){
  const unique=cards.filter((c,i)=>!i||high(c)!==high(cards[i-1]))
  if(high(unique[0])===13)unique.push(unique[0])
  for(let i=4;i<unique.length;i++){
    if(high(unique[i-4])-(i===unique.length-1&&high(unique[i])===13?0:high(unique[i]))===4)
      return unique.slice(i-4,i+1)
  }
}

// Within a category the five ranks in comparison order form a base-14 number.
export function evaluate(cards){
  const sorted=[...cards].sort(descending)
  const groups=Array.from({length:14},()=>[]),suits=[[],[],[],[]]
  for(const c of sorted){
    groups[high(c)].push(c)
    suits[suit(c)].push(c)
  }
  const result=(kind,five)=>{
    const best=five.slice(0,5)
    return {name:names[kind],best,score:best.reduce((n,c)=>n*14+high(c),kind)}
  }
  const flush=suits.find(a=>a.length>=5)
  const steel=flush&&straight(flush)
  if(steel)return result(8,steel)
  const [a,b]=groups.reverse().sort((a,b)=>b.length-a.length)
  const rest=(...skip)=>sorted.filter(c=>!skip.includes(high(c)))
  if(a.length===4)return result(7,a.concat(rest(high(a[0]))))
  if(a.length===3&&b.length>=2)return result(6,a.concat(b))
  if(flush)return result(5,flush)
  const run=straight(sorted)
  if(run)return result(4,run)
  if(a.length===2&&b.length===2)return result(2,a.concat(b,rest(high(a[0]),high(b[0]))))
  return result(a.length===3?3:a.length-1,a.concat(rest(high(a[0]))))
}
