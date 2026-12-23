// A real Chrome playthrough on a private server: one TV and several phones.
// Used by games/*/play.js. Nothing here touches the shared server.
import {chromium} from 'playwright-core'
import {mkdirSync,mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

export const sizes={small:{width:320,height:568},phone:{width:390,height:844},landscape:{width:844,height:390}}
export async function open({kind,humans=1,bots=0,options={},size='phone',laptop=false}){
  const {http,wss}=await import('../server.js')
  await new Promise(resolve=>http.listen(0,'127.0.0.1',resolve))
  const base='http://127.0.0.1:'+http.address().port
  const out=process.env.OUT||mkdtempSync(join(tmpdir(),kind+'-'))
  mkdirSync(out,{recursive:true})
  const browser=await chromium.launch({channel:'chrome',headless:!process.env.HEADED})
  const errors=[]
  async function page(settings){
    const context=await browser.newContext(settings),page=await context.newPage()
    page.on('pageerror',e=>errors.push(e.stack))
    page.on('console',m=>{if(m.type()==='error'&&!m.location().url.endsWith('favicon.ico'))errors.push(m.text())})
    await page.goto(base)
    return page
  }
  const tv=await page({viewport:{width:1920,height:1080}})
  await tv.locator(`[data-game="${kind}"]`).click()
  await tv.locator('#lobby').waitFor()
  const code=(await tv.locator('#room').textContent()).split(' ')[1]
  const phones=[]
  for(let i=0;i<humans;i++){
    const phone=await page(laptop?{viewport:{width:1440,height:900}}:
      {viewport:typeof size==='string'?sizes[size]:size,hasTouch:true,isMobile:true,deviceScaleFactor:2})
    await phone.goto(`${base}/?room=${code}&game=${kind}`)
    await phone.locator('#name').fill(['Ada','Grace','Jo','Finn','Mae','Kit','Bo','Lou','Ray','Sky'][i])
    await phone.locator('form button').first().click()
    await phone.locator('#ready').waitFor()
    phones.push(phone)
  }
  for(const [id,index] of Object.entries(options))await phones[0].locator(`[data-option="${id}"]`).selectOption(String(index))
  for(let i=0;i<bots;i++){
    await phones[0].locator('#bot').click()
    await phones[0].waitForFunction(n=>document.querySelectorAll('#crew>div').length===n,humans+i+1)
  }
  const shot=async(name,...pages)=>{
    for(const [i,p] of (pages.length?pages:[tv,...phones]).entries()){
      const label=p===tv?'tv':'phone'+(phones.indexOf(p)+1)
      await p.screenshot({path:join(out,`${name}-${label}.png`)})
    }
  }
  return {tv,phones,code,base,out,errors,shot,
    async start(){
      for(const phone of phones)await phone.locator('#ready').click()
      await phones[0].locator('#start:enabled').click()
      for(const phone of phones)await phone.locator('#tablePad > *').first().waitFor()
    },
    // The page must never scroll, and controls must stay inside the phone.
    async fits(phone){
      const issues=await phone.evaluate(()=>{
        const out=[],w=innerWidth,h=innerHeight
        if(document.documentElement.scrollWidth>w)out.push('Page is wider than the phone')
        for(const el of document.querySelectorAll('#tablePad button, #tablePad canvas, #tablePad input')){
          const b=el.getBoundingClientRect()
          if(b.width&&(b.right<2||b.left>w-2||b.bottom>h+1||b.top<-1))out.push((el.textContent||el.tagName)+' is outside')
        }
        return out
      })
      if(issues.length)throw Error(issues.join('\n'))
    },
    async close(){
      await browser.close()
      for(const ws of wss.clients)ws.terminate()
      wss.close();http.close()
      console.log('Screenshots: '+out)
      if(errors.length)throw Error('Browser errors:\n'+errors.join('\n'))
    }}
}
