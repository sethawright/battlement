import {fork} from 'node:child_process'
import {open} from '../../tools/browser.mjs'
import assert from 'node:assert/strict'

async function match(size){
  const laptop=size==='laptop'
  const room=await open({kind:'soccer',size,laptop})
  const [p]=room.phones
  console.log(size,room.out)
  try{
    let fired=false
    const monitor=await p.context().newCDPSession(p)
    await monitor.send('Network.enable')
    monitor.on('Network.webSocketFrameReceived',({response})=>{
      if(JSON.parse(response.payloadData).game?.status==='Ada shoots!')fired=true
    })
    await room.start()
    const button=p.locator('.pad-soccer button')
    await p.locator('.pad-soccer button:enabled').waitFor()
    await room.fits(p)
    await room.shot(size)
    if(laptop){
      await p.keyboard.down('ArrowRight')
      await p.keyboard.down('Space')
      await p.waitForTimeout(400)
      await p.keyboard.up('Space')
      await p.keyboard.up('ArrowRight')
      await room.fits(p)
      return
    }
    const move=p.locator('.pad-soccer .move')
    const b=await move.boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2
    // Use a real touch stream for pointer capture on the floating stick.
    const touch=await p.context().newCDPSession(p)
    const drag=(type,dx)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:dx==null?[]:[{x:x+dx,y}]})
    await drag('touchStart',0)
    await drag('touchMove',44)
    await p.waitForTimeout(420)
    await room.shot(size+'-run',p)
    const rect=await button.boundingBox()
    const finger={x:x+44,y,id:0}
    const thumb={x:rect.x+rect.width/2,y:rect.y+rect.height/2,id:1}
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[finger,thumb]})
    await drag('touchEnd')
    await p.waitForTimeout(250)
    assert.ok(fired,"a quick tap while steering should shoot")
    if(process.env.QUICK)return
    const end=p.locator('#tableAgain')
    const deadline=Date.now()+230000
    while(!await end.isVisible()){
      assert.ok(Date.now()<deadline,'Match timed out')
      if(await button.isEnabled()){
        const rect=await button.boundingBox()
        if(rect&&await button.textContent()==='Kick'){
          await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:rect.x+rect.width/2,y:rect.y+rect.height/2}]})
          await p.waitForTimeout(570)
          await drag('touchEnd')
        }else if(rect)await p.touchscreen.tap(rect.x+rect.width/2,rect.y+rect.height/2)
      }
      await p.waitForTimeout(1020)
    }
    await room.fits(p)
    await room.shot(size+'-final')
    await end.tap()
    await p.locator('.pad-soccer button:enabled').waitFor()
    await room.fits(p)
    await room.shot(size+'-again',p)
    await p.locator('#options summary').tap()
    await p.locator('#endGame').tap()
    await p.locator('#ready').waitFor()
    await room.tv.locator('#lobby').waitFor()
  }finally{await room.close()}
}
// Each browser harness owns and closes its own HTTP and WebSocket servers.
if(process.argv[2])await match(process.argv[2])
else await Promise.all(['laptop','small','phone','landscape'].map(size=>new Promise((resolve,reject)=>{
  const child=fork(process.argv[1],[size])
  child.on('error',reject)
  child.on('exit',code=>code===0?resolve():reject(Error(size+' failed')))
})))
