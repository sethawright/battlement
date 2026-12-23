import {games} from './games.js'

// Loads a game from its folder, paints the shared screen and mounts the
// phone controller. The room, lobby and results stay in game.js.
const $=id=>document.getElementById(id)
const cache={}
export function painter(kind){
  return (cache[kind]??={}).view??=import(`/games/${kind}/view.js`)
}
function controller(kind){
  return (cache[kind]??={}).pad??=new Promise((resolve,reject)=>{
    const link=document.createElement('link')
    link.rel='stylesheet'
    link.href=`/games/${kind}/pad.css`
    link.onload=()=>import(`/games/${kind}/pad.js`).then(resolve,reject)
    link.onerror=()=>reject(Error('Could not load '+kind))
    document.head.append(link)
  })
}
export function tableControls(kind,send){
  let latest,view,pad,mounted,run=0
  function unmount(){
    pad?.destroy?.()
    pad=null
    mounted=null
    $('tablePad').replaceChildren()
    $('tablePad').className=''
  }
  function reset(){
    run++
    latest=null
    unmount()
    $('table').hidden=true
  }
  function show(){
    const {r,player,watch}=latest
    if(watch&&view){
      const c=$('arenaCanvas').getContext('2d')
      c.save()
      view.paint(c,r)
      c.restore()
    }
    pad?.update(r,player)
  }
  function fail(error){
    console.error(error)
    $('error').textContent='Could not load '+games[kind].title+'. Refresh the page.'
  }
  async function mount(match){
    unmount()
    mounted=match
    const id=++run
    const module=await controller(kind)
    if(id!==run)return
    $('tablePad').className='pad-'+kind
    pad=module.pad($('tablePad'),send)
    show()
  }
  function update(r,player,watch){
    latest={r,player,watch}
    $('table').hidden=!player
    if(watch&&!view)painter(kind).then(module=>{view=module;if(latest)show()}).catch(fail)
    if(player&&mounted!==r.match)mount(r.match).catch(fail)
    show()
  }
  return {update,reset}
}
// Build the picker from the catalog. Classic games already have their covers.
export function buildPicker(categories,choose){
  const classics=new Map([...document.querySelectorAll('.cabinet')].map(el=>[el.dataset.game,el]))
  const tabs=$('categories'),shelves=$('shelves')
  const sections=[]
  for(const category of categories){
    const list=Object.entries(games).filter(([,g])=>g.category===category.id)
    if(!list.length)continue
    const shelf=document.createElement('section')
    shelf.id='shelf-'+category.id
    shelf.className='shelf'
    const heading=document.createElement('h2')
    heading.textContent=category.title
    const grid=document.createElement('div')
    grid.className='cabinets'
    for(const [id,g] of list){
      let el=classics.get(id)
      if(!el){
        el=document.createElement('button')
        el.className='cabinet'
        el.dataset.game=id
        el.innerHTML='<span class="cover"><canvas width="512" height="144" aria-hidden="true"></canvas><strong></strong></span>'+
          '<span class="cabinetInfo"><span></span><span>Host game →</span></span>'
        const title=el.querySelector('strong')
        title.textContent=g.title
        title.style.fontSize=Math.min(13,125/g.title.length)+'cqw'
        el.classList.add('modern')
        painter(id).then(view=>view.cover(el.querySelector('canvas').getContext('2d'))).catch(console.error)
      }
      el.querySelector('.cabinetInfo span').textContent=g.players.toUpperCase()+' · '+g.tag
      el.onclick=()=>choose(id)
      grid.append(el)
    }
    shelf.append(heading,grid)
    shelves.append(shelf)
    const tab=document.createElement('button')
    tab.type='button'
    tab.className='outline'
    tab.textContent=category.title
    tab.onclick=()=>select(category.id)
    tabs.append(tab)
    sections.push({id:category.id,shelf,tab})
  }
  function select(id){
    sessionStorage.category=id
    for(const s of sections){
      s.shelf.hidden=id!=='all'&&s.id!==id
      s.tab.setAttribute('aria-pressed',s.id===id)
    }
    all.setAttribute('aria-pressed',id==='all')
  }
  const all=document.createElement('button')
  all.type='button'
  all.className='outline'
  all.textContent='All games'
  all.onclick=()=>select('all')
  tabs.prepend(all)
  // Arrow keys move between tiles by position, for a browser on a TV.
  $('picker').addEventListener('keydown',e=>{
    const step={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
    if(!step)return
    const from=document.activeElement.getBoundingClientRect()
    const center=b=>[b.left+b.width/2,b.top+b.height/2]
    const [x,y]=center(from)
    let best,score=Infinity
    for(const el of $('picker').querySelectorAll('button')){
      if(el===document.activeElement||!el.offsetParent)continue
      const [u,v]=center(el.getBoundingClientRect())
      const along=(u-x)*step[0]+(v-y)*step[1],across=Math.abs((u-x)*step[1])+Math.abs((v-y)*step[0])
      if(along<8||step[0]&&across>30)continue
      if(along+across*2<score){score=along+across*2;best=el}
    }
    if(best){e.preventDefault();best.focus()}
  })
  const saved=sessionStorage.category
  select(sections.some(s=>s.id===saved)?saved:'all')
}
