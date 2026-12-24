// Only public state can trigger a sound. In particular, a hidden hand, vote,
// or drawing must not be audible before it appears on the shared screen.
const tricks={shuffle:'shuffle',card:'card',slide:'gather',reveal:'page',win:'applause'}
export const soundSets={
  chess:{move:'wood',capture:'checker',castle:['wood','wood'],win:'bell'},
  backgammon:{roll:'dice',move:'checker',hit:'chips',win:'applause'},
  cribbage:{deal:'shuffle',play:'card',peg:'peg',show:'gather',win:'applause'},
  holdem:{...tricks,chip:'chips',tap:'wood',good:'pot',reveal:'flip'},
  spades:{...tricks,chip:'peg',turn:'tap'},
  hearts:{...tricks,chip:'bell',tap:'flip',cheer:'applause'},
  ohhell:{...tricks,chip:'tap',good:'bell'},
  roles:{shuffle:'shuffle',turn:'tap',card:'card',good:'bell',bad:'hiss',knock:'stamp',reveal:'flip',win:'applause'},
  telephone:{turn:'pencil',card:'page',reveal:'flip',good:'stamp',win:'applause'},
  crosscourt:{serve:'serve',hit:'paddle',miss:'bounce',win:'crowd'},
  skytilt:{launch:'wings',flap:'wing',clash:'clang',lava:'hiss',ring:'bell',point:'applause',win:'crowd'},
  tanks:{turn:'latch',launch:'gun',boom:'shell',slide:'skid',knock:'clang',crash:'crash',tick:'tap',good:'bell',win:'crowd'},
  slotrace:{tick:'tap',launch:'motor',turn:'motor',bad:'latch',slide:'skid',crash:'crash',cheer:'crowd',win:'applause'},
  soccer:{kick:'kick',whistle:'whistle',hit:'tackle',slide:'grass',knock:'save',tap:'call',cheer:'crowd',win:'crowd'},
  golf:{turn:'tap',tap:'putt',tick:'tap',knock:'rim',splash:'splash',whistle:'wing',slide:'glide',chip:'rim',
    good:'cup',cheer:['cup','applause'],card:'page',reveal:'page',win:'applause'},
  curling:{turn:'tap',slide:'glide',sweep:'sweep',knock:'stone',tap:'rim',good:'applause',win:'crowd'}
}

export function matchSounds(kind,g,old){
  const set=soundSets[kind]
  if(!set||!g)return []
  const cues=[]
  if(g.cue){
    if(g.cue.id!==old?.cue?.id)cues.push(...[g.cue.sound].flat())
    if(kind==='curling'&&g.sweeping&&!old?.sweeping)cues.push('sweep')
  }else if(kind==='skytilt'||kind==='crosscourt'){
    if(old&&old.event!==g.event&&g.sound)cues.push(g.sound)
    if(kind==='skytilt'&&old&&old.round===g.round){
      if(g.riders.some((p,i)=>p.out==='Lava'&&!old.riders[i]?.out)){
        if(cues[0]==='clash')cues.pop()
        cues.unshift('lava')
      }else if(!cues.length&&g.riders.some((p,i)=>p.flapAt>old.riders[i]?.flapAt))cues.push('flap')
    }
  }else{
    const finished=g.phase==='results'&&old?.phase!=='results'
    if(kind==='chess'&&g.last&&g.last.san!==old?.last?.san){
      const san=g.last.san
      cues.push(san.includes('x')?'capture':san.startsWith('O-O')?'castle':'move')
    }
    if(kind==='backgammon'&&g.step!==old?.step){
      cues.push(!old||old.phase==='roll'||old.phase==='results'?'roll':g.note?.includes('Hit')?'hit':'move')
    }
    if(kind==='cribbage'){
      if(g.deal!==old?.deal||old.phase==='results')cues.push('deal')
      else{
        if(g.remaining.some((n,i)=>n<old.remaining[i]))cues.push('play')
        else if(g.show?.index!==old.show?.index)cues.push('show')
        if(g.scores.some((n,i)=>n>old.scores[i]))cues.push('peg')
      }
    }
    if(finished)cues.push('win')
  }
  return cues.flatMap(name=>set[name]??[])
}
