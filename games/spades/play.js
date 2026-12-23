import {execFileSync} from 'node:child_process'
import {open,sizes} from '../../tools/browser.mjs'
import assert from 'node:assert/strict'

const kind='spades',submit='.bid button:last-child'
if(process.argv.includes('--laptop')){
  const room=await open({kind,laptop:true})
  try{
    await room.start()
    const [p]=room.phones
    await room.fits(p)
    await p.locator('.bid button').first().click()
    await room.shot('laptop',p)
    await p.locator(submit).click()
    await p.locator('.playCard:enabled').first().waitFor()
    await room.fits(p)
  }finally{await room.close()}
}else{
  execFileSync(process.execPath,[process.argv[1],'--laptop'],{stdio:'inherit'})
  await match()
}

async function match(){
  const room=await open({kind,humans:4,options:{target:0}})
  const {phones,tv,shot,fits}=room
  const legal='.handPad button:enabled:not(.dim)'
  async function drive(p,i){
    await p.locator(submit).waitFor()
    await fits(p)
    // Overbid Sun to exercise the lower limit in one complete hand.
    if(i%2===0){
      const b=await p.locator('.bid input').boundingBox()
      await p.touchscreen.tap(b.x+b.width-3,b.y+b.height/2)
      assert.equal(await p.locator(submit).textContent(),'Bid 13')
    }else if(i===1)await p.locator('.bid button').first().tap()
    await shot('bid',p)
    await p.locator(submit).tap()
    for(let n=13;n;n--){
      const card=p.locator(legal).first()
      await card.waitFor()
      await fits(p)
      if(n===13)await shot('play',p)
      if(n===13&&i===3)await shot('trick',tv)
      if(n===13){
        const b=await card.boundingBox()
        const session=await p.context().newCDPSession(p)
        const x=b.x+b.width/2,y=b.y+b.height/2
        for(const [type,touchPoints] of [['touchStart',[{x,y}]],['touchMove',[{x,y:y-45}]],['touchEnd',[]]])
          await session.send('Input.dispatchTouchEvent',{type,touchPoints})
        await session.detach()
      }else{
        await card.tap()
        await card.tap()
      }
      await p.waitForFunction(n=>document.querySelectorAll('.handPad button').length<n,n)
    }
    await p.locator('#tableAgain').waitFor()
    await fits(p)
  }
  try{
    await phones[1].setViewportSize(sizes.small)
    await phones[2].setViewportSize(sizes.landscape)
    await room.start()
    await shot('opening',tv)
    await Promise.all(phones.map(drive))
    await shot('results')
    for(const p of phones)await p.locator('#tableAgain').tap()
    await phones[0].locator('#tableAgain',{hasText:'Rematch'}).tap()
    await phones[1].locator(submit).waitFor()
    await shot('rematch',tv)
    console.log('Reached results and started the rematch')
  }finally{await room.close()}
}
