import {board,positions,victory,face,scenery} from './view.js'
import {targets,clock} from './moves.js'
import {ranks,suits,rank,suit} from '../../kit/cards.js'

function prompt(g){
  if(g.phase==='finish')return 'Finishing automatically…'
  if(g.stuck)return 'Try undoing a move or start a new deal'
  const m=g.advice
  if(!m)return 'Tap or drag cards  ·  Tap the deck to draw'
  if(m.type==='draw')return g.stock?'Tap the deck to draw':'Tap ↻ to turn the deck over'
  const label=c=>ranks[rank(c)]+suits[suit(c)]
  const dest=g.piles[m.to].at(-1)
  return 'Move '+label(g.piles[m.from][m.index])+' to '+(m.to>=8?'its suit':dest==null?'an empty column':label(dest))
}

export function pad(root,send){
  root.innerHTML='<header><span></span><span></span><span></span></header><canvas aria-label="Solitaire table"></canvas>'+
    '<output></output><footer><button>Undo</button><button>Hint</button><button>New deal</button></footer>'+
    '<aside hidden>Give up this deal?<div><button>Keep playing</button><button>Deal again</button></div></aside>'
  const canvas=root.querySelector('canvas'),c=canvas.getContext('2d')
  const [undo,hint,fresh,cancel,confirm]=root.querySelectorAll('button')
  const [time,moves,draw]=root.querySelectorAll('span')
  const note=root.querySelector('output'),dialog=root.querySelector('aside')
  let g,layout,width,height,drag,anim,frame,stamp,age,pending,timer
  function paint(){
    if(!g||!width||!height)return
    c.clearRect(0,0,width,height)
    c.save()
    c.globalAlpha=.48
    scenery(c,width,height)
    c.restore()
    const won=['celebrate','results'].includes(g.phase)
    if(won){
      const w=Math.min(width*.19,height*.58)
      victory(c,width,height,age)
      for(let i=0;i<4;i++)face(c,12+i*13,width/2+(i-2)*w*1.1+w*.05,(height-w*1.3)/2,w,w*1.3,w*1.3,false,true)
      return
    }
    layout=positions(g,width,height,true)
    if(anim)board(c,anim.game,anim.layout,300,true,anim)
    else board(c,g,layout,stamp===g.cue.id?300:age,true,drag)
  }
  function resize(){
    width=canvas.clientWidth
    height=canvas.clientHeight
    const ratio=devicePixelRatio
    canvas.width=width*ratio
    canvas.height=height*ratio
    c.setTransform(ratio,0,0,ratio,0,0)
    paint()
  }
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  function act(m){
    if(pending)return
    pending=true
    stamp=m.type==='move'?g.cue.id+1:null
    send({...m,rev:g.cue.id})
    clearTimeout(timer)
    timer=setTimeout(()=>{pending=false;anim=null;note.textContent=prompt(g);paint()},900)
  }
  undo.onclick=()=>act({type:'undo'})
  hint.onclick=()=>act({type:'hint'})
  fresh.onclick=()=>{dialog.hidden=false}
  cancel.onclick=()=>{dialog.hidden=true}
  confirm.onclick=()=>{dialog.hidden=true;act({type:'new',confirm:true})}

  function point(e){
    const rect=canvas.getBoundingClientRect()
    return {x:e.clientX-rect.left,y:e.clientY-rect.top}
  }
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||pending||g.phase!=='play'||drag)return
    cancelAnimationFrame(frame)
    anim=null
    const p=point(e)
    const hit=a=>p.x>=a.x-2&&p.x<=a.x+a.w+2&&p.y>=a.y-3&&p.y<=a.y+a.h+3
    if(hit(layout.slots[12])){
      if(g.stock||g.piles[7].length){
        act({type:'draw'})
        note.textContent=g.stock?'Drawing…':'Turning the deck…'
      }
      return
    }
    const card=layout.cards.findLast(hit)
    if(!card||card.id===null||card.i===7&&card.index!==g.piles[7].length-1)return
    if(e.isTrusted)canvas.setPointerCapture(e.pointerId)
    drag={from:card.i,index:card.index,p,dx:0,dy:0,card,legal:targets(g.piles,card.i,card.index)}
    note.textContent=drag.legal.length?'Release on a pile or tap to place':'No open spot for this card'
    paint()
  }
  function move(e){
    if(!drag||!e.isPrimary)return
    const {p,card,legal}=drag,q=point(e)
    drag.dx=q.x-p.x
    drag.dy=q.y-p.y
    drag.to=null
    let best=card.w*.94
    for(const i of legal){
      const a=layout.cards.findLast(v=>v.i===i)??layout.slots[i]
      const x=card.x+drag.dx,y=card.y+drag.dy
      const dy=i<7?Math.max(layout.slots[i].y-y,0,y-a.y-a.h*.8):y-a.y
      const d=Math.hypot(x-a.x,dy)
      if(d<best){best=d;drag.to=i}
    }
    paint()
  }
  canvas.onpointermove=move
  function release(e){
    if(!drag||!e.isPrimary)return
    move(e)
    const {from,index,legal,card,dx,dy}=drag
    const tap=Math.hypot(dx,dy)<8
    const to=e.type==='pointercancel'?null:tap?legal[0]:drag.to
    anim={...drag,game:g,layout}
    drag=null
    let x=0,y=0
    if(to!=null){
      const piles=g.piles.slice()
      piles[to]=piles[to].concat(piles[from].slice(index))
      const dest=positions({piles},width,height,true).cards.find(v=>v.i===to&&v.index===g.piles[to].length)
      x=dest.x-card.x
      y=dest.y-card.y
      act({type:'move',from,index,to})
      note.textContent='Placing…'
    }else note.textContent=legal.length?'Missed the pile. Try again.':'No open spot for this card'
    const start=performance.now()
    function glide(){
      if(!anim)return
      const t=Math.max(0,1-(performance.now()-start)/160)**3
      anim.dx=x+(dx-x)*t
      anim.dy=y+(dy-y)*t
      if(t||pending)frame=requestAnimationFrame(glide)
      else anim=null
      paint()
    }
    glide()
  }
  canvas.onpointerup=canvas.onpointercancel=release
  return {
    update(r){
      const changed=g?.cue.id!==r.game.cue.id||g?.phase!==r.game.phase
      g=r.game
      age=r.now-g.at
      if(changed){
        pending=false
        clearTimeout(timer)
        drag=null
        if(g.cue.id!==stamp){
          anim=null
          cancelAnimationFrame(frame)
        }
        note.textContent=prompt(g)
      }
      const won=['celebrate','results'].includes(g.phase)
      if(won)dialog.hidden=true
      note.hidden=undo.parentElement.hidden=won
      time.textContent=clock(g.seconds)
      moves.textContent=g.moves+' moves'
      draw.textContent=won?'52 home':'Draw '+g.draw
      undo.disabled=!g.undo
      hint.disabled=g.phase!=='play'
      paint()
    },
    destroy(){
      observer.disconnect()
      clearTimeout(timer)
      cancelAnimationFrame(frame)
    }
  }
}
