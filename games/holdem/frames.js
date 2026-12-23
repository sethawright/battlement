import {rules} from './rules.js'
import {seeded} from '../../kit/testing.js'

export function frames(){
  const players=Array.from({length:8},(_,id)=>({id,name:'WestwindRider'+id}))
  const g=rules.start({players,random:seeded(42),now:0})
  const out=[]
  let now=800
  const capture=()=>out.push({players,now,game:rules.view(g,null,now)})
  const act=(type='call',to)=>rules.input(g,g.turn,{type,to,serial:g.serial},now+=500)
  const advance=()=>rules.tick(g,now=g.until,()=>false)
  for(let i=0;i<7;i++)act()
  capture()
  act()
  capture()
  advance()
  now+=900
  capture()
  for(let i=0;i<3;i++){
    while(g.phase==='bet')act()
    advance()
  }
  capture()
  while(g.phase==='showdown')advance()
  capture()
  g.seats.forEach((p,i)=>p.stack=300+i*200)
  advance()
  act('raise',g.seats[g.turn].initial)
  while(g.phase==='bet'){
    const {max}=rules.view(g,g.turn,now).controls
    act(max?'raise':'call',max)
  }
  advance()
  advance()
  now+=920
  capture()
  while(g.phase==='runout')advance()
  capture()
  for(const p of g.seats){p.stack=p.i?0:8000;p.place=p.i+1}
  g.phase='results'
  capture()
  return out
}
