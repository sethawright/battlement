import {execFileSync} from 'node:child_process'
import {open} from '../../tools/browser.mjs'
import assert from 'node:assert/strict'

async function play(size,laptop=false){
  const room=await open({kind:'telephone',humans:3,size,laptop})
  const {phones,tv,shot,fits}=room
  const [a,b,d]=phones
  const pad=p=>p.locator('#tablePad')
  const touch=el=>laptop?el.click():el.tap()
  const press=(p,name)=>touch(pad(p).getByRole('button',{name,exact:true}))
  async function check(phase){
    for(const p of phones){
      await pad(p).locator('.'+phase).waitFor()
      await fits(p)
    }
    await shot(phase,a,tv)
  }
  async function draw(p,i){
    await press(p,['Mint','Cherry','Blue'][i])
    const paper=pad(p).locator('canvas')
    const {x,y,width:w}=await paper.boundingBox()
    const path=async points=>{
      for(const [j,[u,v]] of points.entries()){
        await paper.dispatchEvent(j?'pointermove':'pointerdown',{
          pointerId:1,pointerType:'touch',clientX:x+w*u,clientY:y+w*v,button:0,buttons:1})
      }
      const [u,v]=points.at(-1)
      await paper.dispatchEvent('pointerup',{pointerId:1,pointerType:'touch',clientX:x+w*u,clientY:y+w*v})
    }
    await path([[.12,.45],[.31,.37],[.51,.13],[.7,.37],[.9,.45],[.7,.57],[.32,.57],[.12,.45]])
    await press(p,'Ink')
    await press(p,'Bold')
    for(const u of [.42,.58])await path([[u,.39],[u,.41]])
    await press(p,'Sun')
    for(const u of [.32,.5,.68])await path([[u,.66],[u,.84]])
  }
  try{
    for(const p of phones)p.setDefaultTimeout(5000)
    await room.start()
    for(let match=0;match<2;match++){
      await check('prompt')
      for(const p of phones){
        await touch(pad(p).locator('.area button').first())
        await press(p,'Done')
      }
      await pad(a).locator('.draw').waitFor()
      await Promise.all(phones.map(draw))
      await press(a,'Clear')
      await press(a,'Undo')
      await press(a,'Done')
      await press(a,'Keep editing')
      await pad(a).locator('.draw canvas').waitFor()
      await check('draw')
      for(const p of phones)await press(p,'Done')
      await check('guess')
      for(const p of phones){
        await touch(pad(p).locator('input'))
        await pad(p).locator('input').fill('A saucer looking for its cup')
        await press(p,'Done')
      }
      await check('reveal')
      await press(d,'Love!')
      for(const p of phones){
        await press(p,'Next')
        if(p===a){
          await press(p,'Back')
          await press(p,'Next')
          await press(b,'Wow!')
          await a.waitForTimeout(950)
          await shot('sketch',tv)
        }
        await press(p,'Next')
        await press(p,p===d?'Finish':'Next chain')
      }
      await check('vote')
      await press(a,'›')
      await pad(a).getByText('2 / 2').waitFor()
      for(const p of phones)await press(p,'Vote for this')
      await check('results')
      if(match)break
      for(const p of phones)await touch(p.locator('#tableAgain'))
      await touch(a.locator('#tableAgain',{hasText:'Rematch'}))
      await pad(a).locator('.prompt').waitFor()
      assert.equal(await pad(a).locator('input').inputValue(),'')
      await shot('rematch',a)
    }
  }finally{
    await room.close()
  }
}
// open() closes the shared WebSocket server. Give each viewport a fresh process.
const size=process.argv[2]
if(size)await play(size==='laptop'?'phone':size,size==='laptop')
else for(const mode of ['phone','small','landscape','laptop']){
  execFileSync(process.execPath,[process.argv[1],mode],{stdio:'inherit'})
}
