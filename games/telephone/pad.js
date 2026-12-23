import {sketch,point,count,colors,widths,maxPoints,maxStrokes,reactions} from './ink.js'

function el(parent,tag,cls,label=''){
  const node=document.createElement(tag)
  node.className=cls
  node.textContent=label
  parent.append(node)
  return node
}
function button(parent,label,click,cls=''){
  const b=el(parent,'button',cls,label)
  b.onclick=click
  return b
}
function paper(parent,lines){
  const canvas=el(parent,'canvas','')
  canvas.width=canvas.height=512
  const ctx=canvas.getContext('2d')
  sketch(ctx,lines)
  return canvas
}
function studio(area,tools,g,post){
  const canvas=paper(area,g.lines),c=canvas.getContext('2d')
  const swatches=el(tools,'div','swatches'),sizes=el(tools,'div','row')
  let color=0,size=1,stroke,pointer,available
  let lines=g.lines.slice(),backup=g.backup
  function select(){
    Array.from(swatches.children).forEach((b,i)=>b.setAttribute('aria-pressed',i===color))
    Array.from(sizes.children).forEach((b,i)=>b.setAttribute('aria-pressed',i===size))
  }
  colors.forEach((shade,i)=>{
    const b=button(swatches,i===8?'◇':'',()=>{color=i;select()})
    b.style.background=shade
    b.setAttribute('aria-label',['Ink','Cherry','Orange','Sun','Mint','Blue','Purple','Brown','Eraser'][i])
  })
  widths.forEach((w,i)=>{
    const b=button(sizes,'',()=>{size=i;select()})
    b.setAttribute('aria-label',['Fine','Medium','Bold'][i])
    const dot=el(b,'i','')
    dot.style.width=dot.style.height=w+'px'
  })
  select()
  const row=el(tools,'div','row')
  const undo=button(row,'Undo',()=>post('undo'))
  const clear=button(row,'Clear',()=>post('clear'))
  const done=button(row,'Done',()=>post('done'),'go')
  function redraw(){
    c.clearRect(0,0,512,512)
    sketch(c,lines)
    if(stroke)sketch(c,[stroke])
    undo.disabled=!!stroke||!lines.length&&!backup
    done.disabled=clear.disabled=!!stroke||!lines.length
    clear.textContent=lines.length>=maxStrokes||count(lines)>=maxPoints?'Full! Clear':'Clear'
  }
  function add(e,last){
    const r=canvas.getBoundingClientRect()
    const next=point((e.clientX-r.left)*512/r.width,(e.clientY-r.top)*512/r.height)
    if(stroke.path.length>=available*3||stroke.path.endsWith(next))return
    if(!last&&Math.hypot(e.clientX-stroke.x,e.clientY-stroke.y)<2)return
    stroke.x=e.clientX
    stroke.y=e.clientY
    stroke.path+=next
  }
  canvas.onpointerdown=e=>{
    available=maxPoints-count(lines)
    if(pointer!=null||e.button!==0||available<=0||lines.length>=maxStrokes)return
    pointer=e.pointerId
    if(e.isTrusted)canvas.setPointerCapture(pointer)
    stroke={color,size,path:''}
    add(e,true)
    redraw()
  }
  canvas.onpointermove=e=>{
    if(pointer!==e.pointerId)return
    const samples=e.getCoalescedEvents?.()
    for(const sample of samples?.length?samples:[e])add(sample)
    redraw()
  }
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(pointer!==e.pointerId)return
    if(e.type==='pointerup')add(e,true)
    const {color,size,path}=stroke
    lines.push({color,size,path})
    stroke=pointer=null
    redraw()
    post('stroke',{color,size,path})
  }
  redraw()
  let version=g.version
  return v=>{
    if(v.version===version)return
    version=v.version
    backup=v.backup
    lines=v.lines.slice()
    redraw()
  }
}

