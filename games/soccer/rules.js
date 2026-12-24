const teams=['Sun Foxes','Surf Owls']
const names=['Pip','Zest','Fizz','Ember','Flint','Breeze','Skim','Ripple','Drift','Foam']
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const dist=(p,q)=>Math.hypot(q.x-p.x,q.y-p.y)
const dir=t=>t?-1:1
const goal=t=>t?0:1120
const human=p=>p.pad&&!p.pad.auto
const label=p=>p.pad?.name??names[p.i]

function start({players,options={},now,random}){
  const pads=players.map(({id,name,bot})=>({id,name,bot,auto:bot,stars:0,team:options.teams?id%2:0}))
  const field=Array.from({length:10},(_,i)=>({i,team:+(i>=5),role:i%5,stars:0,name:names[i]}))
  const length=(options.minutes||2)*1800
  const g={field,pads,length,left:length,half:1,level:options.level||0,random,
    time:now,n:0,score:[0,0],cue:{id:0,sound:'whistle'}}
  kickoff(g,0)
  return g
}
function kickoff(g,t){
  g.phase='kickoff'
  g.pause=90
  g.ball={x:560,y:270,vx:0,vy:0}
  g.owner=g.field[t*5]
  g.last=null
  g.note=''
  for(const p of g.field){
    const [x,y]=[[425,270],[350,96],[350,444],[205,270],[32,270]][p.role]
    Object.assign(p,{x:goal(1-p.team)+dir(p.team)*(p===g.owner?539:x),y,
      vx:0,vy:0,face:dir(p.team),slide:0,rest:0,down:0,pad:null})
  }
  for(const pad of g.pads){
    const p=g.field.find(p=>p.team===pad.team&&!p.pad)
    Object.assign(pad,{p,x:0,y:0,aimX:dir(p.team),aimY:0,press:null,expires:0,swap:-75})
    p.pad=pad
  }
  g.since=g.n
}
function cue(g,sound,note=''){
  g.cue={id:g.cue.id+1,sound}
  g.note=note
  g.fade=g.n+60
}
function credit(p,points){
  const player=p.pad??p
  player.stars+=points
}
function take(g,p){
  if(g.owner){
    g.owner.down=28
    credit(p,2)
    cue(g,'hit',label(p)+' steals!')
  }else if(p.role===4){
    credit(p,3)
    cue(g,'knock','Saved by '+label(p)+'!')
  }else if(g.last?.team===p.team&&g.last!==p)g.kicker.stars++
  g.owner=p
  g.since=g.n
  p.slide=0
  g.ball.vx=g.ball.vy=0
}
function kick(g,p,target,speed,shot){
  const b=g.ball,k=speed/Math.max(1,dist(b,target))
  b.vx=(target.x-b.x)*k
  b.vy=(target.y-b.y)*k
  g.last=p
  g.kicker=p.pad??p
  g.kicked=g.n
  g.shot=shot
  g.owner=null
  cue(g,'kick',label(p)+(shot?' shoots!':' passes'))
}
function shoot(g,p,power){
  const keeper=g.field[p.team?4:9]
  const side=Math.abs(p.pad?.y)>.35?Math.sign(p.pad.y):keeper.y>270?-1:1
  const spread=human(p)?16:65-g.level*3
  kick(g,p,{x:goal(p.team),y:270+side*(53+(g.random()-.5)*spread*2)},11+power*8,true)
}
// Use the same target for the TV arrow and the kick. Favor the nearest
// teammate within 12 degrees, with a width limit for long passes.
function aim(g,p){
  const {aimX:x,aimY:y}=p.pad
  let target=null,nearest=Infinity
  for(const q of g.field){
    if(q===p||q.team!==p.team||q.role===4||q.down)continue
    const dx=q.x-p.x,dy=q.y-p.y
    const forward=dx*x+dy*y,offset=Math.abs(dx*y-dy*x)
    if(forward>0&&forward<nearest&&offset<=Math.min(48,forward*Math.tan(Math.PI/15))){
      target=q
      nearest=forward
    }
  }
  return target
}
function directedKick(g,p,held){
  const q=aim(g,p)
  const {aimX:x,aimY:y}=p.pad
  const target=q??{x:g.ball.x+x*100,y:g.ball.y+y*100}
  kick(g,p,target,13+6*clamp(held/850,0,1),!q)
}
function receiver(g,p){
  let best,value=-Infinity
  for(const q of g.field){
    if(q===p||q.team!==p.team||q.role===4||q.down)continue
    const d=dist(p,q),forward=(q.x-p.x)*dir(p.team)
    const space=Math.min(...g.field.filter(a=>a.team!==p.team).map(a=>dist(a,q)))
    const v=forward*.7+Math.min(space,160)-Math.abs(d-240)*.45+(human(q)?65:0)
    if(v>value){best=q;value=v}
  }
  return best
}
function pass(g,p,q){
  const lead=Math.min(13,dist(p,q)/14)
  kick(g,p,{x:q.x+q.vx*lead,y:q.y+q.vy*lead},13,false)
}
function slide(g,p){
  const b=g.ball,k=7/Math.max(1,dist(p,b))
  p.vx=(b.x-p.x)*k
  p.vy=(b.y-p.y)*k
  p.slide=14
  p.rest=68
  cue(g,'slide')
}
function input(g,id,m,now){
  const a=g.pads.find(q=>q.id===id)
  if(g.blast||g.half===3&&g.left<-1800||!a||a.bot||!m||g.phase!=='play')return false
  const p=a.p
  if(m.type==='run'){
    if(![m.x,m.y].every(v=>Number.isFinite(v)&&Math.abs(v)<=1))return false
    a.x=m.x
    a.y=m.y
    const length=Math.hypot(a.x,a.y)
    if(length>0){
      a.aimX=a.x/length
      a.aimY=a.y/length
    }
    a.expires=g.n+30
  }else if(m.type==='boot'&&typeof m.down==='boolean'){
    if(m.down){
      if(a.press!==null||p.down||p.slide)return false
      a.press=now
      a.charging=g.owner===p
      if(g.owner!==p){
        if(g.owner?.team===p.team){
          if(!human(g.owner)&&g.n-g.since>10)pass(g,g.owner,p)
          else cue(g,'tap',a.name+' is open!')
        }else if(!p.rest)slide(g,p)
      }
    }else{
      if(a.press===null)return false
      const held=now-a.press
      a.press=null
      if(a.charging&&g.owner===p)directedKick(g,p,held)
    }
  }else return false
  return true
}
function switchPads(g,auto){
  for(const a of g.pads){
    const p=a.p
    a.auto=auto(a.id)
    if(a.press!==null&&g.time-a.press>=850&&a.charging){
      if(!a.auto&&g.owner===p)directedKick(g,p,850)
      a.press=null
    }
    if(a.press!==null&&g.time-a.press>3000)a.press=null
    if(a.auto||g.n>a.expires){
      a.x=a.y=0
      if(a.auto)a.press=null
    }
    const attack=g.owner??g.last
    const defending=attack&&attack.team!==p.team
    const cooldown=defending?42:75
    if(a.auto||p===g.owner||p.slide||a.press!==null||g.n-a.swap<cooldown)continue
    let best=p
    for(const q of g.field){
      if(q.team===p.team&&!q.pad&&q.role!==4&&!q.down&&dist(q,g.ball)<dist(best,g.ball))best=q
    }
    // Protect a held attacking run. On defense switch sooner, but only
    // pull a moving player away when another defender is clearly closer.
    const steering=a.x||a.y
    const margin=defending?(steering?155:100):(steering?Infinity:200)
    if(best!==p&&(best===g.owner||dist(p,g.ball)>dist(best,g.ball)+margin)){
      p.pad=null
      best.pad=a
      a.p=best
      a.swap=g.n
    }
  }
}
function run(p,x,y,speed){
  const k=speed/Math.max(1,Math.hypot(x,y))
  const response=human(p)?(x||y ? .78 : 1):.32
  p.vx+=(x*k-p.vx)*response
  p.vy+=(y*k-p.vy)*response
}
function think(g,p,chaser){
  const b=g.ball,t=p.team,d=dir(t),end=goal(t),age=g.n-g.since
  const speed=2.65+g.level*.28
  let x,y
  if(p===g.owner){
    const range=Math.abs(end-p.x)
    if(p.role===4){
      const q=receiver(g,p)
      if(age>31&&q)kick(g,p,{x:560,y:q.y<270?72:468},14,false)
      return run(p,0,0,0)
    }
    if(age>16&&range<210&&Math.abs(p.y-270)<170)shoot(g,p,.55+g.level*.18)
    else if(age>42&&age%23===0&&g.random()<.52){
      const q=receiver(g,p)
      if(q&&(q.x-p.x)*d>-60)pass(g,p,q)
    }
    x=end
    y=270+75*Math.sin(g.n/55+p.i)
  }else if(p.role===4){
    x=goal(1-t)+d*32
    y=clamp(270+(b.y-270)*.55,202,338)
    return run(p,(x-p.x)/6,(y-p.y)/6,1.7+g.level*.3)
  }else if(p===chaser&&g.owner?.team!==t){
    x=b.x+b.vx*5
    y=b.y+b.vy*5
    if(g.owner&&!p.rest&&age>20&&dist(p,b)<65&&g.random()<.11+g.level*.035)return slide(g,p)
  }else{
    const attack=g.owner?.team===t
    const offset=(attack?[180,108,125,-300]:[95,-132,-132,-310])[p.role]
    x=clamp(b.x+d*offset,95,1025)
    y=[270,105,435,270][p.role]+(b.y-270)*.32
  }
  run(p,(x-p.x)/12,(y-p.y)/12,speed*(p===g.owner ? .91:1))
}
function move(g,auto){
  switchPads(g,auto)
  const near=[null,null]
  for(const p of g.field){
    if(p.role===4||p.down||human(p))continue
    const q=near[p.team]
    if(!q||dist(p,g.ball)<dist(q,g.ball))near[p.team]=p
  }
  for(const p of g.field){
    if(p.rest)p.rest--
    if(p.down){p.down--;p.vx=p.vy=0}
    else if(p.slide)p.slide--
    else if(!human(p))think(g,p,near[p.team])
    else run(p,p.pad.x,p.pad.y,p===g.owner?3.9:4.3)
    if(Math.abs(p.vx)>.3)p.face=Math.sign(p.vx)
    p.x+=p.vx
    p.y+=p.vy
  }
  for(const p of g.field){
    for(const q of g.field){
      if(p.i>=q.i||p.slide||q.slide)continue
      const r=dist(p,q)
      if(r>=34)continue
      const k=(34-r)*.45/Math.max(1,r),x=(q.x-p.x)*k,y=(q.y-p.y)*k
      p.x-=x
      q.x+=x
      p.y-=y
      q.y+=y
    }
  }
  for(const p of g.field){
    p.x=clamp(p.x,18,1102)
    p.y=clamp(p.y,10,530)
  }
}
function ball(g){
  const b=g.ball,p=g.owner
  if(p){
    b.x=p.x+(human(p)?p.pad.aimX:dir(p.team))*16
    b.y=clamp(p.y+3+(human(p)?p.pad.aimY*16:0),1,539)
    const age=g.n-g.since
    if(g.half===3&&g.left<-1800){
      g.blast=true
      return kick(g,p,{x:goal(p.team),y:270},21,true)
    }
    if(age>300)return human(p)?directedKick(g,p,850):shoot(g,p,1)
    if(human(p)&&Math.abs(goal(p.team)-b.x)<4&&Math.abs(b.y-270)<86){
      return kick(g,p,{x:goal(p.team),y:b.y},10,true)
    }
    if(p.role!==4&&age>(human(p)?65:28))for(const q of g.field){
      // Two idle controllers nose to nose must not trade possession forever.
      if(human(q)&&!q.slide&&!q.pad.x&&!q.pad.y)continue
      if(q.team!==p.team&&!q.down&&dist(q,b)<(q.slide?39:q.role===4?30:19))return take(g,q)
    }
    return
  }
  b.x+=b.vx
  b.y+=b.vy
  b.vx*=.988
  b.vy*=.988
  if(b.y<0||b.y>540){b.y=clamp(b.y,0,540);b.vy*=-.82}
  if(b.x<=0||b.x>=1120){
    if(Math.abs(b.y-270)<90){
      const t=+(b.x<=0)
      g.score[t]++
      g.scorer=g.last.team===t?g.kicker.name:teams[t]
      if(g.last.team===t)g.kicker.stars+=5
      g.scored=t
      g.phase='goal'
      g.pause=145
      cue(g,'cheer')
      return
    }
    b.x=clamp(b.x,1,1119)
    b.vx*=-.82
  }
  if(g.blast)return
  if(g.half===3&&g.left<-1800){
    const nearest=g.field.reduce((a,q)=>dist(a,b)<dist(q,b)?a:q)
    return take(g,nearest)
  }
  for(const q of g.field){
    if(g.last.role===4&&g.n-g.kicked<20)continue
    if(q.down||q===g.last&&g.n-g.kicked<18)continue
    const radius=q.role===4?(g.shot?24:26):g.shot&&g.n-g.kicked<30?20:human(q)?34:26
    if(dist(q,b)<radius)return take(g,q)
  }
}
function endHalf(g){
  if(g.half===1){
    g.phase='break'
    g.pause=200
    cue(g,'whistle')
  }else if(g.score[0]===g.score[1]){
    g.half=3
    kickoff(g,g.random()<.5?0:1)
  }else{
    g.phase='results'
    g.winner=+(g.score[1]>g.score[0])
    const best=g.pads.concat(g.field).filter(p=>p.team===g.winner).sort((a,b)=>b.stars-a.stars)[0]
    g.best=best.name
    cue(g,'win')
  }
}
function step(g,auto){
  g.n++
  if(g.phase!=='play'){
    if(--g.pause)return
    if(g.phase==='kickoff'){
      g.phase='play'
      g.since=g.n
      cue(g,'whistle')
    }else if(g.phase==='break'){
      g.half=2
      g.left=g.length
      kickoff(g,1)
    }else if(g.left<=0)endHalf(g)
    else kickoff(g,1-g.scored)
    return
  }
  move(g,auto)
  ball(g)
  if(--g.left===0&&g.phase==='play')endHalf(g)
}
function tick(g,now,auto){
  if(g.phase==='results')return false
  const before=g.n
  while(g.time+1000/60<=now+.00001&&g.phase!=='results'){
    g.time+=1000/60
    step(g,auto)
  }
  return before!==g.n
}
function view(g){
  const {phase,half,score,best,scorer,scored,cue}=g
  const status=phase==='results'?teams[g.winner]+' win '+score[g.winner]+' – '+score[1-g.winner]+'!':
    phase==='goal'?scorer+' scores!':phase==='break'?'Half-time':half===3?'Golden goal':
    phase==='kickoff'?'Kickoff':g.fade>g.n&&g.note|| (g.owner?label(g.owner)+' on the ball':'Loose ball')
  let arrow=null
  if(g.owner&&human(g.owner)){
    const p=g.owner,q=aim(g,p)
    const dx=q?q.x-g.ball.x:p.pad.aimX,dy=q?q.y-g.ball.y:p.pad.aimY
    const length=Math.hypot(dx,dy)||1
    arrow=[dx/length,dy/length,q?.i??-1]
  }
  return {phase,status,arrow,half,score:[...score],cue:{...cue},scorer,scored,best,winner:g.winner,
    seconds:Math.ceil(Math.abs(g.left)/60),owner:g.owner?.i??-1,
    ball:[Math.round(g.ball.x),Math.round(g.ball.y),Math.round(g.ball.vx),Math.round(g.ball.vy)],
    field:g.field.map(p=>[Math.round(p.x),Math.round(p.y),p.face,p.pad?.bot?null:p.pad?.id??null,
      p.down?-2:p.slide?-1:Math.hypot(p.vx,p.vy)>.5?1:0])}
}
export const rules={start,input,tick,view}
