import {backControls} from './back-controls.js'
import {cribControls} from './crib-controls.js'
import {chessControls} from './chess-controls.js'
import {resultAction,rebuildMs,scoreFrame,wipeMs,phases,colors,symbols,key,xy,compare,owner} from './rules.js'
import {sound,unlockAudio,silence} from './audio.js'
import {display} from './view.js'
import {games,categories} from './games.js'
import {tableControls,buildPicker} from './table.js'
import {seatColor} from './kit/draw.js'
import {edges,neon} from './crosscourt.js'
import {skyControls} from './sky-controls.js'
import {skyCover} from './sky-view.js'
import {courtControls} from './court-controls.js'
import {courtArt,panorama} from './panorama.js'

const $=id=>document.getElementById(id)
panorama($('scene'))
courtArt($('courtArt'))
skyCover($('skyArt').getContext('2d'))
let socket,session=JSON.parse(sessionStorage.room||'null'),state,ip,aim,drag
const send=data=>{if(socket?.readyState===1)socket.send(JSON.stringify(data))}
const arcade={backgammon:backControls(send),cribbage:cribControls(send),chess:chessControls(send),crosscourt:courtControls(send),skytilt:skyControls(send)}
for(const [kind,g] of Object.entries(games))if(g.module)arcade[kind]=tableControls(kind,send)
function resetArcade(){
  for(const mode of Object.values(arcade))mode.reset()
  $('slider').hidden=$('flight').hidden=$('table').hidden=true
}
const params=new URLSearchParams(location.search)
const code=params.get('room')
if(code&&session?.code!==code)session=null
if(code){
  const kind=params.get('game')
  if(Object.hasOwn(games,kind))$('joinTitle').textContent='Join '+games[kind].title
  $('code').value=code
  $('picker').hidden=true
  $('pickOther').hidden=false
}
function connect(){
  socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host)
  socket.onopen=()=>{
    document.body.classList.remove('offline')
    $('status').textContent='● Connected'
    if(session)send(session)
  }
  socket.onclose=()=>{
    clearKeys();resetArcade();silence()
    document.body.classList.add('offline')
    $('status').textContent='Reconnecting…'
    setTimeout(connect,900)
  }
  socket.onmessage=e=>{
    const data=JSON.parse(e.data)
    if(data.error){
      clearKeys();resetArcade();silence()
      document.body.classList.remove('watching','playing','laptop','modern')
      document.documentElement.classList.remove('in-game')
      $('options').hidden=true
      session=null;state=null
      sessionStorage.removeItem('room')
      $('error').textContent=data.error
      txt('brand','✦ GAME ROOM')
      $('home').hidden=false
      $('tv').hidden=$('pad').hidden=$('exit').hidden=true
      return
    }
    if(data.token){session.token=data.token;return}
    if('ip' in data){ip=data.ip;return}
    if(!data.code||!session)return
    if(session.type==='create'){
      session={type:'join',code:data.code}
      history.pushState({watch:data.code},'')
    }
    if(!state||state.code!==data.code)sessionStorage.room=JSON.stringify(session)
    if(document.documentElement.classList.contains('in-game')!==!!data.game){
      document.documentElement.classList.toggle('in-game',!!data.game)
      $('options').open=false
      document.activeElement?.blur()
      window.scrollTo(0,0)
    }
    $('options').hidden=false
    const mode=arcade[data.kind]
    const title=games[data.kind]?.title||'Battlement'
    txt('brand',title.toUpperCase())
    if(!data.game&&state?.game)resetArcade()
    sound(data,state,clock,preparing)
    $('error').textContent=''
    $('home').hidden=true
    $('exit').hidden=false
    const me=data.players.find(p=>p.id===data.me)
    const tabletop=['backgammon','chess','cribbage'].includes(data.kind)
    $('keyboard').parentElement.hidden=tabletop
    const modern=!!games[data.kind]?.module
    $('pad').hidden=!me||(tabletop||modern)&&!!data.game
    $('endGame').hidden=!modern||!data.game||data.game.phase==='results'||data.me===null||data.me!==data.leader
    const laptop=me&&data.game&&(tabletop||$('keyboard').checked)
    $('tv').hidden=!!me&&!laptop
    document.body.classList.toggle('laptop',!!laptop)
    document.body.classList.toggle('playing',!!me&&!!data.game)
    document.body.classList.toggle('modern',modern&&!!data.game)
    if(modern&&me&&data.game)tableFrame(data,me)
    if(mode&&data.game)mode.update(data,me,!me||laptop)
    else {
      hide('slider',true)
      if(me)controller(data,me)
    }
    if(!me||laptop)screenView(data)
    else document.body.classList.remove('watching')
    state=data
  }
}
connect()
function enter(type,play=false,kind){
  unlockAudio(play)
  session={type,play,kind,name:$('name').value,code:$('code').value.trim().toUpperCase()}
  send(session)
}
buildPicker(categories,kind=>enter('create',false,kind))
// Only the display pushes spectator rooms. Never store controller tokens
// in history. A reload ends the old spectator socket before rejoining.
window.addEventListener('popstate',e=>{
  if(e.state?.watch)sessionStorage.room=JSON.stringify({type:'join',code:e.state.watch})
  else if(session?.type==='join'&&!session.play)sessionStorage.removeItem('room')
  else return
  location.reload()
})
$('pickOther').onclick=()=>location.assign('/')
$('watch').onclick=()=>enter('join')
document.querySelector('form').onsubmit=e=>{e.preventDefault();enter('join',true)}
$('exit').onclick=()=>{
  if(history.state?.watch&&!session?.play)return history.back()
  send({type:'leave'})
  sessionStorage.removeItem('room')
  location.assign('/')
}
$('full').hidden=!document.fullscreenEnabled
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
const txt=(id,s)=>{if($(id).textContent!==s)$(id).textContent=s}
const hide=(id,flag)=>$(id).hidden=!!flag
// Name, room and result buttons around the controllers in games/.
function tableFrame(r,p){
  const g=r.game,final=g.phase==='results',leads=r.me===r.leader
  $('table').style.setProperty('--player',seatColor(p.id))
  txt('tableName',p.name)
  txt('tableRoom',games[r.kind].title+' · '+r.code)
  hide('tableEnd',!final)
  $('table').classList.toggle('finished',final)
  if(!final)return
  txt('tableResult',g.status)
  txt('tableAgain',resultAction(r))
  hide('tableLobby',!leads)
  const waiting=r.players.filter(q=>!q.ready||!q.online)
  txt('tableWait',waiting.some(q=>q.id!==p.id)?'Waiting for '+waiting.filter(q=>q.id!==p.id).map(q=>q.name).join(', '):'')
}
$('tableAgain').onclick=()=>primary()
$('tableLobby').onclick=()=>send({type:'lobby'})
$('endGame').onclick=()=>{
  $('options').open=false
  send({type:'lobby'})
}
function gameSettings(r){
  const list=games[r.kind].options??[]
  hide('gameSettings',!list.length)
  if($('gameSettings').dataset.kind!==r.kind){
    $('gameSettings').dataset.kind=r.kind
    $('gameSettings').replaceChildren(...list.map(o=>{
      const el=document.createElement('label'),select=document.createElement('select')
      el.append(o.label,select)
      select.dataset.option=o.id
      select.append(...o.choices.map(([value,name],i)=>new Option(name,i)))
      select.onchange=()=>send({type:'option',id:o.id,value:o.choices[select.value][0]})
      return el
    }))
  }
  for(const o of list){
    $('gameSettings').querySelector(`[data-option="${o.id}"]`).value=o.choices.findIndex(([value])=>value===r.options[o.id])
  }
}
const label=p=>(symbols[p.id]??'■')+' '+p.name
const preparing=r=>r.game.phase==='battle'&&r.now<r.game.fireAt
const clock=r=>Math.max(0,Math.ceil(((preparing(r)?r.game.fireAt:r.game.until)-r.now)/1000))
$('keyboard').checked=localStorage.keyboard===undefined?matchMedia('(pointer:fine)').matches:localStorage.keyboard==='true'
$('keyboard').onchange=()=>{
  localStorage.keyboard=$('keyboard').checked

}
const instructions={
  choose:'Pick one of four keeps. Capture the others by enclosing them.',
  arm:'Place permanent 2 × 2 guns. Five quick blocked taps finish placement.',
  battle:'Aim for enemy walls and cannons.',
  retry:'No castles enclosed · '+rebuildMs/1000+' more seconds · No lives lost',
  last:'Four seconds to place your current piece. No new draws.',
  settle:'Cease fire · Clearing the rubble…',
  repair:'Enclose at least one castle. An X marks a blocked square.',
  tally:'2 per wall destroyed · 1 per enclosed tile · Home castle counts twice',
  results:'Ready up on your phone to play again.'
}
for(const id of ['reverse','contrast','still']){
  $(id).checked=localStorage[id]==='true'||(id==='still'&&matchMedia('(prefers-reduced-motion: reduce)').matches)
  $(id).onchange=()=>{
    document.body.classList.toggle(id,$(id).checked)
    localStorage[id]=$(id).checked
  }
  $(id).onchange()
}
for(const id of ['start','ready','bot'])$(id).onclick=()=>send({type:id})
$('cribMode').onchange=()=>send({type:'settings',manual:$('cribMode').value==='manual'})
$('rounds').onchange=$('layout').onchange=$('durability').onchange=()=>send({type:'settings',gunHP:+$('durability').value,rounds:+$('rounds').value,delta:!!$('layout').value})
function roster(r,id,edit=false){
  $(id).replaceChildren(...r.players.map(p=>{
    const el=document.createElement('div')
    const court=r.kind==='crosscourt'
    el.style.color=games[r.kind].module?seatColor(p.id):(court?neon:colors)[p.id]??'#89ebc1'
    el.textContent=(r.kind==='cribbage'?(r.players.indexOf(p)+1)+' · '+p.name:court?edges[p.id]+' · '+p.name:games[r.kind].module?p.name:label(p))+(p.bot?' · BOT':'')+(!p.online?' · offline':p.ready?' ✓':' …')
    if(edit&&p.bot){
      const remove=document.createElement('button')
      remove.className='mini outline'
      remove.textContent='Remove'
      remove.onclick=()=>send({type:'remove',id:p.id})
      el.append(remove)
    }
    return el
  }))
}
function standings(g){
  const sorted=[...g.boards].sort(compare)
  const top=sorted[0]
  if(sorted.every(b=>b.out))return {sorted,title:'No survivors',reason:'All forts fell'}
  const winners=sorted.filter(b=>!b.out&&b.score===top.score)
  const title=winners.map(b=>b.name).join(' & ')+(winners.length>1?' share victory':' wins!')
  return {sorted,title,reason:sorted[1].out?'Last fort standing':winners.length>1?'Tied among survivors':'Highest surviving score'}
}
function phaseTitle(r){
  const g=r.game
  if(g.phase==='choose'&&g.boards.every(b=>b.locked))return 'Building forts'
  if(g.phase==='battle'&&g.round===g.rounds)return preparing(r)?'Final battle · Aim':'Final battle'
  if(preparing(r))return 'Take aim'
  if(g.phase==='repair'&&g.rescues)return 'Extra rebuild '+g.rescues
  return phases[g.phase]
}
let held,aimPhase
function stop(){clearInterval(held);held=null}
function controller(r,p){
  const g=r.game,b=g?.boards.find(b=>b.id===p.id),phase=g?.phase
  const final=phase==='results',leader=p.id===r.leader
  const playing=!!g
  const config=games[r.kind]||games.battlement, paddle=r.kind==='crosscourt'
  const stamp=g?g.round+phase:'lobby'
  if(aimPhase!==stamp){
    aimPhase=stamp;clearKeys()
    if(g){
      const [x,y]=xy(b.at)
      aim=b.aim?{...b.aim}:{x,y}
    }
  }
  const tint=config.module?seatColor(p.id):(paddle?neon:colors)[p.id]??'#89ebc1'
  $('pad').style.setProperty('--player',tint)
  $('identity').style.color=tint
  txt('identity',r.code+' / '+(paddle?edges[p.id]+' · '+p.name:label(p))+(g?' / '+scoreFrame(g,b,r.now).total+' pts · '+g.round+'/'+g.rounds:''))
  hide('standby',playing)
  hide('controls',!playing)
  document.body.classList.toggle('playing',playing)
  if(!playing){
    txt('message',config.title+' lobby')
    txt('brief',config.brief+(r.kind==='cribbage'?(r.manual?' Count your hand and crib. Pegging is automatic.':' Hands and crib are counted automatically.'):''))
    hide('cribSettings',r.kind!=='cribbage')
    $('cribMode').value=r.manual?'manual':'auto'
    roster(r,'crew',leader)
    hide('settings',!leader);hide('siegeSettings',!!arcade[r.kind]);hide('bot',config.bots===false||r.players.length>=config.seats)
    gameSettings(r)
    $('durability').value=r.gunHP
    $('rounds').value=r.rounds;$('layout').value=r.delta?'delta':''
    txt('ready',p.ready?'Ready ✓ · Undo':'Ready')
    hide('start',!leader)
    $('start').disabled=r.players.length<config.min||!r.players.every(q=>q.ready&&q.online)
    txt('feedback',leader?(r.players.length<config.min?(config.bots===false?'Invite '+config.min+' or more players.':'Invite players or add bots to fill '+config.min+' seats.'):'Everyone must be ready.'): 'Waiting for the room leader')
    return
  }
  const waiting=b.out||phase==='choose'&&b.locked||phase==='arm'&&!b.slots||
    phase==='last'&&b.shape===null||['settle','retry'].includes(phase)||phase==='tally'&&!b.offer
  track.disabled=!final&&waiting
  hide('actions',final?!leader:waiting||phase==='arm'||phase==='tally')
  if(final){
    txt('message',standings(g).title)
    txt('cue',r.players.filter(q=>q.ready).length+' / '+r.players.length+' READY')
    txt('fire',resultAction(r))
    txt('aux','Return to lobby')
    txt('feedback',b.score+' points · Best round +'+Math.max(...b.ledger.map(e=>e.points)))
    return
  }
  txt('message',phaseTitle(r)+' · '+clock(r)+'s')
  if(waiting){
    txt('cue',b.out?'ELIMINATED':phaseTitle(r))
    txt('fire',b.out?'Out':phase==='tally'?(b.revived?'Saved':'Score'):'Wait')
  }
  if(b.out){
    txt('feedback','Eliminated · '+b.score+' pts · Watch until the rematch')
    return
  }
  if(phase==='battle')txt('aux','Fast')
  let cue=phase==='retry'?'EXTRA TIME':waiting?'WAIT':'DRAG TO AIM',feedback=b.error||instructions[phase]
  if(phase==='choose'){
    if(b.locked){
      txt('message','Castle '+(b.home+1)+' locked')
      const waiting=g.boards.filter(q=>!q.locked).map(q=>q.name)
      txt('feedback',!b.safe.length?'Building walls…':waiting.length?'Waiting for '+waiting.join(' & '):'Ready for cannons')
      return
    }
    cue='KEEP '+(b.home+1)+' / '+b.keeps.length
    txt('aux','Next keep');txt('fire','Select')
    if(b.keeps.length===3)feedback='Rematch handicap · Three keeps and two starting guns.'
  }else if(phase==='arm'){
    cue=b.slots+' TO PLACE'
    txt('fire',b.slots?'Place':'Wait')
    if(!b.slots)feedback='Placement finished'
  }else if(preparing(r)){
    cue='AIM · '+clock(r)+'s'
    txt('fire','Fire')
    feedback='Line up your shot. Hold to fire at zero.'
  }else if(phase==='battle'){
    const n=b.guns.filter(a=>a.active&&a.ready<=r.now).length
    cue=n+' READY'
    txt('fire','Fire')
    const target=g.boards[owner(g.map,b.at)]
    feedback=b.error||(target?'Aiming at '+label(target):'Over the river')
  }else if(phase==='repair'||phase==='last'){
    cue=b.shape===null?'FULL':b.safe.length?b.safe.length+' SAFE':'KEEP EXPOSED'
    txt('aux','Rotate');txt('fire',waiting?'Wait':'Place')
    if(phase==='last'&&b.shape===null)feedback='Last piece finished · Waiting for the horn'
  }else if(phase==='tally'){
    const t=b.ledger.at(-1),count=scoreFrame(g,b,r.now)
    cue=b.offer?b.continues+' LEFT':count.label||'ROUND SCORE'
    txt('fire',b.offer?'Continue':b.revived?'Saved':'+'+count.total)
    feedback=b.offer?'Fort lost · Tap the pad or press Space to continue':
      b.revived?'Continuing with faster guns · '+b.continues+' continues left':
      count.label?count.label+' +'+count.value+' · '+t.area+' tiles · '+t.keeps+' held':'Checking walls…'
  }
  txt('cue',cue);txt('feedback',feedback)
}
const board=()=>state.game.boards.find(b=>b.id===state.me)
function act(type,fields={}){
  if(!state?.game||!aim)return
  const {round,phase}=state.game
  const position=phase==='battle'?aim:{at:key(Math.round(aim.x),Math.round(aim.y))}
  send({type,round,phase,...position,index:board().index,...fields})
}
function moveBy(dx,dy){
  const {map,phase}=state.game
  const edge=phase==='battle'?1/24:1
  aim.x=Math.min(map.width-edge,Math.max(0,aim.x+dx))
  aim.y=Math.min(map.height-edge,Math.max(0,aim.y+dy))
  act('aim')
}
const track=$('track'),center=$('fire')
// A drag can start on a label or pass over the feedback outside the track.
for(const event of ['selectstart','contextmenu','dragstart']){
  $('pad').addEventListener(event,e=>{
    if(document.body.classList.contains('playing'))e.preventDefault()
  })
}
let press,holdTimer
function cancelPress(){
  clearTimeout(holdTimer)
  if(press?.firing)stop()
  press=null
  center.classList.remove('pressed')
}
// The whole pad is one tap target. Only crossing the movement threshold
// converts a pending tap to a drag. A second finger can still fire while aiming.
const slop=7
const distance=(a,b)=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
track.onpointerdown=e=>{
  if(e.button!==0||!state?.game||press||track.disabled)return
  if(e.pointerType==='touch')e.preventDefault()
  track.setPointerCapture(e.pointerId)
  press={start:e,firing:false}
  center.classList.add('pressed')
  if(state.game.phase==='battle'){
    holdTimer=setTimeout(()=>{
      press.firing=true
      stop()
      primary()
      held=setInterval(()=>act('fire'),190)
    },220)
  }
}
function endTouch(e){
  if(drag?.pointerId===e.pointerId){drag=null;remainder.x=remainder.y=0}
  if(press?.start.pointerId!==e.pointerId)return
  const tap=e.type==='pointerup'&&!press.firing&&distance(e,press.start)<slop
  cancelPress()
  if(tap)primary()
}
track.onpointerup=track.onpointercancel=track.onlostpointercapture=endTouch
track.onpointermove=e=>{
  const phase=state?.game?.phase
  if(!['battle','arm','repair','last'].includes(phase))return
  if(press?.start.pointerId===e.pointerId){
    const start=press.start
    if(distance(e,start)<slop&&!press.firing)return
    if(!press.firing)cancelPress()
    if(!drag)drag=start
  }
  if(drag?.pointerId!==e.pointerId)return
  const dx=e.clientX-drag.clientX,dy=e.clientY-drag.clientY
  drag=e
  const scale=1.05*Number($('speed').value)/Math.min(track.clientWidth,track.clientHeight)
  if(phase==='battle'){
    const gain=44*scale*(fastPointer===null?1:3)*(Math.hypot(dx,dy)<3?.65:1)
    moveBy(dx*gain,dy*gain)
    return
  }
  // Accumulate fractional tile travel at a constant gain regardless of
  // touch sampling rate. A little hysteresis avoids bouncing on a grid edge.
  const gain=23*scale
  const x=gridStep('x',dx*gain),y=gridStep('y',dy*gain)
  if(x||y)moveBy(x,y)
}
const remainder={x:0,y:0}
function gridStep(axis,delta){
  remainder[axis]+=delta
  const n=Math.sign(remainder[axis])*Math.floor(Math.abs(remainder[axis])+.42)
  remainder[axis]-=n
  return n
}
track.oncontextmenu=e=>e.preventDefault()
track.onclick=e=>{if(e.detail===0&&!track.disabled)primary()}
let fastPointer=null
const aux=$('aux')
function releaseFast(){
  fastPointer=null
  aux.classList.remove('boosting')
}
aux.onpointerdown=e=>{
  if(state?.game?.phase!=='battle')return
  aux.setPointerCapture(e.pointerId)
  fastPointer=e.pointerId
  aux.classList.add('boosting')
}
aux.onlostpointercapture=releaseFast
aux.onclick=()=>{
  const g=state.game
  if(g.phase==='results')send({type:'lobby'})
  else if(g.phase==='choose')cycleHome(1)
  else if(['repair','last'].includes(g.phase))act('rotate')
}
function cycleHome(dir){
  act('cycle',{dir})
}
$('again').onclick=()=>{if(state?.game?.phase==='results')primary()}
$('backLobby').onclick=()=>{
  if(state?.game?.phase==='results'&&state.me===state.leader)send({type:'lobby'})
}
function primary(){
  const phase=state.game.phase
  if(phase==='results'){
    if(resultAction(state)!=='Rematch')return send({type:'ready'})
    // In a solo rematch the bots are already ready. Keep the server's
    // normal ready check by sending both actions on the same socket.
    if(!state.players.find(p=>p.id===state.me).ready)send({type:'ready'})
    return send({type:'start'})
  }
  if(phase==='tally'){
    if(board().offer)act('continue')
    return
  }
  act(phase==='battle'?'fire':phase==='choose'?'confirm':'place')
}
const directions={
  ArrowLeft:[-1,0],KeyA:[-1,0],ArrowRight:[1,0],KeyD:[1,0],
  ArrowUp:[0,-1],KeyW:[0,-1],ArrowDown:[0,1],KeyS:[0,1]
}
const keys=new Set()
let moving,lastFrame,repeatAt,fast=false
function direction(){
  const down=(arrow,letter)=>Number(keys.has(arrow)||keys.has(letter))
  return [down('ArrowRight','KeyD')-down('ArrowLeft','KeyA'),
          down('ArrowDown','KeyS')-down('ArrowUp','KeyW')]
}
// Combat moves in tiles per second. Build phases repeat whole grid steps.
function moveKeys(now){
  if(!keys.size||!state?.game)return
  const [dx,dy]=direction()
  const elapsed=Math.min(50,Math.max(0,now-lastFrame))
  lastFrame=Math.max(lastFrame,now)
  if(dx||dy){
    if(state.game.phase==='battle'){
      const distance=elapsed*(fast?48:16)*Number($('speed').value)/1000/Math.hypot(dx,dy)
      if(distance)moveBy(dx*distance,dy*distance)
    }else if(now>=repeatAt){
      moveBy(dx,dy)
      const interval=fast?35:65
      repeatAt=Math.max(now,repeatAt+interval)
    }
  }
  moving=requestAnimationFrame(moveKeys)
}
function clearKeys(){
  keys.clear()
  cancelAnimationFrame(moving)
  fast=false
  releaseFast()
  drag=null
  remainder.x=remainder.y=0
  cancelPress()
  stop()
}
window.addEventListener('keydown',e=>{
  if(!state?.game||state.me===null||e.ctrlKey||e.metaKey||e.altKey||e.target.closest('input,select,details'))return
  const phase=state.game.phase,k=e.key===' '?'Space':e.code
  if(k==='ShiftLeft'||k==='ShiftRight'){
    fast=true
    return
  }
  if(phase==='tally'||phase==='results'){
    if(phase==='results'&&k==='Space'&&e.target.closest('#replay button,#tableEnd button'))return
    if(k==='Space'||phase==='tally'&&k==='KeyC'){
      e.preventDefault()
      if(!e.repeat)primary()
    }else if(phase==='results'&&k==='KeyL'&&state.me===state.leader&&!e.repeat)send({type:'lobby'})
    return
  }
  if(arcade[state.kind])return
  if(board().out||!['choose','arm','repair','last','battle'].includes(phase)||(!directions[k]&&!['KeyR','Space'].includes(k)))return
  e.preventDefault()
  if(e.repeat)return
  if(k==='Space'){
    primary()
    if(phase==='battle'&&!held)held=setInterval(()=>act('fire'),190)
  }else if(phase==='choose'){
    if(directions[k])cycleHome(directions[k].includes(-1)?-1:1)
  }else if(k==='KeyR'){
    if(phase==='repair'||phase==='last')act('rotate')
  }else{
    fast=e.shiftKey
    const idle=!keys.size
    const [oldX,oldY]=direction()
    keys.add(k)
    const [x,y]=direction()
    const now=performance.now()
    if(phase!=='battle'){
      // Pressing a second direction must not also repeat the first.
      if(x!==oldX||y!==oldY)moveBy(x===oldX?0:x,y===oldY?0:y)
      repeatAt=now+(fast?65:115)
    }else if(idle){
      // Even a tap shorter than one frame should nudge the reticle.
      const nudge=(fast?.48:.16)*Number($('speed').value)
      moveBy(x*nudge,y*nudge)
    }
    if(idle){
      lastFrame=now+(phase==='battle'?10:0)
      moving=requestAnimationFrame(moveKeys)
    }
  }
})
window.addEventListener('keyup',e=>{
  if(e.code==='ShiftLeft'||e.code==='ShiftRight')fast=e.shiftKey
  if(e.code==='Space')stop()
  if(keys.delete(e.code)&&!keys.size)cancelAnimationFrame(moving)
})
window.addEventListener('blur',clearKeys)
function screenView(r){
  const g=r.game,mode=arcade[r.kind],config=games[r.kind]||games.battlement
  txt('room','ROOM '+r.code)
  hide('lobby',g);hide('arena',!g)
  document.body.classList.toggle('watching',!!g)
  if(!g){
    const url=new URL('/',location.href)
    if(ip&&['localhost','127.0.0.1'].includes(url.hostname))url.hostname=ip
    url.searchParams.set('room',r.code)
    url.searchParams.set('game',r.kind||'battlement')
    $('joinHere').href=url.pathname+url.search
    $('qr').src='/qr?link='+encodeURIComponent(url.href)
    txt('address',url.host)
    txt('stage',r.players.length+' / '+config.seats+' PLAYERS')
    if(mode){
      txt('title',config.title+(r.kind==='cribbage'?(r.manual?' · Manual count':' · Auto count'):''))
      roster(r,'roster')
      txt('hint',config.brief+(r.kind==='chess'||config.bots===false||config.seats===1?'':' Invite players or add bots.'))
      return
    }
    txt('title',r.rounds+' rounds · '+(r.players.length<3?'Banks':r.delta?'Three Rivers':'Twin Streams'))
    roster(r,'roster')
    txt('hint',(r.gunHP?'Cannons break after '+r.gunHP+' hits.':'Indestructible cannons.')+' Join by phone or keyboard. The leader can add bots.')
    return
  }
  hide('sea',mode)
  hide('courtScreen',!mode||r.kind==='chess'||(r.me!==null&&(r.kind==='cribbage'||r.kind==='backgammon'&&g.phase!=='results')))
  hide('scores',mode)
  const sweeping=g.phase==='tally'&&r.now<g.sweepStart+wipeMs
  const final=g.phase==='results'
  hide('replay',!final||r.me===null||config.module)
  if(config.module){
    txt('phase',config.title)
    txt('clock',g.status)
    txt('tip',config.tip)
  }else if(r.kind==='backgammon'){
    txt('phase',r.me===null?'Backgammon':r.me?'You · Blue':'You · White')
    txt('clock',g.status)
    txt('tip',r.me===null?'White moves 24 to 1 · Blue moves 1 to 24 · Bear off all 15 to win':
      (r.me?'1 → 24':'24 → 1')+' · Off '+g.off[r.me]+'/15 · '+g.note)
  }else if(r.kind==='cribbage'){
    txt('phase','Cribbage · Deal '+g.deal)
    txt('clock',r.me===null?g.status:'Goal 121')
    txt('tip',r.me===null?(g.manual?'Count hands and the crib on your phone · Pegging is automatic':'Play on your phone · Go and scoring are automatic'):'')
  }else if(r.kind==='chess'){
    txt('phase',r.me===null?'Chess':r.me===g.white?'You · White':'You · Black')
    txt('clock',g.status)
    const names=r.players.map(p=>(p.id===g.white?'White · ':'Black · ')+p.name+(p.bot?' (bot)':p.online?'':' (offline)'))
    txt('tip',names.join('  /  ')+(g.last?'  ·  '+g.last.san:''))
  }else if(r.kind==='skytilt'){
    txt('phase','Skytilt')
    txt('clock',final?'Final':'Bout '+g.round)
    txt('tip',r.me===null?'Avoid lava · Last rider flying scores · First to five':'← → steer · Space flap · ↓ dive')
  }else if(r.kind==='crosscourt'){
    txt('phase','Crosscourt')
    txt('clock',final?'Final':g.phase==='serve'?'Serve':'Rally '+g.rally)
    txt('tip',r.me===null?'Defend your edge · Three lives each':edges[r.me]+' paddle · '+(r.me<2?'← → or A / D':'↑ ↓ or W / S'))
  }else{
    txt('phase',g.round+' / '+g.rounds+'   ·   '+phaseTitle(r))
    txt('clock',g.phase==='results'?'':clock(r)+'s')
    txt('tip',instructions[g.phase])
  }
  if(final){
    const rank=g.status?{title:g.status}:mode?{title:r.players.find(p=>p.id===g.winner).name+' wins!'}:standings(g)
    const captain=r.players.find(p=>p.id===r.leader)
    const waiting=r.players.filter(p=>!p.ready||!p.online)
    const action=resultAction(r)
    txt('againLabel',action)
    hide('backLobby',r.me!==r.leader)
    const hint=action==='Rematch'?'Play again with the same crew':
      !captain?'Reconnect a controller to play again':
      r.players.some(p=>!p.online)?captain.name+' can return to the lobby to remove offline players':
      r.players.every(p=>p.bot||p.id===r.leader)?captain.name+' can select Rematch':
      waiting.length?'Ready up to play again · Waiting for '+waiting.map(p=>p.name).join(', '):
      captain.name+' can start the rematch'
    txt('tip',rank.title+' · '+hint)
  }
  if(mode)return
  if(sweeping)txt('tip','Clearing stray blocks…')
  if(g.phase==='tally'&&g.boards.some(b=>b.offer))txt('tip','Fort lost? Tap the pad or press Space to continue.')
  if(r.me!==null&&!final&&g.phase!=='tally'){
    const hint={choose:'Choose keep · Space to confirm',arm:'Space to place · Guns are permanent',last:'R to rotate · Space for your last piece',battle:'Shift to move fast · Hold Space to fire',repair:'R to rotate · Space to place'}
    const me=g.boards.find(b=>b.id===r.me)
    if(g.phase==='choose'&&me.locked)txt('tip','✓ Castle '+(me.home+1)+' locked')
    else txt('tip',hint[g.phase]?'WASD / Arrows · '+(['arm','repair','last'].includes(g.phase)?'Shift for speed · ':'')+hint[g.phase]:instructions[g.phase])
  }
  if(g.phase==='choose'&&g.boards.every(b=>b.locked))txt('tip','Building walls · Cannon placement next')
  if(g.phase==='battle'&&g.round===g.rounds)txt('tip','Final battle · Highest score among surviving forts wins')
  if(preparing(r))txt('tip',r.me===null?'Aim now · Cannons unlock at zero':'WASD / Arrows · Shift for fast aim · Hold Space to fire at zero')
  const counting=g.phase==='tally'&&state?.game?.phase==='tally'&&g.boards.some(b=>
    scoreFrame(g,b,r.now).total!==scoreFrame(g,b,state.now).total)
  if(counting||state?.game?.phase!==g.phase||state.game.round!==g.round||g.boards.some((b,i)=>b.locked!==state.game.boards[i]?.locked||b.hits!==state.game.boards[i]?.hits||b.safe.length!==state.game.boards[i]?.safe.length||b.slots!==state.game.boards[i]?.slots||b.shape!==state.game.boards[i]?.shape)){
    $('scores').replaceChildren(...g.boards.map(b=>{
      const el=document.createElement('span')
      el.style.color=colors[b.id]
      el.textContent=label(b)+' · '+scoreFrame(g,b,r.now).total+' pts'+ (b.out?' / out':g.phase==='choose'&&b.locked?' ✓ locked':g.phase==='last'&&b.shape===null?' / done':g.phase==='battle'?' / '+b.hits+(b.hits===1?' hit':' hits'):['repair','last'].includes(g.phase)?b.safe.length?' / '+b.safe.length+' safe':' / exposed':g.phase==='arm'?' / '+b.slots+' to place':'')
      return el
    }))
  }
  display(r,r.me===null?null:aim)
}
