import test from 'node:test'
import assert from 'node:assert/strict'
import WebSocket from 'ws'
import {http,wss} from './server.js'
import {start,tick,action} from './match.js'
import {resultAction,castleSecured,scoreFrame,trimWalls,key,piece,capture,compare,fits,cells,inside,owner,xy} from './rules.js'
import {playBot} from './bots.js'

test('only players can start and score, and a player can reclaim their seat', {timeout:5000}, async t=>{
  await new Promise(resolve=>http.listen(0,'127.0.0.1',resolve))
  t.after(()=>{wss.close();http.close()})
  async function connect(message){
    const ws=new WebSocket('ws://127.0.0.1:'+http.address().port)
    t.after(()=>ws.close())
    const client={
      send:data=>ws.send(JSON.stringify(data)),
      wait:predicate=>new Promise(resolve=>{
        function check(raw){
          const data=JSON.parse(raw)
          if(data.token)client.token=data.token
          if(predicate(data)){
            ws.off('message',check)
            resolve(data)
          }
        }
        ws.on('message',check)
      })
    }
    ws.once('open',()=>client.send(message))
    client.room=await client.wait(r=>r.code)
    return client
  }
  await t.test('Backgammon previews only legal active moves and clears the TV on drop',async()=>{
    const tv=await connect({type:'create',kind:'backgammon'})
    const join={type:'join',code:tv.room.code,play:true}
    const pads=[await connect(join),await connect(join)]
    for(const pad of pads)pad.send({type:'ready'})
    await tv.wait(r=>r.players.every(p=>p.ready))
    pads[0].send({type:'start'})
    const {game}=await tv.wait(r=>r.game)
    const {turn,step,moves}=game
    const {from,to}=moves[0]
    const preview={type:'preview',step,from,to}
    pads[1-turn].send(preview)
    pads[turn].send({...preview,to:99})
    pads[turn].send({...preview,to:null})
    const selected=await tv.wait(r=>r.game?.preview)
    assert.deepEqual(selected.game.preview,{from,to:null})
    pads[turn].send(preview)
    const hover=await tv.wait(r=>r.game?.preview?.to===to)
    assert.deepEqual(hover.game.points,game.points)
    pads[turn].send({type:'checker',step,...moves[0]})
    const next=await tv.wait(r=>r.game?.step===step+1)
    assert.equal(next.game.preview,undefined)
    assert.notDeepEqual(next.game.points,game.points)
  })
  await t.test('Cribbage sends private cards only to their controller, including reconnects',async()=>{
    const tv=await connect({type:'create',kind:'cribbage'})
    const join={type:'join',code:tv.room.code,play:true}
    const a=await connect(join),b=await connect(join)
    b.send({type:'settings',manual:true})
    assert.equal((await tv.wait(r=>r.code)).manual,false)
    a.send({type:'settings',manual:true})
    await tv.wait(r=>r.manual)
    a.send({type:'ready'})
    b.send({type:'ready'})
    await tv.wait(r=>r.players.every(p=>p.ready))
    const frames=[tv,a,b].map(c=>c.wait(r=>r.game))
    a.send({type:'start'})
    const [screen,one,two]=await Promise.all(frames)
    assert.equal(screen.game.manual,true)
    assert.equal(screen.game.hand,undefined)
    assert.equal(screen.game.starter,null)
    assert.equal(new Set([...one.game.hand,...two.game.hand]).size,12)
    const {hand,legal,hint,...publicState}=one.game
    assert.deepEqual(publicState,screen.game)
    const again=await connect({...join,token:a.token})
    assert.deepEqual(again.room.game.hand,hand)
  })
  await t.test('Skytilt accepts two riders, isolates inputs and supports rejoining',async()=>{
    const tv=await connect({type:'create',kind:'skytilt'})
    const join={type:'join',code:tv.room.code,play:true}
    const one=await connect(join),two=await connect(join)
    one.send({type:'ready'})
    two.send({type:'ready'})
    const lobby=await tv.wait(r=>r.players?.every(p=>p.ready))
    assert.equal(lobby.players.length,2)
    one.send({type:'start'})
    const start=await tv.wait(r=>r.game?.phase==='launch')
    assert.equal(start.game.riders.length,2)
    two.send({type:'fly',id:0,round:1,steer:-1,flap:true})
    const frame=await tv.wait(r=>r.game?.riders[1].steer===-1)
    assert.equal(frame.game.riders[0].steer,0)
    assert.equal(frame.game.riders[1].held,true)
    const again=await connect({...join,token:two.token})
    assert.equal(again.room.kind,'skytilt')
    assert.equal(again.room.me,1)
  })
  await t.test('Skytilt seats four, routes fourth-seat input and respects a bot gap',async()=>{
    const tv=await connect({type:'create',kind:'skytilt'})
    const join={type:'join',code:tv.room.code,play:true}
    const one=await connect(join)
    one.send({type:'bot'})
    await tv.wait(r=>r.players.length===2)
    const three=await connect(join),four=await connect(join)
    one.send({type:'bot'})
    for(const p of [one,three,four])p.send({type:'ready'})
    const lobby=await tv.wait(r=>r.players.every(p=>p.ready))
    assert.equal(lobby.players.length,4)
    one.send({type:'remove',id:1})
    await tv.wait(r=>r.players.length===3)
    one.send({type:'start'})
    const start=await tv.wait(r=>r.game?.phase==='launch')
    assert.deepEqual(start.game.riders.map(p=>p.id),[0,2,3])
    four.send({type:'fly',id:0,round:1,steer:1,flap:true})
    const frame=await tv.wait(r=>r.game?.riders[2].steer===1)
    assert.equal(frame.game.riders[0].steer,0)
    assert.equal(frame.game.riders[2].held,true)
    const again=await connect({...join,token:four.token})
    assert.equal(again.room.me,3)
  })
  await t.test('Crosscourt reserves four edges, rejects extra seats and routes input by socket',async()=>{
    const tv=await connect({type:'create',kind:'crosscourt'})
    const join={type:'join',code:tv.room.code,play:true}
    assert.equal(tv.room.kind,'crosscourt')
    const host=await connect(join)
    const second=await connect(join)
    const third=await connect(join)
    for(const pad of [host,second,third])pad.send({type:'ready'})
    await tv.wait(r=>r.players?.every(p=>p.ready))
    host.send({type:'start'})
    assert.equal((await tv.wait(r=>r.players)).game,null)
    const fourth=await connect(join)
    assert.deepEqual(fourth.room.players.map(p=>p.id),[0,1,2,3])
    const extra=new WebSocket('ws://127.0.0.1:'+http.address().port)
    t.after(()=>extra.close())
    const rejected=await new Promise(resolve=>{
      extra.on('message',raw=>{const m=JSON.parse(raw);if(m.error)resolve(m.error)})
      extra.on('open',()=>extra.send(JSON.stringify(join)))
    })
    assert.match(rejected,/spots/)
    fourth.send({type:'ready'})
    await tv.wait(r=>r.players?.every(p=>p.ready))
    host.send({type:'start'})
    await tv.wait(r=>r.game?.phase==='serve')
    fourth.send({type:'paddle',id:0,position:-1})
    const moved=await tv.wait(r=>r.game?.paddles[3].position<0)
    assert.equal(moved.game.paddles[0].position,0)
    const resumed=await connect({...join,token:fourth.token})
    assert.equal(resumed.room.me,3)
    assert.equal(resumed.room.kind,'crosscourt')
  })
  await t.test('blank names get unique defaults even when a player claimed one',async()=>{
    const host=await connect({type:'create'})
    const join={type:'join',code:host.room.code,play:true}
    await connect({...join,name:'player 1'})
    await connect({...join,name:'   '})
    const last=await connect(join)
    assert.deepEqual(last.room.players.map(p=>p.name),['player 1','Player 2','Player 3'])
  })
  await t.test('a solo player can rematch two bots and return to the lobby',async t=>{
    const tv=await connect({type:'create'})
    const pad=await connect({type:'join',code:tv.room.code,play:true})
    for(const type of ['bot','bot','ready','start'])pad.send({type})
    await pad.wait(r=>r.game?.phase==='choose')
    const now=Date.now()
    t.mock.method(Date,'now',()=>now+3600000)
    const result=await pad.wait(r=>r.game?.phase==='results')
    assert.equal(resultAction(result),'Rematch')
    assert.equal(result.players.length,3)
    pad.send({type:'ready'})
    pad.send({type:'start'})
    const next=await pad.wait(r=>r.game?.phase==='choose')
    assert.equal(next.game.round,1)
    assert.equal(next.code,result.code)
    t.mock.method(Date,'now',()=>now+7200000)
    await pad.wait(r=>r.game?.phase==='results')
    pad.send({type:'lobby'})
    const lobby=await pad.wait(r=>r.game===null)
    assert.equal(lobby.players.length,3)
  })
  const tv=await connect({type:'create'})
  const join={type:'join',code:tv.room.code}
  const player=await connect({...join,play:true,name:'Ada'})
  const other=await connect({...join,play:true,name:'Max'})
  const watcher=await connect(join)
  assert.equal(watcher.room.players.length,2)
  assert.equal(watcher.room.me,null)
  watcher.send({type:'start'})
  player.send({type:'ready'})
  other.send({type:'ready'})
  await watcher.wait(r=>r.players?.every(p=>p.ready))
  other.send({type:'start'})
  const extra=await connect(join)
  assert.equal(extra.room.game,null)
  player.send({type:'start'})
  const result=await watcher.wait(r=>r.game)
  assert.equal(result.game.phase,'choose')
  assert.equal(result.game.rounds,7)
  assert.ok(!JSON.stringify(result).includes(other.token))
  const resumed=await connect({...join,play:true,token:other.token})
  assert.equal(resumed.room.me,other.room.me)
  assert.equal(resumed.room.players.length,2)
  assert.equal(resumed.room.game.until,result.game.until)
})

