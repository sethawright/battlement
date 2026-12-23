import {deck,suit,rank} from '../../kit/cards.js'
import {seeded} from '../../kit/testing.js'
import {targets,hint} from './moves.js'

export const verified={
  1:[1,2,5,9,10,17,19,20,22,28,29,31,33,36,37,44,47,48,50,52,53,64,65,68,71,76,85,86,87,88,91,93,94,95,96,98,99,103,106,111,113,114,115,116,120,124,125,130,131,132,134,135,138,142,145,150,156,158,159,160,163,164,166,169],
  3:[9,17,20,29,36,53,65,111,119,149,150,194,207,218,219,223,228,229,248,253,255,257,259,261,271,280,282,289,294,334,338,343,345,355,368,413,430,436,444,445,455,469,480,489,491,512,515,521,537,545,559,575,579,583,608,615,621,624,628,652,664,681,684,686]
}

function layout(cards){
  const piles=Array.from({length:12},()=>[])
  for(let i=0;i<7;i++)for(let j=i;j<7;j++)piles[j].push(cards.pop())
  return {piles,stock:cards,down:[0,1,2,3,4,5,6]}
}

function deal(g,now){
  const pool=verified[g.draw]
  let seed=g.randomDeal?null:pool[Math.floor(g.random()*pool.length)]
  if(seed&&seed===g.seed)seed=pool[(pool.indexOf(seed)+1)%pool.length]
  Object.assign(g,layout(deck(g.randomDeal?g.random:seeded(seed))),{
    seed,phase:'play',history:[],started:now,ended:null,last:null,at:now,next:now+1200,
    moves:0,second:0,advice:null,queue:[],passes:0
  })
  return signal(g,'shuffle')
}

function start({players,options={},now,random,previous}){
  const g={player:players[0].id,draw:options.draw===3?3:1,randomDeal:options.deal==='random',
    random,seed:previous?.seed,cue:{id:0}}
  deal(g,now)
  return g
}

function signal(g,sound){
  g.cue={id:g.cue.id+1,sound}
  return true
}

function apply(b,{type,from,index,to},draw){
  if(type==='draw'){
    if(!b.stock.length)b.stock=b.piles[7].splice(0).reverse()
    else b.piles[7].push(...b.stock.splice(-draw).reverse())
  }else{
    const pile=b.piles[from]
    b.piles[to].push(...pile.splice(index))
    if(from<7&&b.down[from]&&b.down[from]===pile.length)b.down[from]--
  }
}

function snapshot(g){
  return {piles:g.piles.map(p=>p.slice()),down:g.down.slice(),stock:g.stock.slice(),moves:g.moves,passes:g.passes}
}

// Only take over if a complete legal sweep exists, including draw-three passes.
function sweep(g){
  if(g.down.some(Boolean))return []
  const b=snapshot(g),queue=[]
  let recycled=false
  while(b.piles.slice(0,8).some(p=>p.length)||b.stock.length){
    const from=b.piles.findIndex((p,i)=>i<8&&p.length&&b.piles[8+suit(p.at(-1))].length===rank(p.at(-1)))
    let action
    if(from>=0){
      const pile=b.piles[from]
      action={type:'move',from,index:pile.length-1,to:8+suit(pile.at(-1))}
      recycled=false
    }else{
      if(!b.stock.length){
        if(recycled||!b.piles[7].length)return []
        recycled=true
      }
      action={type:'draw'}
    }
    queue.push(action)
    apply(b,action,g.draw)
  }
  return queue
}

function advance(g,m,now){
  const draw=m.type==='draw',recycle=draw&&!g.stock.length
  g.last=draw?{from:recycle?7:12,to:recycle?12:7,index:0,count:1}:
    {from:m.from,index:m.index,to:m.to,count:g.piles[m.from].length-m.index}
  g.last.down=g.down[g.last.from]??0
  if(!draw)g.passes=0
  else if(recycle)g.passes++
  apply(g,m,g.draw)
  g.moves++
  g.at=now
  g.next=now+900
  g.advice=null
  if(g.piles.slice(8).every(p=>p.length===13)){
    g.phase='celebrate'
    g.ended=now
    return signal(g,'win')
  }
  if(g.phase==='play')g.queue=sweep(g)
  if(g.queue.length){
    g.phase='finish'
    g.next=now+155
  }
  return signal(g,recycle?'shuffle':m.to>=8?'chip':'card')
}

function input(g,id,m,now){
  if(id!==g.player||!m||!['play','finish'].includes(g.phase)||m.rev!==g.cue.id)return false
  if(m.type==='new'&&m.confirm===true)return deal(g,now)
  if(m.type==='undo'&&g.history.length){
    Object.assign(g,g.history.pop(),{phase:'play',queue:[],at:now,last:null,advice:null,next:now+1200})
    return signal(g,'slide')
  }
  if(g.phase!=='play')return false
  if(m.type==='hint'){
    const action=hint(publicBoard(g))
    g.advice=action?.type==='draw'&&g.passes>1?null:action
    return signal(g,'tap')
  }
  if(m.type==='draw'){
    if(!g.stock.length&&!g.piles[7].length)return false
  }else if(m.type==='move'){
    const {from,index,to}=m
    if(![from,index,to].every(Number.isInteger)||from<0||from>11||index<(g.down[from]??0)||
      !targets(g.piles,from,index).includes(to))return false
  }else return false
  g.history.push(snapshot(g))
  return advance(g,m,now)
}

function tick(g,now,auto){
  if(g.phase==='results')return false
  if(g.phase==='celebrate'){
    if(now-g.ended>=3400)g.phase='results'
    return true
  }
  if(now>=g.next){
    if(g.phase==='finish')return advance(g,g.queue.shift(),now)
    if(auto(g.player)){
      g.next=now+1000
      const action=hint(publicBoard(g))
      if(action&&g.passes<2)return input(g,g.player,{...action,rev:g.cue.id},now)
    }
  }
  const second=Math.floor((now-g.started)/1000),changed=second!==g.second
  g.second=second
  return changed||now-g.at<300
}

function publicBoard(g){
  return {stock:g.stock.length,piles:g.piles.map((p,i)=>p.map((card,j)=>
    j<g.down[i]||i===7&&j<p.length-3?null:card))}
}

function view(g,id,now){
  const won=g.ended!==null
  return {...publicBoard(g),phase:g.phase,cue:g.cue,draw:g.draw,moves:g.moves,last:g.last,
    at:g.at,undo:!!g.history.length,seconds:Math.floor(((g.ended??now)-g.started)/1000),
    advice:g.advice,stuck:g.cue.sound==='tap'&&!g.advice,
    status:won?'All four suits complete!':g.phase==='finish'?'Finishing the deal':'Draw '+(g.draw===1?'one':'three')}
}

export const rules={start,input,tick,view}
