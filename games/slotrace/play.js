import {execFileSync} from 'node:child_process'
import {open,sizes} from '../../tools/browser.mjs'
import assert from 'node:assert/strict'

const kind='slotrace'
async function touch(){
  const room=await open({kind,humans:3,bots:1})
  const {phones,shot,fits}=room
  try{
    await phones[1].setViewportSize(sizes.small)
    await phones[2].setViewportSize(sizes.landscape)
    await room.start()
    const drag=async(p,type,power)=>{
      const {x,y,width,height}=await p.locator('.trigger').boundingBox()
      await p.locator('.trigger').dispatchEvent('pointer'+type,{pointerType:'touch',pointerId:3,
        button:0,bubbles:true,clientX:x+width/2,clientY:y+height*(1-(power+5)/110)})
    }
    for(const p of phones)await fits(p)
    await shot('grid')
    await Promise.all(phones.map(p=>p.locator('.telemetry strong',{hasText:'GO!'}).waitFor()))
    await Promise.all(phones.map(p=>drag(p,'down',95)))
    await phones[0].waitForTimeout(500)
    await Promise.all(phones.map((p,i)=>drag(p,'move',[56,52,49][i])))
    await shot('race')
    await drag(phones[2],'move',-20)
    assert.equal(await phones[2].locator('.brake.held').count(),1)
    await drag(phones[2],'up',-20)
    await phones[2].locator('.brake').tap()
    await drag(phones[2],'down',54)
    for(const p of phones){
      await p.locator('#tableAgain').waitFor({timeout:80000})
      await fits(p)
    }
    await shot('results')
    for(const p of phones)await p.locator('#tableAgain').tap()
    await phones[0].locator('#tableAgain',{hasText:'Rematch'}).tap()
    await phones[0].locator('.trigger').waitFor()
    await shot('rematch',room.tv)
    await phones[0].locator('#options summary').tap()
    await phones[0].locator('#endGame').tap()
    await phones[0].locator('#ready').waitFor()
  }finally{await room.close()}
}
async function laptop(){
  const room=await open({kind,bots:1,laptop:true,options:{track:2}})
  const p=room.phones[0]
  try{
    await room.start()
    await p.locator('.telemetry strong',{hasText:'GO!'}).waitFor()
    await p.keyboard.down('ArrowRight')
    await p.waitForTimeout(950)
    await room.fits(p)
    assert.equal(await p.locator('output').textContent(),'55%')
    await room.shot('laptop',p,room.tv)
    await p.keyboard.up('ArrowRight')
  }finally{await room.close()}
}
// Closing the browser harness also closes its WebSocket server.
if(process.argv[2]==='laptop')await laptop()
else{
  execFileSync(process.execPath,[process.argv[1],'laptop'],{stdio:'inherit'})
  await touch()
}