const game=(count=2,rounds=7,delta=false)=>start(Array.from({length:count},(_,id)=>({id,name:'P'+id})),rounds,delta,0)
const next=g=>{
  tick(g,g.until)
  if(g.phase==='last'||g.phase==='choose')tick(g,g.until)
}
function input(g,b,type,fields={},now=g.until-1){
  if(g.phase==='battle'&&fields.at!==undefined&&fields.x===undefined){
    const [x,y]=xy(fields.at)
    fields={x:x+.5,y:y+.5}
  }
  action(g,b,{type,at:b.at,phase:g.phase,round:g.round,index:b.index,...fields},now)
}
test('corner leaks, a second enclosure survives independently and structures occupy space',()=>{
  const g=game()
  next(g)
  const b=g.boards[0]
  assert.equal(b.safe.length,1)
  assert.equal(fits(b,b.keeps[0],[0]),false)
  assert.equal(fits(b,key(53,4),[0,1]),false)
  b.walls.shift()
  capture(b)
  assert.equal(b.safe.length,0)
  for(let x=13;x<=16;x++)for(let y=6;y<=9;y++){
    if(x===13||x===16||y===6||y===9)b.walls.push(key(x,y))
  }
  capture(b)
  assert.deepEqual(b.safe,[b.keeps[1]])
})
test('guns reload independently, shells settle once and duplicate hits award one point',()=>{
  const g=game()
  next(g)
  const [a,b]=g.boards
  input(g,a,'place',{at:key(2,5)})
  assert.equal(a.guns.length,1)
  next(g)
  assert.equal(a.guns.length,3)
  const shot={target:1,at:b.walls[0]}
  for(let i=0;i<4;i++)input(g,a,'fire',shot)
  assert.equal(g.shots.length,3)
  next(g)
  assert.equal(a.hits,0)
  next(g)
  assert.equal(a.hits,1)
  assert.equal(b.safe.length,0)
  assert.equal(g.phase,'repair')
})
test('rotations, occupied cells, replayed placements and deadline',()=>{
  const g=game()
  next(g);next(g);next(g);next(g)
  const a=g.boards[0],index=a.index
  a.shape=1
  input(g,a,'rotate')
  assert.deepEqual(piece(a.shape,a.turn),[0,64])
  input(g,a,'place',{at:a.keeps[0]})
  assert.equal(a.index,index)
  input(g,a,'place',{at:0})
  assert.ok(a.walls.includes(64))
  const count=a.walls.length
  input(g,a,'place',{at:5,index})
  input(g,a,'place',{at:5},g.until)
  assert.equal(a.walls.length,count)
})
test('uncapped destruction and seven tallies exactly once',()=>{
  const g=game(3)
  next(g);next(g);next(g);next(g)
  for(const b of g.boards)b.hits=5
  next(g)
  for(const b of g.boards)assert.equal(b.score,746)
  next(g)
  assert.equal(g.round,2)
  assert.ok(g.boards.every(b=>b.safe.length===1))
  tick(g,500000)
  tick(g,600000)
  assert.equal(g.phase,'results')
  assert.deepEqual(g.winners,[0,1,2])
  assert.equal(g.boards[0].ledger.length,7)
  assert.equal(g.boards[0].score,10+7*736)
  g.boards[1].damage++
  assert.equal(compare(g.boards[1],g.boards[0]),0)
})
test('free aim across both rivals and river with no per-rival quota',()=>{
  const g=game(3,3,true)
  next(g);next(g)
  const [a,b,c]=g.boards
  for(let i=0;i<3;i++){
    for(const at of b.walls.slice(0,2))input(g,a,'fire',{at},g.fireAt+i*3000)
    tick(g,g.fireAt+600+i*3000)
  }
  assert.equal(a.hits,6)
  const river=Array.from({length:54},(_,x)=>key(x,12)).find(k=>owner(a,k)<0)
  input(g,a,'aim',{at:river},g.fireAt+9000)
  assert.equal(a.at,river)
  input(g,a,'fire',{at:c.walls[0]},g.fireAt+9000)
  input(g,a,'fire',{at:a.walls[0]},g.fireAt+9000)
  tick(g,g.fireAt+9600)
  assert.equal(a.hits,7)
  assert.equal(a.walls.length,28)
  assert.equal(c.walls.length,27)
})
test('all selectable forts fit, rivers and foreign territory block placements',()=>{
  for(const [count,delta] of [[2,true],[3,true],[3,false]]){
    for(let home=0;home<4;home++){
      const g=game(count,3,delta)
      for(const b of g.boards)input(g,b,'home',{home})
      next(g)
      for(const b of g.boards){
        assert.equal(b.home,home)
        assert.equal(b.safe.length,1)
        assert.ok(b.walls.every(k=>inside(b,k)))
        assert.equal(fits(b,g.boards[(b.zone+1)%count].keeps[0],[0]),false)
        const shore=cells(b).find(k=>[1,-1,64,-64].some(d=>owner(b,k+d)===-1&&xy(k)[1]>0&&xy(k)[1]<29&&xy(k)[0]>0&&xy(k)[0]<53))
        const d=[1,-1,64,-64].find(d=>owner(b,shore+d)===-1)
        assert.equal(fits(b,shore,[0,d]),false)
      }
    }
  }
})
test('bots can play every phase of a three-round match',()=>{
  const g=start([0,1,2].map(id=>({id,name:'CPU'+id,bot:true})),3,true,0)
  for(let now=0;now<280000;now+=1050){
    tick(g,now)
    for(const b of g.boards)playBot(g,b,now)
  }
  assert.equal(g.phase,'results')
  for(const b of g.boards){
    assert.ok(b.damage>0)
    assert.equal(b.ledger.length,3)
    assert.equal(b.score,b.ledger.reduce((sum,t)=>sum+t.points,0))
  }
})

