// A card is suit * 13 + rank, from 0 to 51. Suits run spades, hearts,
// diamonds, clubs. Rank 0 is the ace and 12 the king, as in cribbage.
export const suits=['♠','♥','♦','♣']
export const suitNames=['spades','hearts','diamonds','clubs']
export const ranks=['A','2','3','4','5','6','7','8','9','10','J','Q','K']
export const rankNames=['ace','two','three','four','five','six','seven','eight','nine','ten','jack','queen','king']
export const suit=c=>Math.floor(c/13)
export const rank=c=>c%13
// 1 (two) to 13 (ace), for games where the ace is high.
export const high=c=>rank(c)||13
export const red=c=>suit(c)===1||suit(c)===2
export const cardName=c=>rankNames[rank(c)]+' of '+suitNames[suit(c)]
export const card=(name,s)=>suitNames.indexOf(s)*13+ranks.indexOf(String(name))
// Group suits in alternating colors, with each suit rising to the ace.
const order=[0,1,3,2]
export const sortHand=cards=>[...cards].sort((a,b)=>order[suit(a)]-order[suit(b)]||high(a)-high(b))
export function shuffle(items,random=Math.random){
  const out=[...items]
  for(let i=out.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1))
    ;[out[i],out[j]]=[out[j],out[i]]
  }
  return out
}
export const deck=random=>shuffle(Array.from({length:52},(_,i)=>i),random)
