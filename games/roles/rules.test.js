import test from 'node:test'
import assert from 'node:assert/strict'
import {finish,seeded} from '../../kit/testing.js'
import {rules} from './rules.js'

function table(n=5,seed=1,options={}){
  const players=Array.from({length:n},(_,i)=>({id:i*2,name:'Moth '+i}))
  return rules.start({players,random:seeded(seed),now:0,options})
}
const lead=g=>g.ids[g.index]
const act=(g,id,type,value,seat)=>rules.input(g,id,{type,seat,value,step:g.cue.id},g.since)
const advance=(g,ms)=>rules.tick(g,g.since+ms,()=>false)
function propose(g,team){
  for(const seat of team)assert.ok(act(g,lead(g),'wing',null,seat))
  assert.ok(act(g,lead(g),'discuss'))
  assert.ok(act(g,lead(g),'poll'))
}
test('absent seats finish every table with safe choices, including untimed talk',()=>{
  for(let n=5;n<=10;n++)for(let seed=1;seed<=8;seed++){
    const g=table(n,seed,{talk:0,prism:seed%2===0,dew:true})
    assert.equal(g.soot.length,[2,2,3,3,3,4][n-5])
    assert.equal(g.pair.filter(id=>g.soot.includes(id)).length,1)
    assert.equal(Object.values(g.roles).includes('Prism'),seed%2===0)
    assert.equal(g.roles[g.ally]==='Dew'||g.soot.includes(g.ally),false)
    rules.tick(g,2499,()=>true)
    assert.equal(g.phase,'pick')
    finish(rules,g,{now:2499})
    assert.equal(rules.view(g,null,0).status,'Glow wins!')
    assert.deepEqual(g.log.map(p=>p.team.length),g.sizes.slice(0,3))
    assert.equal(rules.tick(g,1e6,()=>true),false)
  }
})
test('invalid or stale messages cannot pick, vote twice or darken as Glow',()=>{
  const g=table(),a=lead(g),b=g.ids.find(i=>i!==a)
  for(const m of [null,{},[],{type:'wing',seat:a,step:0}])assert.equal(rules.input(g,a,m,0),false)
  for(const bad of [null,undefined,NaN,Infinity,{},[],1,-1,1e100,'0','x'.repeat(10000)]){
    assert.equal(act(g,a,'wing',null,bad),false)
    assert.equal(act(g,bad,'wing',null,a),false)
  }
  assert.equal(act(g,b,'wing',null,b),false)
  assert.equal(act(g,a,'discuss'),false)
  const glow=g.ids.find(id=>!g.soot.includes(id))
  assert.ok(act(g,a,'wing',null,glow))
  assert.ok(act(g,a,'wing',null,g.soot[0]))
  assert.equal(act(g,a,'wing',null,g.soot[1]),false)
  assert.ok(act(g,a,'discuss'))
  assert.equal(act(g,b,'poll'),false)
  advance(g,60000)
  for(const bad of [undefined,0,1,NaN,1e99,'yes',[]])assert.equal(act(g,b,'ballot',bad),false)
  assert.ok(act(g,a,'ballot',true))
  assert.equal(act(g,a,'ballot',false),false)
  for(const id of g.ids)if(id!==a)act(g,id,'ballot',true)
  advance(g,3600)
  assert.equal(act(g,glow,'wick',false),false)
  assert.equal(act(g,g.soot[1],'wick',false),false)
  assert.ok(act(g,glow,'wick',true))
  assert.ok(act(g,g.soot[0],'wick',false))
  assert.equal(act(g,g.soot[0],'wick',true),false)
  advance(g,6499)
  assert.equal(g.phase,'fly')
  advance(g,6500)
  assert.equal(g.sealed.size,0)
  assert.equal(g.lamps.length,0)
  advance(g,2400)
  assert.deepEqual(g.lamps,[{lit:false,fumes:1}])
})
test('four ties lose one lantern, then the next leader starts fresh',()=>{
  const g=table(6)
  for(let i=0;i<4;i++){
    const prev=g.index
    propose(g,g.ids.slice(0,2))
    g.ids.forEach((id,j)=>act(g,id,'ballot',j<3))
    advance(g,3600)
    if(i===3)advance(g,3800)
    assert.equal(g.index,(prev+1)%6)
  }
  assert.equal(g.rejects,0)
  assert.deepEqual(g.lamps,[{lit:false,fumes:null}])
})
test('the fourth lantern takes two soot only at seven or more',()=>{
  for(const n of [6,7,10])for(const fumes of [1,2]){
    const g=table(n)
    for(let r=0;r<5&&g.phase!=='results';r++){
      const team=[...g.soot,...g.ids.filter(i=>!g.soot.includes(i))].slice(0,g.sizes[r])
      propose(g,team)
      for(const id of g.ids)act(g,id,'ballot',true)
      advance(g,3600)
      team.forEach((id,j)=>act(g,id,'wick',j>=(r===3?fumes:r%2)))
      advance(g,6500)
      advance(g,2400)
      advance(g,3800)
    }
    assert.equal(g.phase,'results')
    assert.equal(g.lamps[3].lit,n>=7&&fumes===1)
    assert.equal(g.lamps.length,g.lamps[3].lit?4:5)
  }
})
test('swapping two secret choices changes no bytes for any viewer',()=>{
  for(const type of ['ballot','wick']){
    const tables=[table(),table()]
    tables.forEach((g,i)=>{
      propose(g,g.soot)
      if(type==='wick'){
        for(const id of g.ids)act(g,id,'ballot',true)
        advance(g,3600)
      }
      g.soot.forEach((id,j)=>act(g,id,type,i===j))
    })
    for(const ms of type==='wick'?[0,6500,2400,3800]:[0]){
      for(const g of tables)advance(g,ms)
      for(const id of [null,...tables[0].ids]){
        const [a,b]=tables.map(g=>JSON.stringify(rules.view(g,id,g.since)))
        assert.equal(a,b)
      }
    }
  }
})
