import {startBackgammon,backgammonInput,playBackgammonBot} from './backgammon.js'
import {startCrib,cribView,cribInput,advanceCrib} from './cribbage.js'
import {startChess,chessInput,chooseChessMove} from './chess-game.js'
import {startSky,fly,tickSky} from './skytilt.js'
import {games} from './games.js'
import {startCourt,movePaddle,tickCourt} from './crosscourt.js'
import {defaultGunHP,gunOptions} from './rules.js'
import {start,tick,action} from './match.js'
import {playBot} from './bots.js'
import {createServer} from 'node:http'
import {readFileSync,readdirSync} from 'node:fs'
import {randomInt, randomUUID} from 'node:crypto'
import {networkInterfaces} from 'node:os'
import {WebSocketServer} from 'ws'
import QRCode from 'qrcode'

const rooms = new Map()
// Rules for the games in games/. The contract is in games/README.md.
const engines={}
for(const [id,g] of Object.entries(games))if(g.module)engines[id]=(await import(`./games/${id}/rules.js`)).rules
const realTime={
  crosscourt:{start:startCourt,input:movePaddle,tick:tickCourt},
  skytilt:{start:startSky,input:fly,tick:tickSky}
}
const files = new Map(['back-view.js','back-controls.js','crib-view.js','crib-controls.js','chess-view.js','chess-controls.js','skytilt.js','sky-view.js','sky-controls.js','games.js','crosscourt.js','court-view.js','court-controls.js','index.html','panorama.js','audio.js','game.js','style.css','view.js','rules.js'].map(f =>
  ['/'+f, [readFileSync(f), f.endsWith('js')?'application/javascript':f.endsWith('css')?'text/css':'text/html']]))
