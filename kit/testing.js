// Helpers for network tests. Every test file runs in its own process, so each
// gets its own server and rooms on a free port.
import WebSocket from 'ws'

export async function arcade(t){
  const {http,wss}=await import('../server.js')
  await new Promise(resolve=>http.listen(0,'127.0.0.1',resolve))
  t.after(()=>{for(const ws of wss.clients)ws.terminate();wss.close();http.close()})
  async function connect(message){
    const ws=new WebSocket('ws://127.0.0.1:'+http.address().port)
    const waiting=new Set()
    const client={
      last:null,
      frames:[], // Raw text of every room update, for privacy checks.
      send:data=>ws.send(JSON.stringify(data)),
      close:()=>ws.close(),
      // Resolves with the first room update that passes, counting the last one.
      wait:(test,ms=5000)=>new Promise((resolve,reject)=>{
        if(client.last&&test(client.last))return resolve(client.last)
        const entry=r=>{if(test(r)){clearTimeout(timer);waiting.delete(entry);resolve(r)}}
        const timer=setTimeout(()=>{waiting.delete(entry);reject(Error('Timed out at '+JSON.stringify(client.last)?.slice(0,900)))},ms)
        waiting.add(entry)
      })
    }
    ws.on('message',raw=>{
      const data=JSON.parse(raw)
      if(data.token)client.token=data.token
      if(data.error)client.error=data.error
      if(!data.code)return
      client.last=data
      client.frames.push(String(raw))
      for(const entry of [...waiting])entry(data)
    })
    await new Promise((resolve,reject)=>{ws.once('open',resolve);ws.once('error',reject)})
    client.send(message)
    if(message.type==='create')await client.wait(()=>true)
    return client
  }
  // Opens a TV, seats the players, readies everybody and starts the game.
  async function play(kind,humans=1,bots=0,options={}){
    const tv=await connect({type:'create',kind})
    const code=tv.last.code,pads=[]
    for(let i=0;i<humans;i++){
      const pad=await connect({type:'join',code,play:true,name:'Human '+(i+1)})
      await pad.wait(r=>r.me!==null)
      pads.push(pad)
    }
    for(const [id,value] of Object.entries(options))pads[0].send({type:'option',id,value})
    for(let i=0;i<bots;i++)pads[0].send({type:'bot'})
    for(const pad of pads)pad.send({type:'ready'})
    await tv.wait(r=>r.players.length===humans+bots&&r.players.every(p=>p.ready))
    pads[0].send({type:'start'})
    await Promise.all([tv,...pads].map(c=>c.wait(r=>r.game)))
    return {tv,pads,code,rejoin:pad=>connect({type:'join',code,play:true,token:pad.token})}
  }
  return {connect,play}
}
// A repeatable random source for rules and bot tests.
export function seeded(seed=1){
  return ()=>{
    seed=seed+0x6d2b79f5|0
    let t=Math.imul(seed^seed>>>15,1|seed)
    t=t+Math.imul(t^t>>>7,61|t)^t
    return ((t^t>>>14)>>>0)/4294967296
  }
}
// Runs the rules on a fake clock until the game ends.
export function finish(rules,g,{auto=()=>true,now=0,step=50,limit=5e6,each}={}){
  const end=now+limit
  while(g.phase!=='results'){
    if(now>end)throw Error('Game did not finish. Phase '+g.phase)
    rules.tick(g,now+=step,auto)
    each?.(g,now)
  }
  return now
}
