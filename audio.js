import {castleSecured,scoreFrame} from './rules.js'
// The shared screen conducts the march. A handset can opt in independently.
const $=id=>document.getElementById(id)
let ctx,music,effects,noise,horn,role
const enabled=$('sound')
const mixes=['music','effects']
for(const id of mixes){
  const slider=$(id)
  slider.value=localStorage['battlement.'+id]??slider.value
  slider.oninput=()=>{
    localStorage['battlement.'+id]=slider.value
    if(ctx)levels()
  }
}
function levels(){
  const now=ctx.currentTime
  for(const [bus,id] of [[music,'music'],[effects,'effects']]){
    bus.gain.setTargetAtTime(enabled.checked?Number($(id).value)/100:0,now,.012)
  }
}
function setup(){
  if(ctx)return
  ctx=new AudioContext()
  const limiter=ctx.createDynamicsCompressor()
  limiter.threshold.value=-13
  limiter.ratio.value=6
  limiter.connect(ctx.destination)
  music=ctx.createGain()
  effects=ctx.createGain()
  for(const bus of [music,effects]){
    bus.gain.value=0
    bus.connect(limiter)
  }
  noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate)
  const samples=noise.getChannelData(0)
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
  horn=ctx.createPeriodicWave(new Float32Array(8),new Float32Array([0,1,.56,.46,.24,.16,.09,.05]))
}
function toggle(on){
  enabled.checked=on
  $('mute').textContent=on?'Sound on':'Sound off'
  $('mute').setAttribute('aria-pressed',String(on))
  if(on){
    setup()
    ctx.resume()
  }
  if(ctx)levels()
}
export function unlockAudio(play){
  role=play?'player':'screen'
  const saved=localStorage.getItem('battlement.'+role)
  toggle(saved===null?!play:saved==='true')
}
enabled.onchange=()=>{
  localStorage['battlement.'+role]=String(enabled.checked)
  toggle(enabled.checked)
  if(enabled.checked)bugle([62,69])
}
$('mute').onclick=()=>enabled.click()

// A short attack avoids clicks when notes are scheduled between updates.
function voice(src,bus,t,amp,length,attack=.003){
  const env=ctx.createGain()
  env.gain.setValueAtTime(0,t)
  env.gain.linearRampToValueAtTime(amp,t+attack)
  env.gain.exponentialRampToValueAtTime(.0001,t+length)
  env.connect(bus)
  src.start(t)
  src.stop(t+length+.01)
  return env
}
function note(bus,t,f,amp,length,type='sine',end=f){
  const src=ctx.createOscillator()
  if(type==='brass')src.setPeriodicWave(horn)
  else src.type=type
  src.frequency.setValueAtTime(f,t)
  if(f!==end)src.frequency.exponentialRampToValueAtTime(end,t+length*.6)
  src.connect(voice(src,bus,t,amp,length,type==='brass'?.025:.002))
}
function burst(bus,t,hz,amp,length,kind='bandpass'){
  const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
  src.buffer=noise
  filter.type=kind
  filter.frequency.value=hz
  filter.Q.value=.75
  src.connect(filter).connect(voice(src,bus,t,amp,length))
}
const pitch=n=>440*2**((n-69)/12)
// Long, short, short, then a sustained high D.
function castleHorn(t){
  const beat=.14
  for(const [n,offset,hold] of [[62,0,.21],[66,2,.045],[69,3,.045],[74,4,.55]]){
    const start=t+offset*beat
    const src=ctx.createOscillator()
    src.setPeriodicWave(horn)
    src.frequency.setValueAtTime(pitch(n),start)
    const env=voice(src,effects,start,.29,hold+(n===74?.34:.14),.025)
    env.gain.linearRampToValueAtTime(.19,start+hold)
    src.connect(env)
  }
}
function bugle(notes){
  notes.forEach((n,i)=>note(effects,ctx.currentTime+.14*i,pitch(n),.29,i===notes.length-1?.76:.29,'brass'))
}
function snare(t,v){
  burst(music,t,3450,.48*v,.19)
  burst(music,t+.009,6200,.22*v,.115)
  note(music,t,226,.18*v,.135,'sine',157)
  note(music,t,354,.073*v,.092,'sine',311)
}
// Sixteenths, with soft alternating strokes, flams and a roll into the downbeat.
const cadence=[1,0,.42,.3,.85,0,.46,0,.94,.27,.38,0,.85,.3,.54,.48]
const bass=[38,38,41,36,38,34,36,33]
const melody=[62,0,69,0,65,64,62,0,60,0,65,67,69,0,0,0,
              70,0,69,65,67,0,64,0,62,65,64,61,62,0,0,0]
