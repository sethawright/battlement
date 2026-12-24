// One sprite set for the TV, browser and touch board. Each row is 11 pixels.
const sprites={
  p:[0,0,112,248,248,112,32,112,248,508],
  r:[0,1755,2047,2047,1022,508,508,508,1022,2047],
  b:[32,112,216,444,508,248,112,248,112,508],
  n:[264,504,1020,1788,2046,1846,230,462,1022,1022],
  q:[1057,1057,1587,1911,2047,1022,508,1022,248,508],
  k:[32,248,32,990,2047,1022,508,248,508,248]
}
const ink='#10182b',gold='#ffca65',cream='#fff4d6'
function rect(c,x,y,w,h,color){
  c.fillStyle=color
  c.fillRect(x,y,w,h)
}
function piece(c,code,x,y,u){
  const light=code[0]==='w',edge=light?ink:'#fff0bc'
  const rows=[...sprites[code[1]],0,1022,2047]
  for(const outline of [true,false]){
    const d=outline?u*.64:0
    rows.forEach((row,j)=>{
      for(let i=0;i<11;i++){
        if(!(row&(1024>>i)))continue
        const start=i
        while(i<10&&(row&(512>>i)))i++
        const shade=j===9||j===12
        const color=light?(shade?'#deb577':cream):(shade?'#46506c':ink)
        rect(c,Math.round(x+(start-5.5)*u)-d,Math.round(y+(j-6.5)*u)-d,(i-start+1)*u+2*d,u+2*d,outline?edge:color)
      }
    })
  }
}
function label(c,s,x,y,size,color,max=260){
  c.textAlign='center'
  c.fillStyle=color
  c.font='bold '+size+'px monospace'
  c.fillText(s,x,y,max)
}
export function chessCover(c){
  for(let i=0;i<64;i++)rect(c,i%16*32,Math.floor(i/16)*36,32,36,
    (i+Math.floor(i/16))%2?'#286658':'#205149')
  piece(c,'wn',69,72,9)
  piece(c,'bk',443,72,9)
}
export function square(i){
  return 'abcdefgh'[i%8]+(8-Math.floor(i/8))
}
export function chessBoard(c,g,flip=false,selected=null){
  const targets=selected?g.moves.filter(m=>m.startsWith(selected)).map(m=>m.slice(2,4)):[]
  for(let i=0;i<64;i++){
    const key=square(flip?63-i:i),code=g.pieces[key]
    const x=i%8*86,y=Math.floor(i/8)*86
    let color=(i+Math.floor(i/8))%2?'#448779':'#f1dfbd'
    if(key===g.last?.from||key===g.last?.to)color='#e5b858'
    if(key===selected)color='#83dbff'
    if(g.check&&code===(g.turn===g.white?'wk':'bk'))color='#ed6353'
    rect(c,x,y,86,86,color)
    if(code)piece(c,code,x+43,y+43,5)
    if(targets.includes(key)){
      if(code){
        c.lineWidth=7
        c.strokeStyle='#bc3541'
        c.strokeRect(x+4,y+4,78,78)
      }else rect(c,x+33,y+33,20,20,'#163e49')
    }
    if(!x)label(c,key[1],7,y+16,16,ink)
    if(y===602)label(c,key[0],x+78,y+82,16,ink)
  }
}
export function paintChess(c,{game:g,players}){
  rect(c,0,0,1296,720,ink)
  rect(c,298,10,700,700,gold)
  c.save()
  c.translate(304,16)
  chessBoard(c,g)
  c.restore()
  for(const p of players){
    const white=p.id===g.white,x=white?150:1146
    const active=g.phase==='results'?p.id===g.winner:p.id===g.turn
    rect(c,x-132,194,264,320,active?'#27594f':'#202b43')
    piece(c,white?'wk':'bk',x,280,8)
    label(c,white?'WHITE':'BLACK',x,382,28,gold)
    label(c,p.name,x,429,36,cream,240)
    label(c,!p.online?'OFFLINE':active?(g.phase==='results'?'WINNER':'TO MOVE'):'',x,486,26,gold)
  }
  if(g.last)label(c,g.last.san,150,590,38,cream)
  if(g.phase==='results'||g.check)label(c,g.phase==='results'?g.status:'CHECK',1146,590,29,gold,268)
}
