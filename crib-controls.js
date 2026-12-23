import {paintCrib,cribCover,ranks,suits,pegs} from './crib-view.js'

const $=id=>document.getElementById(id)
const face=c=>ranks[c%13]+suits[Math.floor(c/13)]
const pipRows=[[],[1],[1,1],[1,1,1],[2,2],[2,1,2],[2,2,2],[2,1,2,2],[2,1,2,1,2],[2,2,1,2,2],[2,3,3,2]]
function mark(parent,style,text){
  const el=document.createElement('span')
  el.className=style
  el.textContent=text
  parent.append(el)
  return el
}
function playingCard(c,index,size,starter){
  const b=document.createElement('button')
  const rank=c%13,suit=Math.floor(c/13),symbol=suits[suit]
  const offset=index-(size-1)/2
  b.setAttribute('aria-label',(starter?'Starter ':'')+ranks[rank]+' of '+['spades','hearts','diamonds','clubs'][suit])
  b.style.setProperty('--angle',offset*3.2+'deg')
  b.style.setProperty('--drop',offset*offset*.66+'cqw')
  const card=mark(b,'cardFace'+(suit===1||suit===2?' red':''),'')
  mark(card,'corner',ranks[rank]+'\n'+symbol)
  mark(card,'corner bottom',ranks[rank]+'\n'+symbol)
  const center=mark(card,'pips','')
  if(rank>=10)mark(center,'royal',['♞','♛','♚'][rank-10])
  else for(const n of pipRows[rank+1]){
    const row=mark(center,'pipRow','')
    for(let i=0;i<n;i++)mark(row,'',symbol)
  }
  if(starter)mark(card,'starterTag','Starter')
  return b
}
export function cribControls(send){
  cribCover($('cribArt').getContext('2d'))
  const selected=new Set()
  let answer=''
  function setAnswer(value){
    answer=value
    $('cribCheck').disabled=!value
    $('cribCheck').textContent=value?'Check '+value+(value==='1'?' point':' points'):'Check count'
  }
  for(const n of [1,2,3,4,5,6,7,8,9,0]){
    const b=document.createElement('button')
    b.textContent=n
    b.onclick=()=>setAnswer(answer&&Number(answer+n)<=29?String(Number(answer+n)):String(n))
    $('cribKeys').append(b)
  }
  $('cribClear').onclick=()=>setAnswer('')
  function reset(){
    selected.clear()
    $('cribPad').hidden=true
    $('cribHand').replaceChildren()
  }
  function update(r,player){
    const g=r.game
    if(!player){
      paintCrib($('arenaCanvas').getContext('2d'),r)
      return
    }
    $('cribPad').hidden=false
    const me=g.seats.findIndex(s=>s.id===r.me)
    const dealer=g.seats[g.dealer]
    const need=g.hand.length-4
    const discard=g.phase==='discard'&&need>0
    const play=g.phase==='peg'&&g.turn===me
    if(!discard)selected.clear()
    $('cribScores').replaceChildren(...g.scores.map((score,i)=>{
      const el=document.createElement('span')
      el.style.color=pegs[i]
      const names=g.seats.filter(s=>s.team===i).map(s=>s.id===r.me?'You':s.name)
      el.textContent=names.join(' + ')+' · '+score
      return el
    }))
    $('cribOwner').textContent=(me===g.dealer?'Your crib':dealer.name+'’s crib')+
      (g.starter===null?'':'   ·   Starter '+face(g.starter))
    $('cribPile').textContent=g.show?'':g.pile.map(face).join('  ')
    const claim=g.phase==='claim'&&g.turn===me
    $('cribClaim').hidden=!claim
    if(!claim)setAnswer('')
    $('cribCheck').onclick=()=>{
      if(!claim||!answer)return
      send({type:'claim',deal:g.deal,index:g.show.index,points:Number(answer)})
      setAnswer('')
    }
    $('cribNote').textContent=claim?(g.hint||'Include the starter in your total'):g.note
    const prompt=discard?'Select '+need+(need===1?' card':' cards')+' for the crib':
      g.phase==='discard'?'Waiting for discards':play?'Play a card · Count '+g.count:
      g.phase==='peg'?g.status+' · Count '+g.count:g.status
    $('cribPrompt').textContent=claim?(g.show.crib?'Count your crib':'Count your hand'):prompt
    const submit=$('cribSubmit')
    submit.hidden=!discard
    submit.disabled=selected.size!==need
    submit.onclick=()=>send({type:'discard',cards:[...selected],deal:g.deal})
    const cards=g.show?[...g.show.cards,g.starter]:g.hand
    $('cribHand').hidden=!cards.length
    $('cribHand').style.setProperty('--step',(cards.length===6?13:cards.length===5?16:20)+'cqw')
    $('cribHand').replaceChildren(...cards.map((c,i)=>{
      const b=playingCard(c,i,cards.length,!!g.show&&i===4)
      b.disabled=!discard&&!g.legal.includes(c)
      b.classList.toggle('blocked',play&&b.disabled)
      b.setAttribute('aria-pressed',selected.has(c))
      b.onclick=()=>{
        if(play)return send({type:'play',card:c,deal:g.deal})
        if(!selected.delete(c)&&selected.size<need)selected.add(c)
        b.setAttribute('aria-pressed',selected.has(c))
        submit.disabled=selected.size!==need
      }
      return b
    }))
  }
  return {update,reset}
}
