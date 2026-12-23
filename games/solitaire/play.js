import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import WebSocket from 'ws'
import {open} from '../../tools/browser.mjs'
import {positions} from './view.js'
import {hint,targets} from './moves.js'
import {setTimeout as wait} from 'node:timers/promises'

async function play(size,laptop=false){
  const run=await open({kind:'solitaire',size,laptop,options:{draw:size==='landscape'?1:0}})
  const p=run.phones[0],canvas=p.locator('#tablePad canvas')
  // Watch the same public frames as a second TV. Only the controller plays.
  const ws=new WebSocket(run.base.replace('http','ws'))
  let g
  ws.on('open',()=>ws.send(JSON.stringify({type:'join',code:run.code})))
  ws.on('message',s=>{const r=JSON.parse(s);if(r.game)g=r.game})
  const until=async test=>{
    for(let i=0;i<600;i++){
      if(test())return
      await wait(20)
    }
    throw Error('Timed out '+test+' at '+JSON.stringify(g))
  }
  const tap=async selector=>laptop?p.locator(selector).click():p.locator(selector).tap()
  try{
    await run.start()
    await until(()=>g)
    await run.fits(p)
    await run.shot((laptop?'laptop':size)+'-deal')
    const box=await canvas.boundingBox()
    const point=a=>[box.x+a.x+a.w/2,box.y+a.y+Math.min(a.h,a.edge??a.h)/2]
    const touch=async a=>laptop?p.mouse.click(...point(a)):p.touchscreen.tap(...point(a))
    const layout=()=>positions(g,Math.round(box.width),Math.round(box.height),true)
    await touch(layout().slots[12])
    await until(()=>g.moves===1)
    await tap('#tablePad footer button:first-child')
    await until(()=>!g.moves)
    await tap('#tablePad footer button:last-child')
    await tap('#tablePad aside button:last-child')
    await until(()=>g.cue.id===4)
    await tap('#tablePad footer button:nth-child(2)')
    await until(()=>g.advice)
    if(laptop)return
    async function win(first){
      let dragged=false
      while(g.phase==='play'){
        await wait(40)
        const m=hint(g),n=g.moves,{slots,cards}=layout()
        assert.ok(n<165&&m)
        if(m.type==='draw')await touch(slots[12])
        else{
          const a=cards.find(v=>v.i===m.from&&v.index===m.index)
          if(!dragged||targets(g.piles,m.from,m.index)[0]!==m.to){
            const b=cards.findLast(v=>v.i===m.to)??slots[m.to]
            const [x,y]=point(a),[u,v]=point(b)
            await canvas.evaluate((el,[x,y,u,v])=>{
              for(const [type,t] of [['pointerdown',0],['pointermove',.5],['pointerup',1]]){
                el.dispatchEvent(new PointerEvent(type,{pointerId:1,isPrimary:true,pointerType:'touch',
                  clientX:x+(u-x)*t,clientY:y+(v-y)*t,bubbles:true}))
              }
            },[x,y,u,v])
            dragged=true
          }else await touch(a)
        }
        await until(()=>g.moves>n)
        if(first&&n===18){await wait(220);await run.shot(size+'-mid')}
      }
      assert.ok(dragged)
      await until(()=>g.phase==='celebrate')
      if(first){await wait(945);await run.shot(size+'-win')}
      await until(()=>g.phase==='results')
      await run.fits(p)
      if(first)await run.shot(size+'-results')
    }
    await win(true)
    await tap('#tableAgain')
    await until(()=>g.phase==='play'&&!g.moves)
    await run.fits(p)
    await win(false)
  }finally{
    ws.terminate()
    await run.close()
  }
}
// close() shuts down the shared WebSocket server, so give each run a fresh one.
const mode=process.argv[2]
if(mode)await play(mode==='laptop'?'phone':mode,mode==='laptop')
else for(const size of ['landscape','small','phone','laptop']){
  execFileSync(process.execPath,[process.argv[1],size],{stdio:'inherit'})
}