test('a last-moment patch restores enclosure and survival points',()=>{
  const g=game()
  next(g);next(g);next(g);next(g)
  const a=g.boards[0]
  const hole=a.walls.shift()
  capture(a)
  assert.equal(a.safe.length,0)
  a.shape=0
  input(g,a,'place',{at:hole})
  assert.deepEqual(a.safe,[a.keeps[a.home]])
  next(g)
  assert.equal(a.ledger[0].points,736)
})
test('a double enclosure awards three more guns and awards the expansion bonus',()=>{
  const g=game()
  next(g);next(g);next(g);next(g)
  const a=g.boards[0]
  for(let x=12;x<=17;x++)for(let y=5;y<=10;y++){
    if(x===12||x===17||y===5||y===10)a.walls.push(key(x,y))
  }
  next(g)
  assert.equal(a.score,952)
  next(g);next(g)
  assert.equal(a.guns.filter(gun=>gun.active).length,6)
  assert.equal(a.guns.length,6)
})

test('shell radius allows grazing hits but not wider misses and persists debris',()=>{
  const g=game()
  next(g);next(g)
  const [a,b]=g.boards
  const at=b.walls[0],[x,y]=xy(at)
  const aim={x:x+.19,y:y-.40}
  input(g,a,'fire',{x:x+.19,y:y-.45,at},g.fireAt+1)
  input(g,a,'fire',aim,g.fireAt+2)
  input(g,a,'aim',{x:9.123,y:3.9},g.fireAt+3)
  assert.deepEqual(a.aim,{x:9.123,y:3.9})
  assert.equal(g.shots[1].x,aim.x)
  assert.equal(g.shots[1].y,aim.y)
  tick(g,g.fireAt+601)
  assert.equal(a.hits,0)
  tick(g,g.fireAt+602)
  assert.equal(a.hits,1)
  assert.equal(b.safe.length,0)
  assert.equal(b.flags.length,1)
  assert.equal(g.rubble[0].at,at)
  next(g)
  tick(g,g.until-1)
  assert.equal(g.impacts.length,0)
  assert.equal(g.rubble.length,1)
  const startRepair=g.until
  next(g)
  assert.equal(g.phase,'repair')
  assert.equal(g.until-startRepair,25000)
  assert.deepEqual(g.rubble,[])
  assert.equal(b.aim,undefined)
  assert.equal(b.walls.includes(at),false)
})
test('invalid combat coordinates cannot fire or move the crosshair',()=>{
  const g=game()
  next(g);next(g)
  const a=g.boards[0],before=a.aim
  for(const x of [-.01,54,Infinity,NaN,'1',null]){
    input(g,a,'fire',{x,y:1},g.fireAt+1)
  }
  assert.equal(a.aim,before)
  assert.equal(g.shots.length,0)
})

