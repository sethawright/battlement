// Pure helpers for kit/cards.js IDs. Seats in clockwise order may have gaps.
// Tricks are chronological arrays of {id,card}. Rank is ace high by default.
// seatOrder starts with first. deal returns one hand per seat in that order,
// leaving any undealt tail in the original deck. All inputs stay untouched.
import {suit,high} from './cards.js'

export function seatOrder(ids,first){
  const i=ids.indexOf(first)
  if(i<0)throw RangeError('Unknown seat')
  return ids.slice(i).concat(ids.slice(0,i))
}
export function deal(cards,count,size=Math.floor(cards.length/count)){
  if(!Number.isInteger(count)||count<1||!Number.isInteger(size)||size<0||count*size>cards.length)
    throw RangeError('Invalid deal')
  const hands=Array.from({length:count},()=>[])
  for(let i=0;i<count*size;i++)hands[i%count].push(cards[i])
  return hands
}
export function followSuit(hand,trick){
  const matching=trick.length?hand.filter(c=>suit(c)===suit(trick[0].card)):[]
  return matching.length?matching:hand.slice()
}
// Returns the winning play, or null for an empty trick. Trump may be suit 0.
export function trickWinner(trick,trump=null,value=high){
  let best=null
  for(const play of trick){
    if(!best||(suit(play.card)===suit(best.card)?value(play.card)>value(best.card):suit(play.card)===trump))
      best=play
  }
  return best
}
