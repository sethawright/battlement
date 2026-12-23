export const game={
  title:'Retro Soccer', category:'sports', players:'1–4 players', tag:'FOOTBALL',
  min:1, seats:4, bots:true,
  brief:'Two teams, one ball. Pass, tackle and shoot. The computer fills every empty spot.',
  tip:'Drag to run  ·  Tap to pass or tackle  ·  Hold and release to shoot',
  options:[
    {id:'teams',label:'Teams',value:0,choices:[[0,'Together vs computer'],[1,'Seats 1 + 3 vs 2 + 4']]},
    {id:'minutes',label:'Match length',value:2,choices:[[2,'2 minutes'],[3,'3 minutes'],[5,'5 minutes']]},
    {id:'level',label:'Computer',value:0,choices:[[0,'Easy'],[1,'Normal'],[2,'Tough']]}
  ]
}
