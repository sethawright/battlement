export const game={
  title:'Slot Race', category:'sports', players:'2–4 players', tag:'RACING',
  min:2, seats:4, bots:true,
  brief:'Squeeze the throttle on the straights and ease off for the bends. Too fast and you fly off.',
  tip:'Slide up for speed · Release to coast · Brake before tight bends',
  options:[
    {id:'laps',label:'Laps',value:5,choices:[[5,'5'],[8,'8'],[12,'12']]},
    {id:'track',label:'Track',value:0,choices:[[0,'Clover Bay'],[1,'Copper Pass'],[2,'Frostline'],[-1,'Random']]}
  ]
}
