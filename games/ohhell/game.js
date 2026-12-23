export const game={
  title:'Oh Hell', category:'cards', players:'3–7 players', tag:'EXACT BIDS',
  min:3, seats:7, bots:true,
  brief:'Predict how many tricks you’ll take. Hit your bid exactly for a ten-point bonus. Add bots to fill the table.',
  tip:'Follow suit if you can · Trump beats the led suit',
  options:[
    {id:'length',label:'Game',value:'normal',choices:[['short','Short'],['normal','Normal'],['full','Full deck']]},
    {id:'hook',label:'Dealer hook',value:true,choices:[[true,'On'],[false,'Off']]},
    {id:'miss',label:'Missed bid',value:0,choices:[[0,'Zero'],[1,'Count tricks']]}
  ]
}
