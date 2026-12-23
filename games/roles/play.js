import {open,sizes} from '../../tools/browser.mjs'
import assert from 'node:assert/strict'

import {execFileSync} from 'node:child_process'

// The browser helper closes its singleton WebSocket server on teardown.
const laptop=process.argv.includes('--laptop')
if(!laptop)execFileSync(process.execPath,[process.argv[1],'--laptop'],{stdio:'inherit'})
const room=await open({kind:'roles',humans:laptop?10:5,laptop})
const {tv,phones,start,shot,fits}=room
const all=fn=>Promise.all(phones.map(fn))
const phase=state=>all(p=>p.locator('[data-phase="'+state+'"]').waitFor({timeout:15000}))
const first=async sel=>(await Promise.all(phones.map(async p=>await p.locator(sel).count()?p:null))).find(Boolean)
async function drag(p){
  const badge=p.locator('.badge')
  await badge.dispatchEvent('pointerdown',{pointerId:1})
  const side=(await p.locator('.pad-roles aside').textContent()).includes('Pearl adds soot')?.8:.2
  await badge.dispatchEvent('pointerup',{pointerId:1})
  const b=p.locator('.spark')
  const {x,width}=await b.boundingBox()
  const fire=(type,frac)=>b.dispatchEvent('pointer'+type,{pointerId:1,pointerType:'touch',clientX:x+width*frac})
  await fire('down',.5)
  await p.waitForTimeout(950)
  await fire('move',side)
  await fire('up',side)
  await p.getByText('Sealed',{exact:true}).waitFor({timeout:3000})
}
try{
  await start()
  if(laptop){
    await phase('pick')
    await all(fits)
    const lead=await first('.seat')
    await lead.locator('.seat').first().click()
    await shot('laptop',lead,tv)
  }else await festival()
}finally{await room.close()}

async function festival(){
  for(const [i,size] of ['phone','small','landscape'].entries()){
    await phase('pick')
    await all(p=>p.setViewportSize(sizes[size]))
    const lead=await first('.seat')
    await all(fits)
    await shot(size+'-pick',tv,lead)
    const badge=lead.locator('.badge')
    await badge.dispatchEvent('pointerdown',{pointerId:1})
    await lead.locator('.pad-roles aside').waitFor()
    await badge.dispatchEvent('pointerup',{pointerId:1})
    assert.equal(await lead.locator('.pad-roles aside').isVisible(),false)
    const count=[2,3,2][i]
    for(let j=0;j<count;j++)await lead.locator('.seat').nth(j).tap()
    await lead.locator('.confirm').tap()
    await lead.locator('.poll').tap()
    await phase('vote')
    await all(fits)
    await shot(size+'-vote',lead)
    await all((p,j)=>p.locator(j===4?'.no':'.yes').tap())
    await phase('roll')
    await shot(size+'-roll',tv)
    await phase('fly')
    await all(fits)
    await shot(size+'-fly',phones[0])
    await Promise.all(phones.slice(0,count).map(drag))
    await phase('light')
    await shot(size+'-light',tv)
  }
  await phase('results')
  await all(fits)
  await shot('end',tv,phones[0])
  await phones[0].locator('.book').tap()
  await shot('history',phones[0])
  await phones[0].locator('.close').tap()
  await Promise.all(phones.map(p=>p.locator('#tableAgain').tap()))
  await phones[0].getByRole('button',{name:'Rematch',exact:true}).filter({visible:true}).first().tap()
  await phase('pick')
  await phones[0].locator('#options summary').tap()
  await phones[0].locator('#endGame').tap()
  await tv.locator('#lobby').waitFor()
}