export function pad(root,send){
  let key,clock,refresh
  function build(r,g,done){
    root.replaceChildren()
    const post=(type,data)=>send({type,turn:g.cue.id,...data})
    const board=el(root,'div','board '+g.phase)
    const head=el(board,'div','heading')
    const title=el(head,'strong','',g.status)
    clock=el(head,'span','clock')
    const body=el(board,'div','body')
    const area=el(body,'div','area'),tools=el(body,'div','tools')
    refresh=null
    if(g.phase==='results'){
      head.hidden=true
      el(tools,'strong','',g.awards.length?'Take a bow!':'That’s a wrap!')
      el(tools,'div','',g.awards.map(a=>a.title+' · '+r.players.find(p=>p.id===a.id).name).join('\n'))
    }else if(done){
      board.classList.add('waiting')
      title.textContent=g.phase==='vote'?'Ballot closed':'Sent!'
      const label=el(tools,'strong','')
      refresh=v=>label.textContent=v.done.length+' of '+r.players.length+' ready'
      if(g.phase!=='vote')button(tools,'Keep editing',()=>post('edit'),'go')
    }else if(g.phase==='draw'){
      title.textContent='Draw · '+g.clue
      refresh=studio(area,tools,g,post)
    }else if(g.phase==='prompt'||g.phase==='guess'){
      if(g.lines)paper(area,g.lines)
      const input=el(tools,'input','')
      input.placeholder=g.step?'What do you see?':'Your own idea…'
      input.maxLength=64
      input.value=g.text
      const done=button(tools,'Done',()=>post('done'),'go')
      done.disabled=!input.value.trim()
      input.oninput=()=>{
        if(input.composing)return
        const safe=input.value.replace(/[<>\p{Cc}\p{Cf}\p{Cs}]/gu,'')
        if(input.value!==safe)input.value=safe
        for(const b of area.querySelectorAll('button'))b.setAttribute('aria-pressed',b.textContent===safe)
        post('write',{text:safe})
        done.disabled=!safe.trim()
      }
      input.oncompositionstart=()=>input.composing=true
      input.oncompositionend=()=>{input.composing=false;input.oninput()}
      input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)done.click()}
      if(g.choices){
        el(area,'small','','Tap an idea or write your own')
        for(const text of g.choices)button(area,text,()=>{
          input.value=text
          input.oninput()
        })
      }
    }else if(g.phase==='reveal'){
      const mine=g.owner===r.me
      title.textContent='Chain '+(g.book+1)+' of '+r.players.length
      el(tools,'strong','',mine?'You’re directing!':r.players.find(p=>p.id===g.owner).name+' directs')
      el(tools,'small','','Watch the TV · Tap to react')
      const row=el(tools,'div','row')
      reactions.forEach((label,kind)=>button(row,label,()=>post('react',{kind}),'reaction'))
      if(mine){
        const nav=el(tools,'div','row')
        button(nav,'Back',()=>post('back')).disabled=!g.row&&!g.book
        button(nav,g.row<g.length-1?'Next':g.book===r.players.length-1?'Finish':'Next chain',()=>post('next'),'go')
      }
    }else{
      paper(area,g.lines)
      const nav=el(tools,'div','row')
      const browse=d=>post('browse',{cursor:(g.cursor+d+g.total)%g.total})
      button(nav,'‹',()=>browse(-1),'arrow')
      el(nav,'b','',g.cursor+1+' / '+g.total)
      button(nav,'›',()=>browse(1),'arrow')
      button(tools,'Vote for this',()=>post('vote',{cursor:g.cursor}),'go')
    }
  }
  function update(r){
    const g=r.game,done=g.done?.includes(r.me)
    const next=[g.cue.id,done,g.cursor].join('/')
    if(key!==next){
      key=next
      build(r,g,done)
    }
    refresh?.(g)
    const time=Math.max(0,Math.ceil((g.until-r.now)/1000))+'s'
    if(clock.textContent!==time)clock.textContent=time
  }
  return {update,destroy(){root.replaceChildren()}}
}