test('a grazing shot selects one nearest wall and duplicate hits cannot chain',()=>{
  const g=game()
  next(g);next(g)
  const [a,b]=g.boards
  const [x,y]=xy(b.walls[0])
  for(let n=0;n<2;n++)input(g,a,'fire',{x:x+.98,y:y-.15},g.fireAt+1)
  tick(g,g.fireAt+602)
  assert.equal(a.hits,1)
  assert.ok(b.walls.includes(key(x+1,y)))
  assert.equal(b.walls.length,27)
})
test('sweep removes lone blocks and exterior castle tips and detached pairs',()=>{
  const g=game()
  next(g);next(g);next(g);next(g)
  const a=g.boards[0]
  const extra=[key(0,0),key(2,0),key(3,0),key(0,4)]
  a.walls.push(...extra)
  next(g)
  assert.deepEqual(a.swept,extra)
  assert.ok(extra.every(k=>!a.walls.includes(k)))
  assert.equal(a.score,736)
  next(g)
  assert.equal(a.swept,undefined)
  assert.equal(a.walls.length,28)
})
test('diagonal contact alone does not join wall blocks',()=>{
  const walls=[key(0,0),key(1,1),key(2,2),key(2,3)]
  assert.deepEqual(trimWalls(walls),{walls:[],swept:walls})
})
test('a nearly enclosed expansion survives the next battle and can be finished later',()=>{
  const g=game()
  next(g);next(g);next(g);next(g)
  const a=g.boards[0]
  const [x,y]=xy(a.keeps[1])
  const gap=key(x,y-1)
  const expansion=[]
  for(let i=-1;i<=2;i++)for(let j=-1;j<=2;j++){
    const k=key(x+i,y+j)
    if(k!==gap&&(i===-1||i===2||j===-1||j===2))expansion.push(k)
  }
  a.walls.push(...expansion)
  next(g)
  assert.deepEqual(a.swept,[gap-1,gap+1])
  assert.deepEqual(a.safe,[a.keeps[0]])
  assert.equal(a.score,736)
  next(g);next(g);next(g);next(g)
  assert.equal(g.phase,'repair')
  assert.ok(expansion.every(k=>Math.abs(k-gap)===1||a.walls.includes(k)))
  a.shape=2;a.turn=0
  input(g,a,'place',{at:gap-1})
  next(g)
  assert.equal(a.safe.length,2)
  assert.equal(a.ledger[1].points,940)
})

