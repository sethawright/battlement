import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {existsSync,readFileSync} from 'node:fs'
import {games,categories} from '../games.js'
import {deck,sortHand,cardName,card,high} from './cards.js'
import {drawCard} from './cards-view.js'
import {seeded} from './testing.js'

// Load the painters exactly as the TV app does, onto a surface that rejects
// bad numbers and colors. The app itself is checked by tvOS/Tests/render.sh.
const number=n=>assert.ok(typeof n==='number'&&Number.isFinite(n),'Painted with '+n)
const color=s=>assert.match(String(s),/^(#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})|rgba?\([\d., ]+\)|white)$/i)
function surface(){
  const calls={count:0,text:[]}
  const flat=list=>list.forEach(number)
  return {calls,
    save(){},restore(){},
    translate(...n){flat(n)},rotate(...n){flat(n)},scale(...n){flat(n)},clip:flat,
    shape(x,y,w,h,css,line,circle,alpha){calls.count++;flat([x,y,w,h,line,alpha]);color(css)},
    trace(path,css,line,cap,join,alpha){calls.count++;flat(path);flat([line,alpha]);color(css)},
    gradient(path,shape,stops,line,alpha){calls.count++;flat(path);flat(shape);flat([line,alpha]);stops.forEach((s,i)=>i%2?color(s):number(s))},
    blit(source,...n){assert.ok(source);flat(n)},
    measure:(s,size)=>s.length*size*.6,
    label(s,x,y,size,max,css,line,align,face,alpha){calls.count++;calls.text.push([s,size]);flat([x,y,size,max,line,alpha]);color(css)}
  }
}
function native(){
  const context=vm.createContext({makeSurface:surface,readSource:path=>readFileSync(path,'utf8')})
  const source=readFileSync('tvOS/Modules.js','utf8')+readFileSync('tvOS/Canvas.js','utf8')
  return vm.runInContext(`(()=>{${source}
    const load=moduleLoader(readSource,document)
    return {load,canvas:s=>new Canvas(s)}})()`,context)
}

test('the catalog describes every game for the pickers',()=>{
  assert.deepEqual(Object.keys(native().load('games.js').games),Object.keys(games))
  for(const [id,g] of Object.entries(games)){
    assert.ok(categories.some(c=>c.id===g.category),id)
    for(const field of ['title','players','tag','brief'])assert.ok(g[field],id+' '+field)
    assert.ok(g.min<=g.seats,id)
    for(const o of g.options??[])assert.ok(o.choices.some(([value])=>value===o.value),id+' '+o.id)
  }
})
test('cards cover the deck and sort by suit',()=>{
  assert.equal(new Set(deck(seeded())).size,52)
  assert.equal(cardName(card('Q','spades')),'queen of spades')
  assert.equal(high(0),13)
  assert.deepEqual(sortHand([0,12,13,1]),[1,12,0,13])
  const s=surface(),{load,canvas}=native()
  for(const id of [...Array(52).keys(),null])load('kit/cards-view.js').drawCard(canvas(s),id,50,50,90,{angle:.1,glow:'#fff'})
  assert.equal(typeof drawCard,'function')
  assert.ok(s.calls.count>500)
})
// Unknown sound names fail silently on screen, so play each game on autopilot.
const palette=new Set([...readFileSync('audio.js','utf8').match(/const cues=\{([\s\S]*?)\n\}/)[1].matchAll(/^  (\w+):/gm)].map(m=>m[1]))
for(const [id,g] of Object.entries(games)){
  if(!g.module)continue
  test(g.title+' only asks for sounds the screen can play',async()=>{
    const {rules}=await import(`../games/${id}/rules.js`)
    const players=Array.from({length:Math.max(g.min,2)},(_,id)=>({id,name:'P'+id,bot:g.bots!==false})).slice(0,g.seats)
    const options=Object.fromEntries((g.options??[]).map(o=>[o.id,o.value]))
    const state=rules.start({players,options,now:0,random:seeded(7)}),heard=new Set()
    for(let now=0,last;now<300000;now+=50){
      rules.tick(state,now,()=>true)
      const {phase,cue}=rules.view(state,null,now)
      if(cue.id!==last)[cue.sound].flat().forEach(name=>heard.add(name))
      last=cue.id
      if(phase==='results')break
    }
    assert.ok(heard.size>1)
    assert.deepEqual([...heard].filter(name=>!palette.has(name)),[])
  })
  test(g.title+' paints its cover and samples with the TV module loader',async()=>{
    for(const f of ['rules.js','view.js','pad.js','pad.css','frames.js'])assert.ok(existsSync(`games/${id}/${f}`),f)
    const {load,canvas}=native(),view=load(`games/${id}/view.js`)
    const tile=surface()
    view.cover(canvas(tile))
    assert.ok(tile.calls.count>10,'The cover is nearly empty')
    const {frames}=await import(`../games/${id}/frames.js`)
    const phases=new Set()
    for(const frame of frames()){
      phases.add(frame.game.phase)
      assert.equal(typeof frame.game.status,'string')
      assert.ok(Number.isInteger(frame.game.cue?.id),'cue')
      const s=surface()
      view.paint(canvas(s),JSON.parse(JSON.stringify({kind:id,code:'DEMO',me:null,now:0,options:{},...frame})))
      assert.ok(s.calls.count>10,'The screen is nearly empty')
      for(const [text,size] of s.calls.text)assert.ok(size>=18||!/\w/.test(text),`"${text}" is too small at ${size}px`)
    }
    assert.ok(phases.has('results'),'Include the results screen in frames()')
  })
}
