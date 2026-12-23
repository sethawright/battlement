export const game={
  title:'Secret Roles', category:'table', players:'5–10 players', tag:'DEDUCTION',
  min:5, seats:10, bots:false,
  brief:'Moonwick Moths · Light three lanterns before the Soot moths spoil the festival. Pick a flight, argue its merits and vote together.',
  tip:'Hold your badge in private · Gold wings lead · Mint rings mark the flight',
  options:[
    {id:'talk',label:'Discussion',value:60,choices:[[0,'Untimed'],[30,'30 seconds'],[60,'1 minute'],[120,'2 minutes']]},
    {id:'prism',label:'Prism · mixed pair clue',value:true,choices:[[true,'On'],[false,'Off']]},
    {id:'dew',label:'Dew · late ally clue',value:false,choices:[[false,'Off'],[true,'On']]}
  ]
}