test('four seconds for exactly the held piece, including invalid attempts and rotation',()=>{
  const g=game()
  next(g);next(g);next(g);next(g)
  const [a,b]=g.boards
  const end=g.until,index=a.index
  a.shape=1
  tick(g,end)
  assert.equal(g.phase,'last')
  assert.equal(g.until,end+4000)
  assert.equal(a.index,index)
  input(g,a,'place',{at:a.keeps[0]},end+10)
  input(g,a,'rotate',{},end+20)
  input(g,a,'place',{at:0},end+3999)
  assert.equal(a.shape,null)
  assert.ok(a.walls.includes(64))
  input(g,a,'place',{at:10},end+3999)
  assert.equal(a.walls.length,30)
  assert.equal(a.index,index)
  assert.notEqual(b.shape,null)
  input(g,b,'place',{at:key(50,1)},end+4000)
  assert.equal(b.walls.length,28)
  tick(g,end+4000)
  assert.equal(g.phase,'tally')
})
test('the three-hit option leaves permanent wreckage that blocks walls',()=>{
  const g=start([{id:0},{id:1}],7,true,0,[],3)
  next(g);next(g)
  const [a,b]=g.boards
  const gun=b.guns[0]
  for(const t of [g.fireAt+1,g.fireAt+2,g.fireAt+3001]){
    input(g,a,'fire',{at:gun.at},t)
    if(t===g.fireAt+2)tick(g,g.fireAt+602)
  }
  assert.equal(gun.hp,1)
  tick(g,g.fireAt+3601)
  assert.equal(gun.hp,0)
  assert.equal(gun.active,false)
  next(g);next(g);next(g);next(g)
  assert.ok(b.guns.includes(gun))
  assert.equal(fits(b,gun.at,[0]),false)
  input(g,b,'scrap',{at:gun.at})
  assert.ok(b.guns.includes(gun))
  assert.equal(a.hits,0)
})
test('idle players never fire, even after aiming or reloading',()=>{
  const g=game()
  next(g);next(g)
  const [a,b]=g.boards
  input(g,a,'aim',{at:b.walls[0]},g.fireAt)
  for(let t=g.fireAt;t<g.fireAt+5000;t+=50){
    tick(g,t)
    assert.equal(g.shots.length,0)
  }
  input(g,a,'fire',{at:b.walls[0]},g.fireAt+5000)
  assert.equal(g.shots.length,1)
  for(let t=g.fireAt+5600;t<g.until;t+=50){
    tick(g,t)
    assert.equal(g.shots.length,0)
  }
  assert.equal(a.hits,1)
  assert.equal(b.hits,0)
})
test('home and secondary awards accumulate, five invalid taps finish placement',()=>{
  const g=game()
  next(g);next(g);next(g);next(g)
  const [a,b]=g.boards
  // The 2 by 2 keep needs an outer ring of side four.
  a.walls=[]
  for(let y=6;y<=9;y++)for(let x=13;x<=16;x++)
    if(y===6||y===9||x===13||x===16)a.walls.push(key(x,y))
  next(g);next(g)
  assert.equal(a.slots,1)
  assert.equal(b.slots,2)
  assert.equal(b.guns.length,3)
  for(let i=0;i<5;i++)input(g,b,'place',{at:b.keeps[0]})
  assert.equal(b.slots,0)
})
test('two accepted continues upgrade guns, third loss ends the duel even with a higher score',()=>{
  const g=game()
  const [a,b]=g.boards
  a.score=10000
  next(g)
  for(let n=0;n<3;n++){
    next(g)
    input(g,a,'fire',{at:0},g.until-9999)
    assert.equal(g.shots[0].travel,600-100*n)
    next(g);next(g)
    a.walls=[]
    next(g)
    assert.equal(a.offer,n<2)
    input(g,a,'continue')
    input(g,a,'continue')
    assert.equal(a.continues,Math.max(0,1-n))
    next(g)
  }
  assert.equal(g.phase,'results')
  assert.deepEqual(g.winners,[b.id])
  assert.equal(g.round,3)
})
test('a total collapse sweeps, then retries the same round even with no lives',()=>{
  for(const rounds of [1,3]){
    const g=game(2,rounds)
    next(g);next(g);next(g);next(g)
    const [a,b]=g.boards
    const ring=a.walls.slice()
    for(const p of g.boards){p.walls=[key(2,2)];p.continues=0;p.hits=3}
    for(let i=1;i<=3;i++){
      next(g)
      assert.equal(g.phase,'retry')
      assert.equal(g.round,1)
      assert.equal(g.rescues,i)
      if(i===1)assert.deepEqual(a.swept,[key(2,2)])
      assert.equal(a.walls.length,0)
      assert.equal(a.ledger.length,0)
      assert.ok(g.boards.every(p=>!p.out&&!p.offer&&p.continues===0))
      const start=g.until
      next(g)
      assert.equal(g.phase,'repair')
      assert.equal(g.until-start,25000)
      assert.equal(a.swept,undefined)
    }
    a.walls=ring
    next(g)
    assert.equal(g.phase,'tally')
    assert.equal(a.score,742)
    assert.equal(b.score,6)
    next(g)
    assert.deepEqual(g.winners,[a.id])
  }
})
test('final battle decides between surviving forts by cumulative score',()=>{
  const g=game(2,3)
  const [a,b]=g.boards
  next(g)
  for(let round=1;round<=3;round++){
    next(g);next(g);next(g)
    if(round===1)a.hits=5
    if(round===3)b.hits=2
    next(g);next(g)
  }
  assert.equal(g.phase,'results')
  assert.ok(a.safe.length&&b.safe.length)
  assert.deepEqual(g.winners,[a.id])
})
test('a survivor wins the final, handicap follows their id when seats rotate',()=>{
  const g=game(3,1)
  next(g);next(g);next(g);next(g)
  const [a,b,c]=g.boards
  a.score=10000;a.walls=[]
  b.score=20
  next(g);next(g)
  assert.deepEqual(g.winners,[b.id])
  const rematch=start([c,a,b],3,true,0,g.winners)
  assert.deepEqual(rematch.boards.map(p=>p.keeps.length),[4,4,3])
  next(rematch)
  assert.deepEqual(rematch.boards.map(p=>p.slots),[3,3,2])
})
test('three starting guns with seven-hit default or optional invulnerability',()=>{
  for(const hp of [undefined,0]){
    const g=start([{id:0},{id:1}],7,true,0,[],hp)
    next(g);next(g)
    const [a,b]=g.boards
    assert.equal(a.guns.length,3)
    assert.equal(g.gunHP,hp??7)
    const gun=b.guns[0]
    for(let i=0;i<7;i++){
      const now=g.fireAt+Math.floor(i/3)*3000
      input(g,a,'fire',{at:gun.at},now)
      tick(g,now+600)
      assert.equal(gun.active,hp===0||i<6)
    }
    assert.equal(gun.hp,hp===0?null:0)
  }
})

