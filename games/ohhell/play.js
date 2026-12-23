import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {open,sizes} from '../../tools/browser.mjs'

const kind='ohhell',lock='.pad-ohhell .lock',legal='.handPad button:enabled:not(.dim)'
if(process.argv.includes('--laptop')){
  const room=await open({kind,laptop:true,bots:2})
  try{
    await room.start()
    const [p]=room.phones
    await p.locator(lock).waitFor()
    await room.fits(p)
    await room.shot('laptop',p)
    await p.locator(lock).click()
    await p.locator(legal).first().dblclick()
    await p.locator('.handPad button').first().waitFor({state:'hidden'})
  }finally{await room.close()}
}else{
  execFileSync(process.execPath,[process.argv[1],'--laptop'],{stdio:'inherit'})
  await match()
}

async function match(){
  const room=await open({kind,humans:3,options:{length:0}})
  const {phones,tv,shot,fits}=room
  async function drive(p,i){
    let round=0
    while(true){
      await p.waitForFunction(([legal,lock])=>document.querySelector(legal)||
        document.querySelector(lock)?.offsetWidth||document.querySelector('#tableAgain').offsetWidth,[legal,lock])
      if(await p.locator('#tableAgain').isVisible())return
      await fits(p)
      if(await p.locator(lock).isVisible()){
        round++
        if(round===1&&i===1)await p.locator('[aria-label="Increase bid"]:enabled').tap()
        if(round===1||round===3)await shot('bid'+round,p)
        if(i===0&&round===1)assert.match(await p.locator('.pad-ohhell .head span').textContent(),/Skip 0/)
        await p.locator(lock).tap()
        await p.locator(lock).waitFor({state:'hidden'})
      }else{
        const card=p.locator(legal).first()
        const n=await p.locator('.handPad button').count()
        await card.tap()
        if(round===3&&n===3)await shot('lift',p)
        await card.tap()
        await p.waitForFunction(n=>document.querySelectorAll('.handPad button').length<n,n)
        if(i===0&&round===3&&n===3){
          await p.waitForTimeout(400)
          await shot('trick',tv)
        }
      }
    }
  }
  try{
    await phones[1].setViewportSize(sizes.small)
    await phones[2].setViewportSize(sizes.landscape)
    await room.start()
    await shot('open',tv)
    await Promise.all(phones.map(drive))
    await shot('results')
    for(const p of phones){
      await fits(p)
      await p.locator('#tableAgain').tap()
    }
    await phones[0].locator('#tableAgain',{hasText:'Rematch'}).tap()
    await phones[0].locator('.handPad button').first().waitFor()
    await shot('rematch',tv)
    for(const p of phones)await maximum(p,room)
  }finally{await room.close()}
}

async function maximum(p,{fits,shot}){
  await p.evaluate(async()=>{
    const {pad}=await import('/games/ohhell/pad.js')
    const root=document.querySelector('#tablePad')
    pad(root,()=>{}).update({game:{step:100,phase:'bid',hand:Array.from({length:17},(_,i)=>i*3),
      seats:[{id:0,bid:null,score:137}],turn:0,round:17,size:17,total:12,up:1,trump:0,blocked:5}},{id:0})
  })
  await fits(p)
  await shot('maximum',p)
  const plus=p.locator('[aria-label="Increase bid"]')
  for(let i=0;i<5;i++)await plus.tap()
  assert.equal(await p.locator('.dial output').textContent(),'6')
  const boxes=await p.locator('.handPad button').evaluateAll(nodes=>nodes.map(el=>el.getBoundingClientRect().toJSON()))
  assert.equal(boxes.length,17)
  for(const b of boxes)assert.ok(b.width>=42,JSON.stringify(b))
}
