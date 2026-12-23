import test from 'node:test'
import assert from 'node:assert/strict'
import {arcade} from '../../kit/testing.js'

test('every wire view protects the badge, ballots and wick through results',async t=>{
  const {play}=await arcade(t)
  const {tv,pads,rejoin}=await play('roles',5,0,{dew:true})
  const clients=[tv,...pads]
  const roles=pads.map(p=>p.last.game.role)
  const soot=roles.flatMap((role,i)=>role==='Soot'?[i]:[])
  const send=(id,type,data={})=>pads[id].send({type,step:tv.last.game.cue.id,...data})
  const phase=phase=>Promise.all([tv,...pads].map(c=>c.wait(r=>r.game?.phase===phase,10000)))
  const wrong=(tv.last.game.lead+1)%5
  send(wrong,'wing',{seat:wrong})
  const old=pads[roles.indexOf('Prism')],id=old.last.me
  const pair=old.last.game.pair
  old.close()
  await tv.wait(r=>!r.players[id].online)
  assert.deepEqual(tv.last.game.team,[])
  pads[id]=await rejoin(old)
  clients.push(pads[id])
  await pads[id].wait(r=>r.me===id)
  assert.deepEqual(pads[id].last.game.pair,pair)
  for(const [round,n] of [2,3,2].entries()){
    await phase('pick')
    const lead=tv.last.game.lead
    for(const seat of [...soot,roles.indexOf('Glow')].slice(0,n))send(lead,'wing',{seat})
    send(lead,'discuss')
    await phase('talk')
    send(lead,'poll')
    await phase('vote')
    for(let i=0;i<5;i++)send(i,'ballot',{value:i!==1})
    await phase('roll')
    await phase('fly')
    for(const i of tv.last.game.team)send(i,'wick',{value:i!==soot[round%2]})
    await phase('spin')
    await phase('light')
  }
  await phase('results')
  // Compare every private projection to the same broadcast on the TV.
  const publicFrames=new Set(tv.frames.map(raw=>{
    const {now,game}=JSON.parse(raw)
    return JSON.stringify([now,game])
  }))
  for(const c of clients){
    const seen=new Set()
    for(const raw of c.frames){
      const {game:g,me,now,players}=JSON.parse(raw)
      if(!g)continue
      seen.add(g.phase)
      for(const p of players)assert.deepEqual(Object.keys(p),['id','name','ready','bot','online'])
      if(me!==null&&g.phase!=='results'){
        assert.equal(g.role,roles[me])
        assert.equal(typeof g.done,'boolean')
        assert.deepEqual(g.allies,g.role==='Soot'?soot.filter(i=>i!==me):undefined)
        assert.deepEqual(g.pair,g.role==='Prism'?pair:undefined)
        if(g.role==='Dew'&&g.lamps.length>=2)assert.ok(roles[g.ally]&&g.ally!==me&&!soot.includes(g.ally))
        else assert.equal(g.ally,undefined)
        for(const k of ['role','done','allies','pair','ally'])delete g[k]
      }
      assert.ok(publicFrames.has(JSON.stringify([now,g])))
      assert.deepEqual(Object.keys(g).sort(),[
        'phase','status','cue','since','lead','round','sizes','need','team','rejects','log','lamps',
        'lit','dark','sootCount','seconds',...g.phase==='results'?['roles']:[]
      ].sort())
      if(g.phase==='results')assert.deepEqual(Object.values(g.roles),roles)
      const opened=['roll','fly','spin','light','results'].includes(g.phase)
      assert.equal(g.log.length,g.round+Number(opened))
      for(const poll of g.log){
        assert.deepEqual(Object.keys(poll),['round','team','lead','yes','passed'])
        assert.deepEqual(poll.yes,[0,2,3,4])
      }
      assert.equal(g.lamps.length,g.round+Number(['light','results'].includes(g.phase)))
      for(const l of g.lamps)assert.deepEqual(l,{lit:false,fumes:1})
    }
    if(c!==old)assert.equal(seen.size,8)
  }
  pads[0].send({type:'lobby'})
  await tv.wait(r=>!r.game)
})
