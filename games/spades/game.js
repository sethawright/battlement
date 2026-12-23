export const game={
  title:'Spades', category:'cards', players:'4 players', tag:'PARTNERS',
  min:1, seats:4, bots:true,
  brief:'Partners sit opposite. Each bid adds to your team’s goal. Bid nil to take none yourself. Bots fill empty seats.',
  tip:'Follow suit  ·  Spades trump  ·  Ten bags cost 100',
  options:[{id:'target',label:'Play to',value:300,choices:[[200,'200 points'],[300,'300 points'],[500,'500 points']]}]
}
