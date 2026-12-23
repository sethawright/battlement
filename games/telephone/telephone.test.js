import test from 'node:test'
import assert from 'node:assert/strict'
import {arcade,seeded,finish} from '../../kit/testing.js'
import {rules} from './rules.js'
import {prompts} from './prompts.js'
import {point,maxPoints,maxStrokes} from './ink.js'

function game(n=3,seed=1,seconds=90){
  const players=Array.from({length:n},(_,i)=>({id:2*i+1,name:'Player '+i}))
  return rules.start({players,random:seeded(seed),now:0,options:{seconds}})
}
const send=(g,id,type,data={})=>rules.input(g,id,{type,turn:g.cue.id,...data},g.since+1)
const stroke={color:2,size:1,path:point(257,78)+point(511,0)}
function pass(g){
  for(const {id} of g.seats){
    if(g.phase==='draw')assert.ok(send(g,id,'stroke',{...stroke,color:id%8}))
    else assert.ok(send(g,id,'write',{text:'Message '+id+' on '+g.step}))
    assert.ok(send(g,id,'done'))
  }
}

test('the bank gives distinct private choices',()=>{
  assert.ok(new Set(prompts).size>=250)
  assert.ok(prompts.every(p=>p.length<=64))
  const g=game(8)
  assert.equal(new Set(g.seats.flatMap(p=>p.choices)).size,24)
  for(const id of [null,0,2])assert.equal(rules.view(g,id).choices,undefined)
})
test('each player gets only the previous step, once per chain',()=>{
  for(let n=3;n<=8;n++){
    const g=game(n)
    while(g.phase!=='reveal'){
      const step=g.step
      assert.equal(rules.view(g,null).lines,undefined)
      g.seats.forEach(({id},i)=>{
        const v=rules.view(g,id)
        const prev=g.seats[(i+n-1)%n]
        if(!step)return
        assert.equal(v.choices,undefined)
        if(step%2)assert.equal(v.clue,'Message '+prev.id+' on '+(step-1))
        else{
          assert.equal(v.lines[0].color,prev.id%8)
          assert.equal(v.clue,undefined)
        }
      })
      pass(g)
    }
    for(const book of g.chains){
      assert.equal(new Set(book.map(e=>e.id)).size,book.length)
      assert.equal(book.length,n-(n%2===0?1:0))
      assert.ok(book.at(-1).text)
    }
  }
})
test('timeouts and away seats never block play, including a fully unattended room',()=>{
  for(const n of [3,4,5,6,7,8]){
    const g=game(n,n,150)
    assert.ok(send(g,1,'write',{text:'Secret draft'}))
    rules.tick(g,40000,()=>false)
    assert.equal(g.until,190000)
    assert.equal(rules.view(g,3).clue,'Secret draft')
    assert.ok(send(g,3,'stroke',stroke))
    rules.tick(g,40001,id=>id===3)
    assert.equal(g.seats[1].done,true)
    finish(rules,g,{now:40001,auto:()=>n%2===1})
    assert.deepEqual(g.chains[0][1].lines,[stroke])
    assert.ok(g.chains[1][1].standin)
    assert.equal(g.awards.length,1)
    const idle=game(n,n+1)
    finish(rules,idle)
    assert.deepEqual(idle.awards,[])
    assert.equal(rules.tick(idle,1e6,()=>true),false)
  }
})
test('rejects wrong turns, unsafe text and malformed or oversized strokes',()=>{
  const g=game()
  assert.equal(rules.input(g,1,null,0),false)
  assert.equal(send(g,2,'write',{text:'no'}),false)
  assert.equal(send(g,1,'write',{text:'ok',turn:0}),false)
  assert.equal(rules.input(g,1,{type:'write',turn:1,text:'late'},40000),false)
  for(const text of [null,[],undefined,'x'.repeat(65),'<script>','a\nb','\u202e'])assert.equal(send(g,1,'write',{text}),false)
  assert.equal(send(g,1,'stroke',stroke),false)
  assert.equal(send(g,1,'done'),false)
  pass(g)
  for(const invalid of [{path:''},{path:'AA'},{path:'<a>'},{path:[]},{path:'a'.repeat(30000)},
    {size:3},{size:NaN},{size:1.2},{color:Infinity},{color:-1},{color:9},{color:'2'}]){
    assert.equal(send(g,1,'stroke',{...stroke,...invalid}),false)
  }
  assert.equal(send(g,1,'write',{text:'bad'}),false)
  assert.equal(send(g,1,'undo'),false)
  assert.ok(send(g,1,'stroke',{...stroke,path:'ABC'.repeat(maxPoints)}))
  assert.equal(send(g,1,'stroke',stroke),false)
  assert.ok(send(g,1,'clear'))
  for(let i=0;i<maxStrokes;i++)assert.ok(send(g,1,'stroke',stroke))
  assert.equal(send(g,1,'stroke',stroke),false)
  assert.ok(send(g,1,'clear'))
  assert.ok(send(g,1,'undo'))
  assert.equal(rules.view(g,1).lines.length,maxStrokes)
  assert.ok(send(g,1,'done'))
  assert.equal(send(g,1,'undo'),false)
  assert.ok(send(g,1,'edit'))
  assert.ok(send(g,1,'undo'))
})
test('only the current owner directs, favorites exclude self and fans count once',()=>{
  const g=game()
  for(let i=0;i<3;i++)pass(g)
  assert.equal(send(g,1,'back'),false)
  assert.equal(send(g,3,'next'),false)
  assert.ok(send(g,1,'next'))
  assert.ok(send(g,1,'back'))
  assert.ok(send(g,1,'next'))
  assert.equal(send(g,3,'react',{kind:3}),false)
  assert.ok(send(g,5,'react',{kind:0}))
  assert.equal(send(g,5,'react',{kind:0}),false)
  assert.ok(rules.input(g,5,{type:'react',kind:2,turn:g.cue.id},g.since+600))
  assert.ok(!JSON.stringify(rules.view(g,null)).includes('Message 5'))
  while(g.phase==='reveal')assert.ok(send(g,g.seats[g.book].id,'next'))
  assert.equal(send(g,3,'browse',{cursor:-1}),false)
  assert.equal(send(g,3,'vote',{cursor:1}),false)
  for(const {id,ballot} of g.seats){
    assert.ok(ballot.every(e=>e.id!==id))
    const cursor=ballot.findIndex(e=>e.id===1)
    if(cursor>0)assert.ok(send(g,id,'browse',{cursor}))
    assert.ok(send(g,id,'vote',{cursor:Math.max(0,cursor)}))
    assert.equal(send(g,id,'vote',{cursor:0}),false)
  }
  assert.equal(g.awards[0].votes,2)
  assert.equal(g.awards[0].id,1)
  assert.equal(g.awards[1].id,3)
  assert.equal(g.awards[1].cheers,1)
})

