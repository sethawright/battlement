import {paintBack,backCover} from './back-view.js'

const $=id=>document.getElementById(id)
const color=id=>id?'Blue':'White'

export function backControls(send){
  backCover($('backArt').getContext('2d'))
  const pad=$('backPad'),board=$('backBoard'),prompt=$('backPrompt')
  const ghost=$('backGhost'),roll=$('backRoll'),off=$('backOff'),bar=$('backBar')
  // Each whole point is a hit area, even when its stack is only one checker.
  const points=[off]
  for(let p=1;p<=24;p++){
    const b=document.createElement('button')
    const col=p>12?p-12:13-p
    b.className='point '+(p>12?'upper':'lower')
    b.style.setProperty('--slot',col+(col>6?1:0))
    b.dataset.number=p
    board.append(b)
    points.push(b)
  }
  points.push(bar)
  points.forEach((b,i)=>b.dataset.point=i)
  let room,selected=null,drag=null,hover=null,pending=false
  const mine=()=>room&&room.game.turn===room.me&&!pending
  const canLift=p=>mine()&&room.game.moves.some(m=>m.from===p)
  const moveTo=p=>room.game.moves.find(m=>m.from===selected&&m.to===p)
  function preview(){
    send({type:'preview',step:room.game.step,from:selected,to:hover})
  }
  function clearDrag(){
    ghost.hidden=true
    if(drag)points[drag.from].classList.remove('lifted')
    drag=null
    if(hover!==null)points[hover].classList.remove('over')
    hover=null
  }
  function reset(){
    clearDrag()
    selected=room=null
    pending=false
    pad.hidden=true
  }
  function highlight(){
    const g=room.game
    points.forEach((b,p)=>{
      const source=canLift(p),target=mine()&&!!moveTo(p)
      b.classList.toggle('source',source)
      b.classList.toggle('target',target)
      b.classList.toggle('selected',p===selected)
      b.tabIndex=source||target?0:-1
      b.setAttribute('aria-pressed',p===selected)
    })
    prompt.textContent=!mine()?g.status:g.phase==='roll'?'Your turn':
      g.bar[room.me]?'Re-enter from the bar':selected===null?'Drag a checker':'Drop on a lit point'
  }
  function select(p){
    selected=p
    highlight()
    preview()
  }
  function commit(move){
    pending=true
    selected=null
    highlight()
    send({type:'checker',step:room.game.step,...move})
  }
  function tap(p){
    if(!mine())return
    const move=moveTo(p)
    if(move)commit(move)
    else if(canLift(p))select(selected===p?null:p)
    else if(selected!==null)select(null)
  }
  function pointAt(e){
    const node=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-point]')
    return node&&pad.contains(node)?Number(node.dataset.point):null
  }
  pad.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0||drag||!mine()||room.game.phase!=='move')return
    const from=pointAt(e)
    if(from===null)return
    e.preventDefault()
    const lifting=canLift(from)&&!moveTo(from)
    drag={id:e.pointerId,from,x:e.clientX,y:e.clientY,lifting,moved:false,previous:selected}
    pad.setPointerCapture(e.pointerId)
    if(lifting)select(from)
  }
  pad.onpointermove=e=>{
    if(!drag||e.pointerId!==drag.id)return
    if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return
    if(!drag.moved&&!drag.lifting&&canLift(drag.from)){
      drag.lifting=true
      select(drag.from)
    }
    drag.moved=true
    if(!drag.lifting)return
    points[drag.from].classList.add('lifted')
    ghost.hidden=false
    ghost.style.left=e.clientX+'px'
    ghost.style.top=e.clientY+'px'
    const p=pointAt(e),next=moveTo(p)?p:null
    if(hover===next)return
    if(hover!==null)points[hover].classList.remove('over')
    hover=next
    if(hover!==null)points[hover].classList.add('over')
    preview()
  }
  pad.onpointerup=e=>{
    if(!drag||e.pointerId!==drag.id)return
    const {from,moved,lifting,previous}=drag,p=pointAt(e)
    clearDrag()
    if(moved&&lifting){
      const move=moveTo(p)
      if(move)commit(move)
      else select(null)
    }else if(!moved&&from===p){
      if(!lifting)tap(p)
      else if(previous===p)select(null)
    }else select(null)
  }
  pad.onpointercancel=pad.onlostpointercapture=e=>{
    if(drag?.id===e.pointerId){clearDrag();select(null)}
  }
  // Keyboard and assistive activation dispatch clicks without a pointer.
  for(const b of points)b.onclick=e=>{if(!e.detail)tap(Number(b.dataset.point))}
  roll.onclick=()=>{
    if(!mine()||room.game.phase!=='roll')return
    pending=true
    roll.disabled=true
    send({type:'roll',step:room.game.step})
  }
  function stack(button,n,id){
    button.replaceChildren()
    for(let i=0;i<Math.min(n,4);i++){
      const chip=document.createElement('span')
      chip.className='checker '+color(id)
      if(i===3&&n>4)chip.textContent=n
      button.append(chip)
    }
  }
  function update(r,player){
    const g=r.game
    if(!player||g.phase==='results'){
      reset()
      paintBack($('arenaCanvas').getContext('2d'),r,g.preview?.from,g.preview?.to)
      return
    }
    if(room&&room.game.step===g.step&&room.code===r.code&&r.me===room.me)return
    reset()
    room=r
    pad.hidden=false
    pad.dataset.color=color(r.me)
    ghost.className='checker '+color(r.me)
    $('backSide').textContent=r.me?'Blue · 1 → 24':'White · 24 → 1'
    roll.hidden=!mine()||g.phase!=='roll'
    roll.disabled=false
    $('backDice').textContent=g.dice.map(d=>String.fromCodePoint(0x267f+d)).join(' ')
    $('backDice').setAttribute('aria-label','Dice '+g.dice.join(', '))
    off.textContent='Off · '+g.off[r.me]+'/15'
    for(let i=1;i<=24;i++){
      const n=Math.abs(g.points[i]),id=g.points[i]<0?1:0
      stack(points[i],n,id)
      points[i].setAttribute('aria-label','Point '+i+(n?', '+n+' '+color(id):', empty'))
    }
    bar.replaceChildren()
    for(const id of [1-r.me,r.me])if(g.bar[id]){
      const chip=document.createElement('span')
      chip.className='checker '+color(id)
      chip.textContent=g.bar[id]
      bar.append(chip)
    }
    bar.setAttribute('aria-label','Bar, '+g.bar[r.me]+' of yours')
    highlight()
  }
  return {update,reset}
}
