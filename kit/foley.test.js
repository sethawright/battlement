import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {games} from '../games.js'
import {soundSets,matchSounds} from './foley.js'

test('all games except Battlement use bundled mono 48 kHz effects',()=>{
  assert.deepEqual(Object.keys(soundSets).sort(),Object.keys(games).filter(id=>id!=='battlement').sort())
  for(const name of new Set(Object.values(soundSets).flatMap(s=>Object.values(s).flat()))){
    const wav=readFileSync('kit/foley/'+name+'.wav')
    assert.equal(wav.toString('ascii',8,12),'WAVE')
    assert.equal(wav.readUInt16LE(22),1)
    assert.equal(wav.readUInt32LE(24),48000)
    assert.ok(wav.length>5000)
  }
})
test('new events play once, sweeps start on contact and lava replaces the generic collision',()=>{
  const g={cue:{id:4,sound:'kick'}}
  assert.deepEqual(matchSounds('soccer',g,g),[])
  assert.deepEqual(matchSounds('soccer',g,{cue:{id:3}}),['kick'])
  assert.deepEqual(matchSounds('curling',{...g,sweeping:true},g),['sweep'])
  assert.deepEqual(matchSounds('skytilt',{event:4,riders:[{out:'Lava'}],sound:'clash'},{event:3,riders:[{}]}),['hiss'])
})
test('table effects distinguish rolls, captures, scoring and dealing',()=>{
  assert.deepEqual(matchSounds('backgammon',{step:2},{step:1,phase:'roll'}),['dice'])
  assert.deepEqual(matchSounds('backgammon',{step:2},{step:1,phase:'move'}),['checker'])
  assert.deepEqual(matchSounds('chess',{last:{san:'Bxe5'}}),['checker'])
  const hand={deal:1,remaining:[4,4],scores:[0,0]}
  assert.deepEqual(matchSounds('cribbage',hand),['shuffle'])
  assert.deepEqual(matchSounds('cribbage',{...hand,remaining:[3,4],scores:[2,0]},hand),['card','peg'])
})
