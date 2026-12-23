import {open} from '../../tools/browser.mjs'
import {spawn} from 'node:child_process'
import assert from 'node:assert/strict'

async function play(size){
  const laptop=size==='laptop'
  const app=await open({kind:'golf',size,laptop,options:{holes:0}})
  const [phone]=app.phones
  const pad=phone.locator('.pull')
  const tap=async selector=>laptop?phone.locator(selector).click():phone.locator(selector).tap()
  try{
    await app.start()
    await app.fits(phone)
    await app.shot(size+'-ready')
    if(laptop){
      const b=await pad.boundingBox()
      await phone.mouse.move(b.x+b.width/2,b.y+b.height/2)
      await phone.mouse.down()
      await phone.mouse.move(b.x+34,b.y+b.height/2)
      await phone.mouse.up()
      await phone.locator('[data-phase=roll]').waitFor()
      return
    }
    await pad.tap()
    const shots=[[-.472554,.796177],[-1.181227,.687677],[-.396748,.73064],[-.606897,.835119]]
    for(const [i,[a,power]] of shots.entries()){
      await phone.locator('[data-phase=aim][data-turn="'+(i+1)+'"]').waitFor({timeout:12000})
      const b=await pad.boundingBox(),d=10+power*Math.min(135,b.width*.39,b.height*.41)
      const x=b.x+b.width/2,y=b.y+b.height/2
      const event=(name,k)=>pad.dispatchEvent('pointer'+name,{pointerId:45,pointerType:'touch',
        clientX:x-k*d*Math.cos(a),clientY:y-k*d*Math.sin(a),button:0})
      await event('down',0)
      await event('move',1)
      if(!i){
        await app.fits(phone)
        await app.shot(size+'-aim')
      }
      await event('up',1)
      await phone.locator('[data-phase=roll]').waitFor({timeout:3000})
    }
    await phone.locator('[data-phase=results]').waitFor({timeout:7000})
    await app.fits(phone)
    await app.shot(size+'-results')
    assert.match(await phone.locator('#tableResult').textContent(),/4 strokes/)
    await tap('#tableAgain')
    await phone.locator('[data-phase=aim][data-turn="1"]').waitFor()
    await app.fits(phone)
    console.log(size,'rematch passed')
  }finally{await app.close()}
}

// Each playthrough owns its own HTTP and WebSocket servers.
if(process.argv[2])await play(process.argv[2])
else await Promise.all(['phone','small','landscape','laptop'].map(size=>new Promise((resolve,reject)=>{
  spawn(process.execPath,[import.meta.filename,size],{stdio:'inherit'}).on('exit',code=>
    code?reject(Error(size+' failed')):resolve())
})))