test('raw socket privacy, draft recovery by token, director and lobby',async t=>{
  const {play}=await arcade(t)
  const {tv,pads:[a,b,c],rejoin}=await play('telephone',3,0,{seconds:60})
  const act=(p,type,data)=>p.send({type,turn:p.last.game.cue.id,...data})
  const choice=a.last.game.choices[0]
  act(a,'write',{text:'Hidden marshmallow'})
  await a.wait(r=>r.game.text==='Hidden marshmallow')
  for(const p of [b,c,tv]){
    assert.ok(!p.frames.join('').includes(choice))
    assert.ok(!p.frames.join('').includes('Hidden marshmallow'))
  }
  for(const p of [a,b,c]){
    if(p!==a)act(p,'write',{text:'Other'})
    act(p,'done')
  }
  await Promise.all([a,b,c].map(p=>p.wait(r=>r.game.phase==='draw')))
  assert.equal(b.last.game.clue,'Hidden marshmallow')
  assert.equal(b.last.game.until-b.last.game.since,60000)
  const secret={...stroke,path:'UniqueDoodle'}
  act(b,'stroke',secret)
  await b.wait(r=>r.game.lines?.length===1)
  b.close()
  const fresh=await rejoin(b)
  await fresh.wait(r=>r.game.lines?.length===1)
  assert.equal(fresh.last.me,b.last.me)
  assert.deepEqual(fresh.last.game.lines,[secret])
  for(const p of [a,c,tv])assert.ok(!p.frames.join('').includes(secret.path))
  for(const p of [a,fresh,c]){
    if(p!==fresh)act(p,'stroke',stroke)
    act(p,'done')
  }
  await Promise.all([a,fresh,c].map(p=>p.wait(r=>r.game.phase==='guess')))
  assert.deepEqual(c.last.game.lines,[secret])
  for(const p of [a,tv])assert.ok(!p.frames.join('').includes(secret.path))
  for(const p of [a,fresh,c]){
    act(p,'write',{text:'A guess'})
    act(p,'done')
  }
  const directors=[a,fresh,c]
  await Promise.all(directors.map(p=>p.wait(r=>r.game.phase==='reveal')))
  act(fresh,'next')
  act(fresh,'react',{kind:1})
  const r=await tv.wait(r=>r.game.bursts?.length)
  assert.equal(r.game.row,0)
  act(a,'next')
  for(let page=1;page<9;page++){
    const director=directors[Math.floor(page/3)]
    await director.wait(r=>r.game.book*3+r.game.row===page)
    act(director,'next')
  }
  for(const client of directors){
    await client.wait(r=>r.game.phase==='vote')
    act(client,'vote',{cursor:0})
  }
  await tv.wait(r=>r.game.phase==='results')
  for(const client of directors)client.send({type:'ready'})
  await tv.wait(r=>r.players.every(p=>p.ready))
  a.send({type:'start'})
  await tv.wait(r=>r.match===2&&r.game.phase==='prompt')
  a.send({type:'lobby'})
  await tv.wait(r=>!r.game)
})

test('maximum drawings fit the wire budget even on the two-award screen',()=>{
  const g=game(8)
  const size=id=>Buffer.byteLength(JSON.stringify(rules.view(g,id)))
  while(g.phase!=='reveal'){
    if(g.phase!=='draw'){
      pass(g)
      continue
    }
    for(const {id} of g.seats){
      for(let i=1;i<maxStrokes;i++)assert.ok(send(g,id,'stroke',{...stroke,path:'ABC'}))
      const path='XYZ'.repeat(maxPoints-maxStrokes+1)
      assert.ok(send(g,id,'stroke',{...stroke,path}))
      assert.ok(size(id)<32000)
      send(g,id,'done')
    }
  }
  finish(rules,g,{now:g.since,step:1000,each:()=>{
    assert.ok(size(null)<100000)
    assert.ok(size(1)<100000)
  }})
  assert.equal(g.awards.length,2)
})
