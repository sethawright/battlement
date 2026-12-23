import {ranks,suits,rank,suit,red,cardName} from './cards.js'

function mark(parent,style,text=''){
  const el=document.createElement('span')
  el.className=style
  el.textContent=text
  parent.append(el)
  return el
}
const rows=[[],[1],[1,1],[1,1,1],[2,2],[2,1,2],[2,2,2],[2,1,2,2],[2,1,2,1,2],[2,2,1,2,2],[2,3,3,2]]
// A card for phone controls. Size it with the --card width on any ancestor.
// id null shows the back. The caller adds click or pointer handlers.
export function cardElement(id,tag='button'){
  const el=document.createElement(tag)
  el.className='playCard'
  if(tag==='button')el.type='button'
  if(id===null){
    el.classList.add('faceDown')
    el.setAttribute('aria-label','Face-down card')
    return el
  }
  el.dataset.card=id
  el.setAttribute('aria-label',cardName(id))
  if(red(id))el.classList.add('red')
  const symbol=suits[suit(id)],n=rank(id)+1
  mark(el,'cardCorner',ranks[n-1]+'\n'+symbol)
  const center=mark(el,'cardCenter')
  if(n>10)mark(center,'cardRoyal',['♞','♛','♚'][n-11])
  else if(n===1)mark(center,'cardRoyal',symbol)
  else for(const count of rows[n]){
    const row=mark(center,'cardRow')
    for(let i=0;i<count;i++)mark(row,'',symbol)
  }
  mark(el,'cardCorner cardBottom',ranks[n-1]+'\n'+symbol)
  return el
}