// Everything a browser may import. Rules, tests and samples stay here.
for(const folder of ['kit','games'])for(const f of readdirSync(folder,{recursive:true})){
  if(!/\.(js|css)$/.test(f)||/(^|\/)(rules|frames|testing|play)\.js$|\.test\.js$/.test(f))continue
  files.set(`/${folder}/${f}`,[readFileSync(`${folder}/${f}`),f.endsWith('js')?'application/javascript':'text/css'])
}
for(const name of readdirSync('kit/foley')){
  if(name.endsWith('.wav'))files.set('/kit/foley/'+name,[readFileSync('kit/foley/'+name),'audio/wav'])
}
files.set('/table.js',[readFileSync('table.js'),'application/javascript'])
files.set('/jersey.woff2',[readFileSync('node_modules/@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2'),'font/woff2'])
files.set('/phaser.js',[readFileSync('node_modules/phaser/dist/phaser.min.js'),'application/javascript'])
const ip = Object.values(networkInterfaces()).flat().find(i=>!i.internal && i.family==='IPv4' && i.address.startsWith('192.168.'))?.address
const http = createServer(async (req,res)=>{
  const path = req.url.split('?')[0]
  const file = files.get(path==='/'?'/index.html':path)
  if(file){
    res.writeHead(200,{'Content-Type':file[1]==='audio/wav'?file[1]:file[1]+'; charset=utf-8'})
    return res.end(file[0])
  }
  if(path==='/qr'){
    const link = new URL(req.url,'http://localhost').searchParams.get('link')
    if(link && link.length<200){
      res.setHeader('Content-Type','image/svg+xml')
      return res.end(await QRCode.toString(link,{type:'svg',margin:2}))
    }
  }
  res.writeHead(404).end()
})
const wss = new WebSocketServer({server:http,maxPayload:32768})
function create(kind='battlement'){
  const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ'
  let code
  do {code=Array.from({length:4},()=>alphabet[randomInt(alphabet.length)]).join('')} while(rooms.has(code))
  const room={code,kind,players:[],clients:new Set(),game:null,manual:false,gunHP:defaultGunHP,rounds:7,delta:true,match:0,time:0,
    options:Object.fromEntries((games[kind].options??[]).map(o=>[o.id,o.value]))}
  rooms.set(code,room)
  return room
}
function send(ws,data){
  if(ws.readyState!==1)return
  // A slow client skips frames, then catches up once its buffer drains.
  ws.behind=ws.bufferedAmount>=64000
  if(!ws.behind)ws.send(JSON.stringify(data))
}
const online=p=>!!(p.bot||p.socket)
const leader=r=>r.players.find(p=>p.socket)
const active=r=>r.game&&r.game.phase!=='results'
// The computer plays for bots, and for a player who has been gone a while.
const autopilot=r=>id=>{
  const p=r.players.find(p=>p.id===id)
  return !p||!!p.bot||!p.socket&&Date.now()-p.away>15000
}
function broadcast(r,screensOnly=false){
  const players=r.players.map(({id,name,ready,bot,socket})=>({id,name,ready,bot,online:bot||!!socket}))
  const {bag,...game}=r.game||{}
  const data={code:r.code,kind:r.kind,manual:r.manual,players,leader:leader(r)?.id,gunHP:r.gunHP,rounds:r.rounds,delta:r.delta,
    game:r.game?game:null,now:Date.now()}
  const engine=engines[r.kind]
  if(engine)Object.assign(data,{options:r.options,match:r.match,now:r.time})
  for(const ws of r.clients){
    if(screensOnly&&ws.player)continue
    const me=ws.player?.id??null
    const view=engine?r.game&&engine.view(r.game,me,r.time):r.kind==='cribbage'&&r.game?cribView(r.game,me):data.game
    const preview=me===null&&r.preview
    send(ws,{...data,me,game:preview?{...view,preview}:view})
  }
}
function seat(r,name,bot=false){
  const id=Array.from({length:games[r.kind].seats},(_,i)=>i).find(n=>!r.players.some(p=>p.id===n))
  const p={id,name,bot,ready:bot,token:randomUUID()}
  r.players.push(p)
  return p
}
function scheduleChessBot(r){
  const g=r.game
  if(!active(r)||!r.players.some(p=>p.bot&&p.id===g.turn))return
  const id=g.turn
  setTimeout(async()=>{
    if(r.game!==g||!active(r))return
    const move=await chooseChessMove(g)
    if(r.game===g&&chessInput(g,id,{type:'move',move}))broadcast(r)
  },650).unref()
}
function updateCrib(r,now){
  r.nextCrib=r.game.phase==='claim'?Infinity:now+(r.game.phase==='count'?(r.game.show?4500:1800):1050)
  broadcast(r)
}
function toLobby(r){
  r.game=null
  r.players=r.players.filter(online)
  r.players.forEach(q=>q.ready=q.bot)
}
function input(r,p,m,now){
  const game=games[r.kind]
  const realtime=realTime[r.kind]
  const engine=engines[r.kind]
  if(active(r)){
    if(engine){
      if(m.type==='lobby'&&p===leader(r)){
        toLobby(r)
        broadcast(r)
      }else if(engine.input(r.game,p.id,m,r.time)&&r.kind!=='soccer'){
        // Soccer consumes input on its 60 Hz clock. Broadcasting on every
        // pointer event would send the same position repeatedly before then.
        broadcast(r)
      }
      return
    }
    if(r.kind==='backgammon'){
      if(m.type==='preview'){
        const g=r.game
        if(g.turn!==p.id||g.phase!=='move'||g.step!==m.step)return
        if(m.from!==null&&!g.moves.some(x=>x.from===m.from&&(m.to===null||m.to===x.to)))return
        r.preview=m.from===null?null:{from:m.from,to:m.to}
        return broadcast(r,true)
      }
      if(backgammonInput(r.game,p.id,m)){
        r.preview=null
        r.botTime=now+900
        broadcast(r)
      }
      return
    }
    if(r.kind==='cribbage'){
      if(cribInput(r.game,p.id,m))updateCrib(r,now)
      return
    }
    if(r.kind==='chess'){
      if(chessInput(r.game,p.id,m)){
        broadcast(r)
        scheduleChessBot(r)
      }
      return
    }
    if(realtime)return realtime.input(r.game,p.id,m,now)
    tick(r.game,now)
    if(!active(r))return broadcast(r)
    action(r.game,r.game.boards.find(b=>b.id===p.id),m,now)
    return
  }
  if(m.type==='ready')p.ready=!p.ready
  if(p===leader(r)){
    if(r.kind==='cribbage'&&m.type==='settings'&&!r.game)r.manual=m.manual===true
    if(r.kind==='battlement'&&m.type==='settings'&&!r.game){
      r.rounds=m.rounds===3?3:7
      r.delta=!!m.delta
      if(gunOptions.includes(m.gunHP))r.gunHP=m.gunHP
    }
    if(m.type==='bot'&&game.bots!==false&&!r.game&&r.players.length<game.seats){
      const name=['Scout','Rook','Finch','Piper','Dash','Juno','Moss','Pepper','Ziggy','Olive'].find(n=>!r.players.some(q=>q.name.toLowerCase()===n.toLowerCase()))
      seat(r,name,true)
    }
    if(m.type==='remove'&&!r.game)r.players=r.players.filter(q=>!q.bot||q.id!==m.id)
    if(m.type==='lobby'&&r.game){
      toLobby(r)
    }
    if(m.type==='option'&&!r.game){
      const option=game.options?.find(o=>o.id===m.id)
      if(option?.choices.some(([value])=>value===m.value))r.options[m.id]=m.value
    }
    if(m.type==='start'&&r.players.length>=game.min&&r.players.every(q=>online(q)&&q.ready)){
      if(r.kind==='battlement'&&r.game)r.players.push(r.players.shift())
      if(engine){
        r.match++
        r.game=engine.start({players:r.players.map(({id,name,bot})=>({id,name,bot})),options:r.options,
          previous:r.game,now:r.time,random:()=>randomInt(2**32)/2**32})
      }else if(r.kind==='cribbage'){
        r.game=startCrib(r.players,undefined,r.manual)
        r.nextCrib=now+1050
      }else if(r.kind==='backgammon'){
        r.game=startBackgammon()
        r.botTime=now+1000
      }else if(r.kind==='chess')r.game=startChess(r.players,r.game?.white)
      else if(realtime)r.game=realtime.start(r.players,now)
      else r.game=start(r.players,r.rounds,r.delta,now,r.game?.winners??[],r.gunHP)
      r.players.forEach(q=>q.ready=q.bot)
      if(r.kind==='chess')scheduleChessBot(r)
    }
  }
  broadcast(r)
}
function leave(ws){
  const r=ws.room
  if(!r)return
  r.clients.delete(ws)
  if(ws.player?.socket===ws){
    if(r.kind==='backgammon'&&ws.player.id===r.game?.turn)r.preview=null
    ws.player.socket=null
    ws.player.away=Date.now()
  }
  if(!r.clients.size)r.empty=Date.now()
  ws.room=ws.player=null
  broadcast(r)
}
wss.on('connection',(ws,req)=>{
  if(req.headers.origin && ![`http://${req.headers.host}`,`https://${req.headers.host}`].includes(req.headers.origin))return ws.close()
  ws.alive=true
  ws.on('pong',()=>ws.alive=true)
  ws.on('close',()=>leave(ws))
  ws.on('error',()=>ws.terminate())
  ws.on('message',raw=>{
    let m
    try {m=JSON.parse(raw)} catch{return}
    if(!m || typeof m!=='object')return
    const error=message=>send(ws,{error:message})
    const now=Date.now()
    if(!ws.room){
      if(!['create','join'].includes(m.type))return
      if(m.type==='create'&&m.kind!==undefined&&(typeof m.kind!=='string'||!Object.hasOwn(games,m.kind)))return error('Choose an available game.')
      const r=m.type==='create'?create(m.kind):rooms.get(m.code)
      if(!r)return error('Room not found. Check the four letters.')
      if(m.type==='join' && m.play){
        let p=r.players.find(p=>p.token===m.token)
        if(!p){
          if(r.game)return error('Game in progress. Watch now or join in the lobby.')
          if(r.players.length>=games[r.kind].seats)return error('All spots are taken. You can still watch.')
          const taken=name=>r.players.some(p=>p.name.toLowerCase()===name.toLowerCase())
          const name=String(m.name||'').trim().slice(0,14)||
            Array.from({length:10},(_,i)=>'Player '+(i+1)).find(n=>!taken(n))
          if(taken(name))return error('That name is taken.')
          p=seat(r,name)
        }
        if(p.socket){
          const previous=p.socket
          leave(previous)
          send(previous,{error:'Controller opened in another tab.'})
        }
        ws.player=p
        p.socket=ws
        send(ws,{token:p.token})
      }
      r.clients.add(ws)
      ws.room=r
      send(ws,{ip})
      return broadcast(r)
    }
    const r=ws.room,p=ws.player
    if(!p)return
    if(m.type==='leave'){
      if(!r.game)r.players=r.players.filter(q=>q!==p)
      return leave(ws)
    }
    input(r,p,m,now)
  })
})
setInterval(()=>{
  const now=Date.now()
  for(const r of rooms.values()){
    if(!r.clients.size&&now-r.empty>300000){rooms.delete(r.code);continue}
    const count=r.players.length
    if(!r.game)r.players=r.players.filter(p=>online(p)||now-p.away<20000)
    if(active(r)&&r.kind==='backgammon'){
      if(r.clients.size&&now>=r.botTime&&r.players.some(p=>p.bot&&p.id===r.game.turn)){
        playBackgammonBot(r.game)
        r.botTime=now+900
        broadcast(r)
      }
      continue
    }
    if(active(r)&&r.kind==='cribbage'){
      if(r.clients.size&&now>=r.nextCrib){
        if(advanceCrib(r.game))updateCrib(r,now)
        else r.nextCrib=Infinity
      }
      continue
    }
    if(active(r)&&(engines[r.kind]||realTime[r.kind]||r.kind==='chess'))continue
    if(active(r)){
      tick(r.game,now)
      if(now>=(r.botTime||0)){
        for(const p of r.players)if(p.bot)playBot(r.game,r.game.boards.find(b=>b.id===p.id),now)
        r.botTime=now+1050
      }
      broadcast(r)
    }else if(r.players.length!==count)broadcast(r)
  }
},50).unref()
// Run the faster arcade games independently of the siege clock.
setInterval(()=>{
  const now=Date.now()
  for(const r of rooms.values()){
    if(engines[r.kind]){
      // The room clock pauses while nobody is connected.
      const elapsed=Math.min(100,now-(r.ticked??now))
      r.ticked=now
      if(!r.clients.size)continue
      r.time+=elapsed
      const changed=active(r)&&engines[r.kind].tick(r.game,r.time,autopilot(r))
      if(changed||[...r.clients].some(ws=>ws.behind&&ws.bufferedAmount<16000))broadcast(r)
      continue
    }
    const mode=realTime[r.kind]
    if(!mode||!active(r))continue
    mode.tick(r.game,now)
    if(r.clients.size)broadcast(r)
  }
},1000/60).unref()
setInterval(()=>{
  for(const ws of wss.clients){
    if(!ws.alive)ws.terminate()
    else {ws.alive=false;ws.ping()}
  }
},15000).unref()
export {http,wss}
if(import.meta.main)http.listen(Number(process.env.PORT||3210),'0.0.0.0',()=>console.log('BATTLEMENT  http://'+ip+':'+http.address().port))
