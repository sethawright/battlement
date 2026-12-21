// Painted on a fixed pixel grid, with mirrored foreground forts.
export function panorama(canvas){
  const c=canvas.getContext('2d')
  let seed=37
  const roll=n=>((seed=Math.imul(seed,1664525)+1013904223>>>0)*n/4294967296)|0
  const ink='#100f20'
  function box(x,y,w,h,color){
    c.fillStyle=color
    c.fillRect(Math.floor(x),Math.floor(y),w,h)
  }
  function disc(x,y,r,color){
    for(let i=-r;i<=r;i++){
      const w=Math.round(Math.sqrt(r*r-i*i))
      box(x-w,y+i,w*2+1,1,color)
    }
  }
  const sky=['#101932','#172849','#213865','#304b7c','#40578c','#61588b','#97577c','#cc6465','#ed805a','#ffac5a','#ffda75']
  sky.forEach((color,i)=>{
    box(0,10*i,512,10,color)
    for(let j=0;j<75;j++)box(roll(512),10*i-roll(4),2+roll(18),1,color)
  })
  for(let i=0;i<90;i++)box(roll(512),roll(53),1,1,'#fff6bd')
  disc(256,95,37,'#ffde76')
  disc(256,95,31,'#fff1a1')
  for(let i=0;i<45;i++){
    let x=roll(512),y=32+roll(63)
    for(let j=0;j<4;j++)box(x+roll(36),y+roll(5),5+roll(42),1+roll(3),'#4d315955')
    box(x+10,y+7,28,1,'#ffbc7566')
  }
  for(let x=0;x<512;x++){
    const hill=85+Math.cos(x/14)*5+Math.cos(x/6)*3+roll(3)
    box(x,hill,1,40,'#a55058')
    box(x,94+Math.sin(x/20)*7+roll(3),1,40,'#573553')
  }
  box(0,106,512,38,'#354875')
  for(let j=0;j<700;j++){
    const x=roll(512),y=roll(38)
    box(x,y+106,2+roll(11),1,Math.abs(x-250)<roll(40)+12?'#ffd267':['#976082','#e28466','#545481'][roll(3)])
  }
  for(let side=0;side<2;side++){
    c.save()
    if(side){c.translate(512,0);c.scale(-1,1)}
    const flag=side?['#1247aa','#499ffa']:['#b81923','#ff5140']
    for(let x=0;x<228;x++){
      const y=77+x*.25+Math.sin(x/12)*3+roll(3)
      box(x,y,1,148,'#1d2039')
      if(x%4===0)for(let h=0;h<6;h++)box(x-h,y-10+h*2,1+h*2,2,'#1d2039')
    }
    function tower(x,y,w){
      box(x-2,y,w+4,144,ink)
      const shades=['#343147','#413950','#544256','#67505b','#816064']
      for(let j=0;j<144-y;j+=6)for(let i=0;i<w;i++){
        if((i+j)%12===0)continue
        const tone=Math.floor(i/w*4)
        box(x+i,y+j,1,5,shades[tone])
        box(x+i,y+j,1,1,shades[tone+1])
        if(!roll(8))box(x+i,y+j+3,1,1,'#120e1e66')
      }
      box(x+w-2,y,2,144,'#ed9753')
      for(let j=0;j<3;j++){
        box(x-2-j,y+4-j*2,w+4+2*j,2,['#181422','#78555a','#edab66'][j])
      }
      for(let i=-3;i<w;i+=10){
        box(x+i-1,y-8,9,9,ink)
        box(x+i,y-7,7,7,'#685258')
        box(x+i,y-7,7,1,'#ffc678')
        box(x+i+5,y-6,2,6,'#dc8053')
      }
      for(let i=6;i<w-4;i+=12){
        box(x+i,y+13,5,12,ink)
        box(x+i+1,y+11,3,3,ink)
        box(x+i+1,y+16,2,8,'#ff8531')
        box(x+i+1,y+20,2,4,'#ffe274')
      }
    }
    tower(83,86,38);tower(-2,69,88);tower(39,48,39)
    box(57,11,2,37,ink);disc(58,10,2,'#ffcf5d')
    for(let i=0;i<42;i++){
      const y=15+Math.sin(i/6)*2, h=i>30?Math.floor((42-i)*1.35):16
      box(59+i,y,1,h,flag[0]);box(59+i,y,1,3,flag[1])
      box(59+i,y+h-2,1,2,'#ffca59')
      if(i>7&&i<19)box(59+i,y+3+Math.abs(13-i),1,11-Math.abs(13-i)*2,'#fff1bd')
    }
    tower(-2,101,162)
    // Stepped iron barrel and bronze carriage.
    for(let i=0;i<78;i++){
      const y=111-Math.floor(i*.44),r=i%29<5||i>70?14:11
      box(76+i,y-r,1,2*r,ink)
      box(76+i,y-r+2,1,r,'#39374a')
      box(76+i,y-r+3,1,2,'#b49278')
      box(76+i,y-r+6,1,2,'#6d6570')
      box(76+i,y+r-4,1,2,'#292439')
    }
    for(const [r,color] of [[24,ink],[20,'#904425'],[17,'#c46b2e'],[14,ink],[9,'#814025'],[5,'#ffc361']])disc(97,130,r,color)
    for(let j=0;j<100;j++)box(roll(172),55+roll(88),1,1+roll(2),j%2?'#ff8432':'#ffda6a')
    c.restore()
  }
}

// Sunset grid printed on the Crosscourt cabinet.
export function courtArt(canvas){
  const c=canvas.getContext('2d')
  const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
  const sky=c.createLinearGradient(0,0,0,144)
  sky.addColorStop(0,'#101333')
  sky.addColorStop(.66,'#682d86')
  sky.addColorStop(1,'#101335')
  box(0,0,512,144,sky)
  for(let i=0;i<112;i++)box(i*211%512,i*i*31%91,1,1,'#aaaaff')
  for(let y=-53;y<38;y++){
    const w=Math.floor(Math.sqrt(53**2-y*y))
    if(y<0||y%7<4)box(256-w,63+y,2*w,1,y<0?'#ffbd64':'#fb5893')
  }
  box(0,100,512,44,'#131b40')
  for(let i=-18;i<=18;i++){
    for(let y=0;y<44;y++)box(256+Math.round(i*(15+y*.8)),100+y,1,1,'#413678')
  }
  for(const y of [100,104,111,123,141])box(0,y,512,1,'#644899')
  for(const [x,y,w,h,col] of [[30,28,8,51,'#ffcf58'],[476,62,8,51,'#50efaf'],[344,14,64,7,'#55dfff'],[100,122,64,7,'#ff707f']]){
    box(x-3,y-3,w+6,h+6,'#0c122a')
    box(x,y,w,h,col)
    box(x,y,w,2,'#fff')
  }
  for(let i=5;i>=0;i--)box(413+i*9,39+i*6,11-i,11-i,i?'#8cc5ff':'#fff')
}
