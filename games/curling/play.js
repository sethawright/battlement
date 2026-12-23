import {open} from '../../tools/browser.mjs'
import {spawn} from 'node:child_process'
import assert from 'node:assert/strict'

async function drag(session,lane,x,y,u,v,ms){
  const b=await lane.boundingBox()
  const event=(type,t)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[
    {x:b.x+b.width*(x+t*(u-x)),y:b.y+b.height*(y+t*(v-y))}]})
  await event('touchStart',0)
  const start=Date.now()
  for(let i=1;i<=12;i++){
    await new Promise(resolve=>setTimeout(resolve,Math.max(0,start+i*ms/12-Date.now())))
    await event('touchMove',i/12)
  }
  await event('touchEnd',1)
}

async function play(size,laptop=false){
  const game=await open({kind:'curling',size,laptop,bots:1,options:{ends:0}})
  const [p]=game.phones,lane=p.locator('.lane')
  const mode=state=>p.locator('.curl[data-mode="'+state+'"]')
  try{
    await game.start()
    const session=await p.context().newCDPSession(p)
    await mode('aim').waitFor()
    await game.fits(p)
    await game.shot(size+'-start')
    if(laptop){
      const b=await lane.boundingBox()
      await p.mouse.move(b.x+b.width/2,b.y+b.height*.85)
      await p.mouse.down()
      await p.mouse.move(b.x+b.width/2,b.y+b.height*.25,{steps:10})
      await p.mouse.up()
      await mode('sweep').waitFor()
      return
    }
    for(let n=0;n<12;n++){
      await mode('aim').or(mode('results')).waitFor({timeout:40000})
      if(await mode('results').count())break
      if(!n){
        await p.locator('.twist button').first().tap()
        const b=await p.locator('.setup input').boundingBox()
        await p.touchscreen.tap(b.x+b.width*.62,b.y+b.height/2)
      }
      await drag(session,lane,.5,.85,.5,.27,n%4===2?200:385)
      await mode('sweep').waitFor()
      await game.fits(p)
      for(let i=0;i<4;i++)await drag(session,lane,i%2?.8:.2,.5,i%2?.2:.8,.5,130)
      if(!n){
        await p.getByText('Sweeping!',{exact:true}).waitFor({timeout:1000})
        await game.shot(size+'-brush')
      }
      await mode('sweep').waitFor({state:'hidden'})
      if(!n)await game.shot(size+'-wait',p)
    }
    await mode('results').waitFor()
    await game.fits(p)
    await game.shot(size+'-end')
    console.log(size,'results',await p.locator('#tableResult').innerText())
    await p.locator('#tableAgain').tap()
    await mode('aim').waitFor()
    assert.match(await p.locator('.curl small').innerText(),/End 1/)
    console.log(size,'rematch started')
  }finally{await game.close()}
}

if(process.argv[2])await play(process.argv[2])
else{
  await play('laptop',true)
  await Promise.all(['phone','small','landscape'].map(size=>new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,[process.argv[1],size],{stdio:'inherit'})
    child.on('exit',code=>code?reject(Error(size+' failed')):resolve())
  })))
}
