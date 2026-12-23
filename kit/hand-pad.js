// Import /kit/hand-pad.css in the game's stylesheet. Give root a definite
// width and height. handPad(root,{play,change,explain}) calls play(card),
// change(selectedIds) in multi-select mode and explain(message) on a block.
// update({hand,step,legal,reason,multi,marked}) uses card IDs. Change step
// for every new action. Omit legal to lock. reason may be a function of card.
// multi is a selection limit, marked adds a dot. Read selection() on confirm.
// --lift and --mark customize the selection and dot colors.
import {cardElement} from './cards-pad.js'

export function handPad(root,{play,change,explain}){
  root.classList.add('handPad')
  let key,selected=[],gesture,buttons=[],state
  function draw(){
    for(const el of buttons){
      const id=+el.dataset.card
      el.classList.toggle('dim',!!state.legal&&!state.legal.includes(id))
      el.classList.toggle('marked',!!state.marked?.includes(id))
      el.setAttribute('aria-pressed',String(selected.includes(id)))
      el.disabled=!state.legal
    }
  }
  function choose(id,flick){
    if(!state.legal)return
    if(!state.legal.includes(id))return explain?.(typeof state.reason==='function'?state.reason(id):state.reason)
    if(state.multi){
      if(selected.includes(id))selected=selected.filter(c=>c!==id)
      else if(selected.length<state.multi)selected.push(id)
      else return explain?.('Lift a selected card to remove it')
    }else if(flick||selected.includes(id)){
      selected=[]
      draw()
      return play(id)
    }else selected=[id]
    draw()
    change?.(selected.slice())
  }
  function cancel(){
    gesture?.el.style.removeProperty('--drag')
    gesture=null
  }
  function button(id){
    const el=cardElement(id)
    el.onpointerdown=e=>{
      if(gesture||e.button!==0||el.disabled)return
      gesture={el,pointer:e.pointerId,x:e.clientX,y:e.clientY}
      el.setPointerCapture(e.pointerId)
    }
    const active=e=>gesture?.el===el&&gesture.pointer===e.pointerId
    el.onpointermove=e=>{
      if(active(e))el.style.setProperty('--drag',Math.min(30,Math.max(0,gesture.y-e.clientY))+'px')
    }
    el.onpointerup=e=>{
      if(!active(e))return
      const dy=gesture.y-e.clientY,dx=Math.abs(gesture.x-e.clientX)
      cancel()
      if(dx<20&&Math.abs(dy)<20||dy>=32&&dy>dx)choose(id,dy>=32)
    }
    el.onlostpointercapture=el.onpointercancel=e=>{if(active(e))cancel()}
    el.onclick=e=>{if(e.detail===0&&!e.pointerType)choose(id,false)}
    return el
  }
  return {
    selection:()=>selected.slice(),
    update(next){
      const signature=JSON.stringify([next.step,next.hand,next.legal,next.multi])
      state=next
      if(key===signature)return draw()
      cancel()
      key=signature
      selected=[]
      buttons=state.hand.map(button)
      root.replaceChildren(...buttons)
      const n=buttons.length
      for(const [size,limit] of [['tall',6],['wide',9]]){
        const rows=Math.max(1,Math.ceil(n/limit))
        root.style.setProperty('--'+size+'-rows',rows)
        root.style.setProperty('--'+size+'-cols',Math.max(1,Math.ceil(n/rows)))
      }
      draw()
    },
    destroy(){cancel();root.replaceChildren()}
  }
}
