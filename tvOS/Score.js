// Adapt the handful of Web Audio operations used by audio.js to native voices.
// The browser and TV share all match events, pitches, rhythms and envelopes.
const controls = {music:{value:65}, effects:{value:85}, sound:{checked:true}, mute:{}}
const document = {getElementById: id => controls[id]}
const localStorage = {}
const parameter = () => ({
  setValueAtTime(value) { this.value = value },
  linearRampToValueAtTime(value,time) { this.ramps.push([value,time]) },
  exponentialRampToValueAtTime(value,time) { this.end = value; this.until = time },
  ramps: []
})
function node() {
  return {gain:parameter(), frequency:parameter(), Q:{},
    connect(target) { this.output = target; return target },
    setPeriodicWave() { this.type = 'brass' },
    start(time) { this.startTime = time },
    stop() { pending.push(this) }}
}
let pending = [], previous = null
const clock = r => Math.max(0,Math.ceil(((preparing(r)?r.game.fireAt:r.game.until)-r.now)/1000))
const preparing = r => r.game.phase === 'battle' && r.now < r.game.fireAt
function score(message,now) {
  if (!ctx) {
    role = 'screen'
    ctx = {sample:(sample,delay,volume)=>pending.push({sample,delay,volume}),state:'running', createGain:node, createOscillator:node,
      createBufferSource:node, createBiquadFilter:node}
    music = {}
    effects = {}
    levels = () => {} // The native mixer controls volume.
  }
  ctx.currentTime = now
  pending = []
  const state = JSON.parse(message)
  sound(state,previous,clock,preparing)
  previous = state
  return pending.map(src => {
    if(src.sample)return {...src,kind:'sample',music:false}
    const wave = src.frequency.value ? src : src.output
    const f = wave.frequency, env = wave.output
    const [[gain,attack],[sustain,hold] = [gain,attack]] = env.gain.ramps
    return {kind:wave.type, hz:f.value, end:f.end ?? f.value, delay:src.startTime-now,
      length:env.gain.until-src.startTime, attack:attack-src.startTime,
      hold:hold-src.startTime, ratio:sustain/gain,
      volume:gain*(env.output===music ? .65 : .85), music:env.output===music}
  })
}
