export const game={
  title:'Solitaire', category:'cards', players:'1 player', tag:'KLONDIKE',
  min:1, seats:1, bots:false,
  brief:'Build all four suits from ace to king. Move the cards on your phone.',
  tip:'Drag cards on your phone  ·  Build each suit from ace to king',
  options:[
    {id:'draw',label:'Draw',value:1,choices:[[1,'One card'],[3,'Three cards']]},
    {id:'deal',label:'Deal',value:'solvable',choices:[['solvable','Solvable'],['random','Random']]}
  ]
}