test('castle selection builds clockwise per player and reserves the full cannon timer',()=>{
  const g=start([{id:0},{id:1},{id:2,bot:true}],7,true,0)
  const [a,b,bot]=g.boards
  assert.ok(bot.locked)
  input(g,a,'cycle',{dir:1},120)
  input(g,a,'cycle',{dir:1},121)
  input(g,a,'confirm',{},122)
  input(g,a,'cycle',{dir:-1},125)
  tick(g,130)
  assert.equal(g.phase,'choose')
  assert.equal(a.home,2)
  const corner=a.keeps[2]-key(3,3)
  assert.deepEqual(a.walls,[corner,corner+1,corner+2])
  assert.deepEqual(a.safe,[])
  assert.deepEqual(b.walls,[])
  tick(g,722)
  assert.equal(a.walls.length,8)
  assert.equal(a.walls.at(-1),corner+7)
  tick(g,1022)
  assert.equal(a.walls.at(-1),corner+7+128)
  tick(g,2822)
  assert.deepEqual(a.safe,[a.keeps[2]])
  assert.equal(new Set(a.walls).size,28)
  assert.equal(g.phase,'choose')
  input(g,b,'confirm',{},3000)
  tick(g,5699)
  assert.equal(b.walls.length,25)
  assert.deepEqual(b.land,[])
  tick(g,5700)
  assert.equal(b.land.length,36)
  tick(g,6000)
  assert.equal(g.phase,'arm')
  assert.equal(g.until,14000)
  assert.deepEqual(g.boards.map(p=>p.slots),[3,3,3])
})

