import {execFileSync} from 'node:child_process'
import {open} from '../../tools/browser.mjs'
import assert from 'node:assert/strict'

async function play(size,laptop=false){
  const room=await open({kind:'holdem',humans:2,size,laptop})
  const {phones,tv,shot,fits}=room
  const tap=async(p,s)=>p.locator(s)[laptop?'click':'tap']({timeout:3500})
  const actor=()=>Promise.any(phones.map(async p=>{
    await p.locator('.pad-holdem .call').waitFor({timeout:12000})
    return p
  }))
  try{
    await room.start()
    const p=await actor()
    await fits(p)
    await shot(size+'-deal',tv,p)
    const pocket=p.locator('.hand')
    await pocket.dispatchEvent('pointerdown',{pointerId:3,clientY:190})
    assert.equal(await pocket.locator('[data-card]').count(),2)
    await pocket.dispatchEvent('pointerup',{pointerId:3,clientY:190})
    assert.equal(await pocket.locator('.faceDown').count(),2)
    await tap(p,'.pad-holdem .lock')
    await tap(p,'.pad-holdem .raise')
    await tap(p,'.sizes button:first-child')
    await fits(p)
    await shot(size+'-raise',p)
    if(laptop)return
    for(let i=0;i<8;i++){
      const a=i?await actor():p
      if(!await a.locator('.adjust').isVisible())await tap(a,'.pad-holdem .raise')
      await tap(a,'.sizes button:last-child')
      await tap(a,'.pad-holdem .confirm')
      const other=phones.find(q=>q!==a)
      await tap(other,'.pad-holdem .call')
      await tv.waitForTimeout(6500)
      await shot(size+'-run',tv,other)
      await Promise.any([p.locator('#tableAgain').waitFor(),actor()])
      if(await p.locator('#tableAgain').isVisible())break
    }
    await fits(p)
    await shot(size+'-end',tv,p)
    await tap(phones[0],'#tableAgain')
    await tap(phones[1],'#tableAgain')
    await phones[0].getByRole('button',{name:'Rematch',exact:true}).tap({timeout:3500})
    const again=await actor()
    assert.ok(await again.locator('.pad-holdem .call').isVisible())
    await tap(again,'.pad-holdem .call')
    const next=phones.find(q=>q!==again)
    await next.locator('.pad-holdem .call').waitFor()
    const hand=next.locator('.hand')
    await hand.dispatchEvent('pointerdown',{pointerId:1,clientY:180,pointerType:'mouse'})
    await hand.dispatchEvent('pointerup',{pointerId:1,clientY:60,pointerType:'mouse'})
    await next.getByText('Fold anyway').tap({timeout:2500})
  }finally{await room.close()}
}
// Each open needs a fresh server module after WebSocketServer.close().
const size=process.argv[2]
if(size)await play(size,size==='laptop')
else for(const name of ['phone','small','landscape','laptop']){
  execFileSync(process.execPath,[process.argv[1],name],{stdio:'inherit'})
}
