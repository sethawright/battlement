import {paintSky,silks} from './sky-view.js'
import {resultAction} from './rules.js'

const $=id=>document.getElementById(id)
const set=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text}
const bindings={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',
  Space:'flap',ArrowUp:'flap',KeyW:'flap',ArrowDown:'dive',KeyS:'dive'}

export function skyControls(send){
  const ctx=$('arenaCanvas').getContext('2d')
  const buttons=[...document.querySelectorAll('[data-flight]')]
  const held=new Map()
  let round,heartbeat
  function transmit(){
    if(!round)return
    const keys=new Set(held.values())
    for(const button of buttons)button.classList.toggle('pressed',keys.has(button.dataset.flight))
    send({type:'fly',round,steer:Number(keys.has('right'))-Number(keys.has('left')),
      flap:keys.has('flap'),dive:keys.has('dive')})
    if(!held.size){clearInterval(heartbeat);heartbeat=null}
    else if(!heartbeat)heartbeat=setInterval(transmit,140)
  }
  function release(key){
    if(held.delete(key))transmit()
  }
  function clear(){
    held.clear()
    transmit()
  }
  function reset(){
    if(round)clear()
    round=null
  }
  for(const button of buttons){
    button.onpointerdown=e=>{
      if(!round||e.button!==0)return
      e.preventDefault()
      button.setPointerCapture(e.pointerId)
      held.set(e.pointerId,button.dataset.flight)
      transmit()
    }
    button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>release(e.pointerId)
  }
  window.addEventListener('keydown',e=>{
    if(!round||!bindings[e.code]||e.metaKey||e.altKey||e.ctrlKey||e.target.closest('input,select,details'))return
    e.preventDefault()
    if(!e.repeat){held.set(e.code,bindings[e.code]);transmit()}
  })
  window.addEventListener('keyup',e=>release(e.code))
  window.addEventListener('blur',clear)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()})
  function update(r,player,watch){
    const g=r.game
    if(watch)paintSky(ctx,r)
    if(!player)return
    const final=g.phase==='results',p=g.riders.find(q=>q.id===player.id)
    if(final||p.out||g.phase==='point')reset()
    else if(round!==g.round){reset();round=g.round}
    $('pad').style.setProperty('--player',silks[p.id])
    $('identity').style.color=silks[p.id]
    set('identity',r.code+' / P'+(p.id+1)+' · '+p.name+' · '+p.score+' / '+g.goal)
    $('standby').hidden=true
    $('flight').hidden=final
    for(const button of buttons)button.disabled=!!p.out||g.phase==='point'
    $('controls').hidden=!final
    $('actions').hidden=r.me!==r.leader
    if(final){
      set('message',g.riders.find(q=>q.id===g.winner).name+' wins!')
      set('cue',r.players.filter(q=>q.ready).length+' / '+g.riders.length+' READY')
      set('fire',resultAction(r))
      set('aux','Return to lobby')
      $('track').disabled=false
      set('feedback','Final score · '+g.riders.map(p=>p.score).join(' – '))
      return
    }
    const scorer=g.riders.find(q=>q.id===g.scorer)
    set('message',g.phase==='point'?(scorer?scorer.name+' +1':'Draw'):p.out?'Out · '+p.out:g.phase==='launch'?'Get ready':g.ring?'Catch the ring!':'Fly higher')
    set('feedback',p.out?'Back next round · '+g.riders.filter(q=>!q.out).length+' still flying':g.ring?'Fly through the gold ring to score.':'Flap to climb. Strike from above. Avoid lava!')
  }
  return {update,reset}
}