function march(t,i,step,phase,urgent){
  const p=i%16,bar=Math.floor(i/16)%8
  const v=cadence[p]
  if(p===0||p===8){
    note(music,t,116,.48,.31,'sine',42)
    note(music,t,pitch(bass[bar]),.21,.55,'triangle')
  }
  if(p===4)snare(t-.018,.27)
  if(v)snare(t,v)
  if((bar%2===1&&p>=12)||urgent&&p>=8){
    if(!v)snare(t,.35)
    snare(t+step*.5,.23+p*.015)
  }
  const n=melody[(i>>1)%melody.length]
  if(i%2===0&&n&&phase!=='battle'&&!urgent){
    note(music,t,pitch(n),.14,step*4,'brass')
    note(music,t,pitch(n-12),.075,step*3,'triangle')
  }
}
let pattern='',next=0,beat=0
export function silence(){
  pattern=''
  if(ctx)for(const bus of [music,effects])bus.gain.setTargetAtTime(0,ctx.currentTime,.012)
}
function rhythm(phase,urgent){
  if(!['choose','arm','battle','repair','last'].includes(phase)){
    pattern=''
    return
  }
  const fast=phase==='repair'||phase==='last'
  const step=fast?.098:.13
  const now=ctx.currentTime
  if(pattern!==phase||next<now-.05){
    pattern=phase
    next=now+.03
    beat=0
  }
  while(next<now+.14){
    march(next,beat++,step,phase,urgent)
    next+=step
  }
}
function cannon(t){
  note(effects,t,155,.67,.42,'sine',39)
  burst(effects,t,430,.91,.61,'lowpass')
  burst(effects,t,2800,.54,.13)
}
function tick(t,high){
  burst(effects,t,3800,.45,.05)
  note(effects,t,high?1570:1160,.31,.095,'triangle',850)
  note(effects,t+.017,740,.14,.068)
}
// Sounds for the games in games/. Each update can name one or several.
const chirp=(t,from,to,amp=.25,length=.12)=>note(effects,t,from,amp,length,'triangle',to)
const cues={
  tap:t=>chirp(t,560,240,.2,.09),
  card:t=>{burst(effects,t,2600,.34,.07);chirp(t,420,210,.14,.08)},
  shuffle:t=>{for(let i=0;i<7;i++)burst(effects,t+i*.055,2200+i*160,.26,.06)},
  chip:t=>{for(let i=0;i<3;i++)note(effects,t+i*.05,1900+i*260,.14,.07)},
  turn:t=>{chirp(t,620,740,.17);chirp(t+.11,830,930,.17)},
  tick:t=>tick(t,true),
  good:t=>bugle([67,72,76]),
  bad:t=>chirp(t,240,70,.4,.5),
  hit:t=>chirp(t,430,240,.34),
  knock:t=>{burst(effects,t,1500,.5,.09);chirp(t,300,150,.4,.12)},
  kick:t=>{burst(effects,t,700,.5,.09,'lowpass');chirp(t,190,80,.5,.13)},
  launch:t=>cannon(t),
  boom:t=>{burst(effects,t,700,.95,.75,'lowpass');note(effects,t,92,.6,.6,'sine',32)},
  crash:t=>{burst(effects,t,3400,.55,.3);burst(effects,t+.05,900,.6,.45,'lowpass')},
  whistle:t=>{note(effects,t,2350,.2,.16,'sine',2420);note(effects,t+.19,2350,.22,.42,'sine',2440)},
  cheer:t=>{for(let i=0;i<6;i++)burst(effects,t+i*.09,1100+i*140,.3,.42);bugle([67,71,74,79])},
  splash:t=>{burst(effects,t,1700,.5,.4);chirp(t,520,130,.25,.3)},
  slide:t=>burst(effects,t,2100,.24,.35),
  reveal:t=>bugle([60,67,72]),
  win:t=>bugle([60,64,67,72,76]),
  lose:t=>bugle([64,60,55])
}
export function sound(r,prev,clock,preparing){
  // Reconnected tabs may need a fresh gesture before they can play.
  if(!role){
    role=r.me===null?'screen':'player'
    // A refresh can only resume Web Audio from a new user gesture.
    if(localStorage['battlement.'+role]!=='false'&&(role==='screen'||localStorage['battlement.'+role]==='true')){
      const resume=e=>{
        if(e.target.closest('#mute,#sound,summary,label'))return
        if(!ctx)unlockAudio(r.me!==null)
        window.removeEventListener('pointerdown',resume)
        window.removeEventListener('keydown',resume)
      }
      window.addEventListener('pointerdown',resume)
      window.addEventListener('keydown',resume)
    }
  }
  if(!ctx||!enabled.checked||ctx.state!=='running')return
  const g=r.game,old=prev?.game
  if(!g){pattern='';return}
  if(g.cue){
    if(old?.cue&&g.cue.id!==old.cue.id)for(const name of [g.cue.sound].flat())cues[name]?.(ctx.currentTime)
    return
  }
  if(r.kind==='backgammon'){
    if(g.phase==='results'&&old?.phase!=='results')bugle([60,64,67,72])
    else if(g.step!==old?.step)note(effects,ctx.currentTime,560,.22,.12,'triangle',210)
    return
  }
  if(r.kind==='cribbage'){
    if(g.phase==='results'&&old?.phase!=='results')bugle([60,64,67,72])
    else if(g.note!==old?.note)note(effects,ctx.currentTime,430,.18,.08,'triangle',240)
    return
  }
  if(r.kind==='chess'){
    if(g.phase==='results'&&old?.phase!=='results')bugle([60,64,67,72])
    else if(g.last&&g.last.san!==old?.last?.san)note(effects,ctx.currentTime,540,.25,.1,'triangle',210)
    return
  }
  if(r.kind==='skytilt'){
    if(g.event===old?.event||!g.sound)return
    const t=ctx.currentTime
    if(g.sound==='launch')bugle([60,67])
    if(g.sound==='clash'){
      burst(effects,t,4100,.44,.17)
      note(effects,t,1080,.23,.3,'triangle',740)
    }
    if(g.sound==='ring')bugle([72,76,79])
    if(g.sound==='point')bugle([64,69])
    if(g.sound==='win')bugle([57,64,69,73,76,81])
    return
  }
  if(r.kind==='crosscourt'){
    if(g.event===old?.event||!g.sound)return
    const t=ctx.currentTime
    if(g.sound==='hit')note(effects,t,410+Math.min(16,g.rally)*35,.34,.12,'triangle',260)
    if(g.sound==='miss')note(effects,t,228,.45,.52,'triangle',55)
    if(g.sound==='serve')note(effects,t,650,.26,.18,'sine',920)
    if(g.sound==='win')bugle([62,66,69,74])
    return
  }
  const t=ctx.currentTime,phase=g.phase,left=clock(r)
  const timing=['choose','arm','repair','last','battle'].includes(phase)
  const urgent=timing&&left<=5
  if(!pattern&&timing)levels()
  rhythm(phase,urgent)
  const secured=castleSecured(old,g)
  if(secured)castleHorn(t)
  if(phase!==old?.phase){
    const calls={choose:[50,57,62],arm:[57,62],battle:[50,57,65,69],settle:[69,62],repair:[62,65,69],last:[74],retry:[62,57,62],tally:[65,62],results:[50,57,62,65,69,74]}
    if(!secured)bugle(calls[phase])
    return
  }
  if(phase==='tally'&&Math.floor(r.now/90)!==Math.floor(prev.now/90)){
    if(g.boards.some(b=>scoreFrame(g,b,r.now).total>scoreFrame(g,b,prev.now).total)){
      note(effects,t,940+Math.floor(r.now/90)%3*120,.1,.065,'triangle')
    }
  }
  if(preparing(prev)&&!preparing(r))bugle([69,74])
  else if(urgent&&left>0&&left!==clock(prev)){
    tick(t,left%2===1)
    if(left<=3)tick(t+.5,false)
  }
  if(g.shots.some(s=>!old.shots.some(o=>o.origin===s.origin&&o.land===s.land)))cannon(t)
  if(g.impacts.some(s=>!old.impacts.some(o=>o.origin===s.origin&&o.land===s.land))){
    burst(effects,t,950,.67,.38)
    note(effects,t,97,.35,.27,'sine',48)
  }
  if(g.boards.some((b,i)=>b.walls.length>old.boards[i].walls.length||b.guns.length>old.boards[i].guns.length)){
    burst(effects,t,1750,.35,.11)
    note(effects,t,240,.21,.14,'triangle',129)
  }
}
