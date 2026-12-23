import {open} from '../../tools/browser.mjs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'

async function play(size){
  const laptop=size==='laptop'
  const room=await open({kind:'tanks',humans:2,size,laptop})
  const {phones:[a,b],tv,shot,fits}=room
  try{
    await room.start()
    for(const phone of [a,b])await fits(phone)
    const fire=a.locator('.trigger')
    if(laptop){
      await a.locator('.fine button').first().click()
      await shot(size,a)
      return
    }
    await a.locator('.drive button').last().tap()
    await a.locator('.drive span').filter({hasText:'2/3'}).waitFor()
    await a.locator('.tray button').nth(1).tap()
    await a.locator('.fine button').last().tap()
    await fire.tap()
    assert.ok(await fire.isEnabled())
    await shot(size,tv,a,b)
    // Drop two short vertical shots on our own tank. The other seat fires wide.
    for(const phone of [a,b,a]){
      const button=phone.locator('.trigger:enabled')
      await button.waitFor({timeout:9000})
      const canvas=await phone.locator('.scope canvas').boundingBox()
      const session=await phone.context().newCDPSession(phone)
      const event=(type,x,y)=>session.send('Input.dispatchTouchEvent',{type,
        touchPoints:type==='touchEnd'?[]:[{x,y}]})
      const x=canvas.x+canvas.width/2,y=canvas.y+canvas.height-19
      await event('touchStart',x+15,y-35)
      await event('touchMove',phone===a?x:canvas.x+canvas.width-1,phone===a?y-6:y)
      await event('touchEnd')
      const rect=await button.boundingBox()
      await event('touchStart',rect.x+rect.width/2,rect.y+rect.height/2)
      await phone.waitForTimeout(650)
      await event('touchEnd')
      await session.detach()
      if(phone===a){
        await phone.waitForTimeout(340)
        await shot(size+'-blast',tv)
      }
    }
    await a.locator('#tableAgain').waitFor({timeout:7000})
    await fits(a)
    await shot(size+'-result',tv,a)
    await b.locator('#tableAgain').tap()
    await a.locator('#tableAgain').tap()
    await a.locator('#tableAgain',{hasText:'Rematch'}).tap()
    await a.locator('.trigger:enabled').waitFor()
    await fits(a)
  }finally{await room.close()}
}

// Each harness closes its WebSocket server, so give every size a fresh process.
if(process.argv[2])await play(process.argv[2])
else for(const size of ['phone','small','landscape','laptop']){
  execFileSync(process.execPath,[process.argv[1],size],{stdio:'inherit'})
}