test('sweep clips both ends of detached lines once, ignoring diagonal contact',()=>{
  const walls=[key(1,1),key(2,1),key(3,1),key(4,1),key(5,2),key(6,2),key(7,2)]
  assert.deepEqual(trimWalls(walls).walls,[key(2,1),key(3,1),key(6,2)])
})
test('sweep clips inward and outward tips and keeps the rest of a long expansion',()=>{
  const g=game()
  next(g)
  const ring=g.boards[0].walls
  const walls=[...ring,key(6,3),key(6,2)]
  const swept=[key(4,5),key(4,3),key(6,1)]
  assert.deepEqual(trimWalls([...walls,...swept]),{walls,swept})
})
test('four seconds of continuous aim before fifteen seconds of live fire',()=>{
  const g=game()
  next(g)
  const start=g.until
  next(g)
  const a=g.boards[0],aim={x:45.25,y:7.75}
  assert.equal(g.fireAt-start,4000)
  assert.equal(g.until-g.fireAt,15000)
  input(g,a,'aim',aim,start+100)
  assert.deepEqual(a.aim,aim)
  input(g,a,'fire',aim,g.fireAt-1)
  tick(g,g.fireAt-1)
  assert.equal(g.shots.length,0)
  tick(g,g.fireAt)
  assert.deepEqual(a.aim,aim)
  input(g,a,'fire',aim,g.fireAt)
  assert.equal(g.shots.length,1)
})

test('timeout builds the highlighted fort without cutting into placement',()=>{
  const g=game()
  input(g,g.boards[0],'confirm',{},9999)
  tick(g,10000)
  assert.equal(g.phase,'choose')
  assert.deepEqual(g.boards.map(b=>b.walls.length),[3,3])
  assert.equal(g.until,13000)
  tick(g,13000)
  assert.equal(g.phase,'arm')
  assert.equal(g.until,21000)
})

