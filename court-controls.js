import {edges,neon} from './crosscourt.js'
import {paintCourt} from './court-view.js'
import {resultAction} from './rules.js'

const $=id=>document.getElementById(id)
const slider=$('slider')
const ctx=$('arenaCanvas').getContext('2d')
const set=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text}
const keys=new Map([['ArrowLeft',-1],['KeyA',-1],['ArrowRight',1],['KeyD',1],
  ['ArrowUp',-1],['KeyW',-1],['ArrowDown',1],['KeyS',1]])

export function courtControls(send){
  let pointer=null,vertical=false,target=0,active=false,frame,last
  const down=new Set()
  function move(position){
    if(!active)return
    target=Math.max(-1,Math.min(1,position))
    send({type:'paddle',position:target})
  }
  function drag(e){
    if(pointer!==e.pointerId)return
    const box=$('rail').getBoundingClientRect()
    const fraction=vertical?(e.clientY-box.top)/box.height:(e.clientX-box.left)/box.width
    move(fraction*2-1)
  }
  slider.onpointerdown=e=>{
    if(!active||pointer!==null||e.button!==0)return
    e.preventDefault()
    pointer=e.pointerId
    slider.setPointerCapture(pointer)
    drag(e)
  }
  slider.onpointermove=drag
  slider.onlostpointercapture=slider.onpointercancel=slider.onpointerup=e=>{
    if(pointer===e.pointerId)pointer=null
  }
  function advance(now){
    if(!down.size||!active)return
    const direction=Math.sign([...down].reduce((sum,key)=>sum+keys.get(key),0))
    if(direction)move(target+direction*Math.min(50,now-last)*.004)
    last=now
    frame=requestAnimationFrame(advance)
  }
  function reset(){
    cancelAnimationFrame(frame)
    down.clear()
    pointer=null
    active=false
  }
  window.addEventListener('keydown',e=>{
    if(!active||!keys.has(e.code)||e.ctrlKey||e.altKey||e.metaKey||e.target.closest('input,select,details'))return
    e.preventDefault()
    if(!down.size){
      last=performance.now()-16
      frame=requestAnimationFrame(advance)
    }
    down.add(e.code)
  })
  window.addEventListener('keyup',e=>{
    down.delete(e.code)
    if(!down.size)cancelAnimationFrame(frame)
  })
  window.addEventListener('blur',()=>{down.clear();cancelAnimationFrame(frame)})
  function update(r,player,watch){
    const g=r.game,final=g.phase==='results'
    if(watch)paintCourt(ctx,r)
    if(!player)return
    const p=g.paddles[player.id],edge=edges[p.id]
    if(final||!p.lives)reset()
    else if(!active){
      active=true
      target=p.position/234
    }
    vertical=p.id>=2
    $('pad').style.setProperty('--player',neon[p.id])
    $('identity').style.color=neon[p.id]
    set('identity',r.code+' / '+player.name+' · '+edge+' · '+p.lives+' lives')
    $('standby').hidden=true
    $('controls').hidden=!final
    $('slider').hidden=final
    $('actions').hidden=r.me!==r.leader
    if(final){
      set('message',g.paddles[g.winner].name+' wins!')
      set('cue',r.players.filter(q=>q.ready).length+' / 4 READY')
      set('fire',resultAction(r))
      set('aux','Return to lobby')
      $('track').disabled=false
      set('feedback','Best rally · '+g.best+' returns')
      return
    }
    slider.classList.toggle('vertical',vertical)
    slider.classList.toggle('out',!p.lives)
    slider.style.setProperty('--pos',50+p.position/234*50+'%')
    set('message',!p.lives?'Eliminated':edge+' paddle')
    set('slideHint',!p.lives?'Watch the remaining players':vertical?'↕   Drag up and down':'↔   Drag left and right')
    set('feedback',p.hits+' returns · '+(g.phase==='serve'?'Get ready':'Rally '+g.rally))
  }
  return {update,reset}
}
