import {execFileSync} from 'node:child_process'
import {open,sizes} from '../../tools/browser.mjs'
import assert from 'node:assert/strict'

const kind='hearts'
const cards='.handPad button'
// tools/browser closes its singleton WebSocket server at the end of a run.
if(process.argv.includes('--laptop')){
  const laptop=await open({kind,laptop:true})
  try{
    await laptop.start()
    const [p]=laptop.phones
    await laptop.fits(p)
    for(let i=0;i<3;i++)await p.locator(cards).nth(i).click()
    assert.equal(await p.locator('[aria-pressed=true].playCard').count(),3)
    await laptop.shot('laptop',p)
    await p.locator('.pass').click()
    await p.locator('.pass').waitFor({state:'hidden'})
  }finally{await laptop.close()}
}else{
  execFileSync(process.execPath,[process.argv[1],'--laptop'],{stdio:'inherit'})
  await match()
}

async function match(){
  const room=await open({kind,humans:4})
  const {phones,tv,fits,shot}=room
  const legal=cards+':enabled:not(.dim)'
  async function drive(phone,i){
    let first=true
    while(true){
      await phone.waitForFunction(selector=>document.querySelector(selector)||document.querySelector('#tableAgain').offsetWidth,legal,{timeout:60000})
      if(await phone.locator('#tableAgain').isVisible())return
      const pass=phone.locator('.pass')
      const hand=phone.locator(cards)
      const n=await hand.count()
      if(await pass.isVisible()){
        for(let j=0;j<3;j++)await hand.nth(j).tap()
        await fits(phone)
        if(first)await shot('choose',phone)
        await pass.tap()
        await pass.waitFor({state:'hidden'})
      }else{
        const card=phone.locator(legal).first()
        await fits(phone)
        if(first){
          await shot('play',phone)
          const b=await card.boundingBox()
          const x=b.x+b.width/2,y=b.y+b.height/2
          const session=await phone.context().newCDPSession(phone)
          for(const [type,dy] of [['touchStart',0],['touchMove',45],['touchEnd',60]]){
            await session.send('Input.dispatchTouchEvent',{type,touchPoints:dy===60?[]:[{x,y:y-dy}]})
          }
          await session.detach()
          first=false
        }else{
          await card.tap()
          await card.tap()
        }
        await phone.waitForFunction(n=>document.querySelectorAll('.handPad button').length<n,n)
        if(i===0&&n===13)console.log('Playing',await phone.locator('.pad-hearts small').textContent())
        if(i===0&&n===12){
          await phone.waitForTimeout(370)
          await shot('trick',tv)
        }
      }
    }
  }
  try{
    await phones[1].setViewportSize(sizes.small)
    await phones[2].setViewportSize(sizes.landscape)
    await room.start()
    await shot('pass')
    for(const phone of phones.slice(0,3))await checkHand(phone)
    await Promise.all(phones.map(drive))
    await shot('results')
    for(const phone of phones){
      await fits(phone)
      await phone.locator('#tableAgain').tap()
    }
    await phones[0].locator('#tableAgain',{hasText:'Rematch'}).tap()
    await phones[0].locator('.pass').waitFor()
    await shot('rematch',tv)
  }finally{await room.close()}
}

// Exercise the shared hand at its maximum size and invalidate an active touch.
async function checkHand(phone){
  await phone.evaluate(async()=>{
    const {handPad}=await import('/kit/hand-pad.js')
    const root=document.createElement('section')
    root.style.cssText='position:fixed;inset:90px 8px 55px;z-index:100;background:#122536'
    document.querySelector('#table').append(root)
    window.plays=[]
    window.testHand=handPad(root,{play:c=>window.plays.push(c),explain:s=>root.title=s})
    window.sample={step:1,hand:Array.from({length:17},(_,i)=>i),legal:[0,1],reason:'Follow suit'}
    window.testHand.update(window.sample)
  })
  const sample=phone.locator('#table > section button')
  const boxes=await sample.evaluateAll(nodes=>nodes.map(el=>el.getBoundingClientRect().toJSON()))
  assert.equal(boxes.length,17)
  for(const b of boxes)assert.ok(b.width>=42&&b.y>=80&&b.bottom<phone.viewportSize().height,JSON.stringify(b))
  await sample.nth(2).tap()
  assert.equal(await phone.locator('#table > section').getAttribute('title'),'Follow suit')
  await sample.first().tap()
  const {x,y}=boxes[0]
  await phone.mouse.move(x+15,y+15)
  await phone.mouse.down()
  await phone.evaluate(()=>window.testHand.update({...window.sample,step:2}))
  await phone.mouse.up()
  assert.deepEqual(await phone.evaluate(()=>window.plays),[])
  await phone.evaluate(()=>{
    window.testHand.destroy()
    document.querySelector('#table > section').remove()
  })
}