test('count-up reconstructs each award on reconnect and leaves banked points alone',()=>{
  const g=game(),[b]=g.boards
  next(g);next(g);next(g);next(g)
  b.score=123
  b.hits=7
  next(g)
  assert.deepEqual(b.ledger[0],{keeps:1,hits:7,destruction:14,area:36,units:2,bonus:700,points:750})
  const copy=JSON.parse(JSON.stringify(g))
  const at=ms=>scoreFrame(copy,copy.boards[0],g.sweepStart+ms)
  assert.equal(at(500).total,123)
  assert.equal(at(1750).total,137)
  assert.equal(at(2850).total,173)
  assert.equal(at(3200).label,'Castle bonus')
  assert.ok(at(3200).total>173&&at(3200).total<873)
  assert.equal(at(4550).total,873)
  assert.equal(b.score,873)
  assert.equal(copy.boards[0].score,873)
})
test('only keep-bearing enclosures earn land and a non-home keep is one unit',()=>{
  const g=game(),[b]=g.boards
  next(g);next(g);next(g);next(g)
  b.walls=[]
  for(const x of [12,18])for(let i=0;i<6;i++)for(let j=0;j<6;j++){
    if(!i||!j||i===5||j===5)b.walls.push(key(x+i,5+j))
  }
  next(g)
  assert.deepEqual(b.safe,[b.keeps[1]])
  assert.equal(b.ledger[0].area,16)
  assert.equal(b.score,516)
})

test('castle horn follows a new enclosure once, including a last-piece deadline',()=>{
  const g=game(),b=g.boards[0]
  input(g,b,'confirm',{},100)
  const before=structuredClone(g)
  tick(g,2800)
  assert.ok(castleSecured(before,g))
  assert.ok(!castleSecured(undefined,g))
  assert.ok(!castleSecured(g,g))
  next(g);next(g);next(g);next(g)
  const hole=b.walls.shift()
  capture(b)
  b.shape=0
  tick(g,g.until)
  const open=structuredClone(g)
  input(g,b,'place',{at:hole})
  assert.ok(castleSecured(open,g))
  const closed=structuredClone(g)
  tick(g,g.until)
  assert.ok(castleSecured(open,g))
  assert.ok(!castleSecured(closed,g))
})

test('bots fix home first, finish a partial expansion and earn the extra gun',()=>{
  const g=game()
  next(g);next(g);next(g);next(g)
  const b=g.boards[0],home=b.keeps[0],extra=b.keeps[2]
  const hole=b.walls.shift()
  for(let i=-2;i<=3;i++)for(let j=-2;j<=3;j++){
    if((i===-2||j===-2||i===3||j===3)&&!(i===0&&j===-2))b.walls.push(extra+key(i,j))
  }
  capture(b)
  b.shape=0
  playBot(g,b,g.until-2000)
  assert.ok(b.walls.includes(hole))
  assert.deepEqual(b.safe,[home])
  b.shape=0
  playBot(g,b,g.until-1000)
  assert.deepEqual(b.safe,[home,extra])
  next(g)
  assert.equal(b.slots,3)
  assert.equal(b.score,952)
})
test('bots can surround a fresh second keep on each map using legal pieces',()=>{
  for(const [count,delta] of [[2,false],[3,false],[3,true]]){
    const g=game(count,3,delta)
    next(g);next(g);next(g);next(g)
    for(const b of g.boards){
      for(let i=0;i<20&&b.safe.length<2;i++){
        b.shape=[2,1,3,0][i%4]
        playBot(g,b,g.until-21000+i*1000)
      }
      assert.equal(b.safe.length,2)
      assert.ok(b.walls.every(k=>inside(b,k)))
    }
  }
})

test('bot rotates a horizontal piece into a vertical breach before expanding',()=>{
  const g=game()
  next(g);next(g);next(g);next(g)
  const b=g.boards[0]
  const left=b.keeps[b.home]-3
  b.walls=b.walls.filter(k=>k!==left&&k!==left+64)
  capture(b)
  b.shape=1
  b.turn=0
  playBot(g,b,g.until-1000)
  assert.equal(b.error,'')
  assert.deepEqual(b.safe,[b.keeps[b.home]])
})

test('results offer immediate solo rematches but require all human players to ready up',()=>{
  const human={id:0,online:true,ready:false}
  const bot={id:1,online:true,ready:true,bot:true}
  const room={players:[human,bot,{...bot,id:2}],leader:0,me:0}
  assert.equal(resultAction(room),'Rematch')
  assert.equal(resultAction({...room,me:null}),null)
  room.players[1]={...bot,bot:false}
  assert.equal(resultAction(room),'Ready')
  assert.equal(resultAction({...room,me:1}),'Unready')
  human.ready=true
  assert.equal(resultAction(room),'Rematch')
  room.players[1].online=false
  assert.equal(resultAction(room),'Unready')
})
