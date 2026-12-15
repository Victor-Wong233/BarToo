// Original, offline sample loops. None of these are community feed items.
// Coordinates in each drawing are native artwork pixels, including 1 px glints.
export const demoScenes = [
  { name: '落日海岸', size: 128, hue: '#ff9966' },
  { name: '星际速递', size: 64, hue: '#58dfed' },
  { name: '橘猫唱片', size: 32, hue: '#ffa44e' },
  { name: '小小水母', size: 16, hue: '#88a6ff' }
]

const wave = frame => Math.sin(frame * Math.PI / 8)
const round = Math.round
const ink = '#171632'
const sun = '#fff5b6'

function canvas(n) {
  const rows = Array.from({length:n}, () => new Array(n))
  function rect(x,y,w,h,c) {
    x=round(x); y=round(y)
    if(x+w<=0 || x>=n)return
    for(let j=Math.max(0,y);j<Math.min(y+h,n);j++)rows[j].fill(c,Math.max(0,x),Math.min(x+w,n))
  }
  function oval(x,y,rx,ry,c) {
    for(let j=-ry;j<=ry;j++) {
      const r=round(rx*Math.sqrt(1-j*j/(ry+.25)**2))
      rect(x-r,y+j,2*r+1,1,c)
    }
  }
  function line(x,y,u,v,c) {
    const count=Math.max(Math.abs(u-x),Math.abs(v-y),1)
    for(let i=0;i<=count;i++)rect(x+(u-x)*i/count,y+(v-y)*i/count,1,1,c)
  }
  function stamp(x,y,sprite,palette) {
    sprite.forEach((row,j)=>{
      for(let i=0;i<row.length;i++)if(row[i]!=='.')rect(x+i,y+j,1,1,palette[row[i]])
    })
  }
  function star(x,y,r,c) {
    rect(x-r,y,2*r+1,1,c)
    rect(x,y-r,1,2*r+1,c)
  }
  return {rows,rect,oval,line,stamp,star}
}

// A coastal local. The train moves exactly one carriage during the loop.
// Silhouettes and cables stay fixed while ripples cross the light on the sea.
function coast({rect,oval,line,star},f) {
  const bloom='#ff995d', light='#ffcd73', rose='#ef7a84', mist='#bf628c', violet='#754791', navy='#362759'
  const sky=['#493b87','#604a9c','#7853aa','#965eb0','#b361ab','#d56c9f',rose,'#ff8876',bloom,'#ffab64',light]
  sky.forEach((c,i)=>rect(0,i*7,128,7,c))
  for(let i=0;i<18;i++)star((37*i+41)%128,(13*i+4)%25,(f+i)%16===0?1:0,i%3?'#f2afe3':sun)
  for(const [r,c] of [[25,bloom],[22,light],[19,sun]])oval(79,50,r,r,c)
  // Sunlit cumulus and long thin horizontal wisps.
  for(const [x,y,r] of [[0,32,17],[19,34,9],[27,39,7],[36,41,4],[115,12,8],[127,8,12],[126,39,11],[113,42,6]]) {
    oval(x,y,r,r-2,light)
    oval(x-1,y-2,r,r-2,rose)
    oval(x-3,y-3,r,r-2,mist)
    oval(x-5,y-4,r-1,r-3,violet)
  }
  for(const [x,y,w,c] of [
    [0,44,54,bloom],[12,45,17,bloom],[44,42,16,light],[49,39,7,bloom],
    [101,21,27,rose],[93,22,18,rose],[34,18,17,'#b361ab'],[25,19,12,'#b361ab'],
    [0,47,27,light],[42,50,24,bloom],[89,53,38,bloom],[80,58,26,light],[54,61,14,light]
  ])rect(x,y,w,1,c)
  const sea=['#ff9864',rose,'#d96b91',mist,'#9d5696',violet]
  sea.forEach((c,i)=>rect(0,69+i*5,128,5,c))
  // Mountains in three progressively darker planes, with a misty gap in the bay.
  function ridge(points,c,floor) {
    for(let i=1;i<points.length;i++){
      const [x,y]=points[i-1], [u,v]=points[i]
      for(let a=x;a<u;a++){
        const b=round(y+(a-x)*(v-y)/(u-x))
        rect(a,b,1,floor-b,c)
      }
    }
  }
  ridge([[0,48],[30,54],[41,60],[49,56],[54,59],[58,58],[72,69],[90,69],[99,62],[102,63],[111,56],[128,54]],'#e4767c',69)
  ridge([[0,51],[19,56],[26,54],[32,57],[35,57],[50,66],[57,67],[65,71],[99,71],[109,63],[114,64],[128,54]],mist,71)
  ridge([[0,51],[11,57],[15,56],[24,62],[34,64],[45,71],[53,73],[57,75],[104,75],[120,69],[128,61]],violet,75)
  ridge([[0,65],[13,70],[18,69],[29,74],[35,75],[41,79]],navy,79)
  for(let i=0;i<24;i++){
    const x=(i*17)%38, h=2+(i*5)%7
    rect(x,65+round(x*.24)-h,3,h+2,violet)
    rect(x+1,65+round(x*.24)-h,1,1,i%3?light:mist)
  }
  for(let i=0;i<41;i++){
    const x=(i*59)%128,y=73+(i*17)%22
    rect(x+2*wave(f+i),y,i%6+2,1,sea[Math.floor((y-72)/5)])
  }
  for(let i=0;i<25;i++){
    const x=79+round(4*wave(f+i*5)), w=round(11-i*.26+4*wave(f+i*3))
    rect(x-w,69+i,2*w+1,1,i%3===2?bloom:light)
    if(i%4!==3)rect(x-w+4,69+i,w,1,sun)
    rect(x-w-6,69+i,4,1,light)
    rect(x+w+4,69+i,2,1,sun)
  }
  for(const [x,y,t] of [[44,34,0],[57,37,3],[68,41,6]]){
    const j=round(2*wave(2*f+t))-1
    line(x-3,y+j,x,y,navy);line(x,y,x+3,y+j,navy)
  }
  rect(0,113,128,15,ink)
  for(let x=f*4-64;x<128;x+=64){
    rect(x,96,64,18,ink)
    rect(x+2,94,60,2,ink)
    rect(x+2,94,60,1,light)
    rect(x+3,95,58,2,'#dc6a62')
    rect(x+1,97,62,14,'#872e51')
    rect(x+1,109,62,1,'#ef7955')
    for(const dx of [8,43]){
      rect(x+dx,92,13,2,navy);rect(x+dx+1,91,11,1,navy)
    }
    for(const dx of [4,15,38,49]){
      rect(x+dx-1,98,12,9,navy)
      rect(x+dx,99,10,7,light)
      rect(x+dx,100,10,4,sun)
      rect(x+dx,100,10,1,bloom)
      const seat=x+dx+((dx+1)%7)+1
      oval(seat,103,1,1,navy)
      rect(seat-2,105,5,1,navy)
    }
    rect(x+27,97,10,15,ink)
    for(const dx of [28,33]){
      rect(x+dx,98,4,13,'#654069')
      rect(x+dx,99,4,6,light)
    }
  }
  // A stationary utility pole and slack cables frame the moving train.
  for(let x=0;x<128;x++){
    const t=(x-17)/115
    rect(x,17+39*t*(1-t)-11*t,1,1,ink)
    rect(x,25+20*t*(1-t)-5*t,1,1,navy)
  }
  rect(16,13,4,108,ink)
  rect(19,14,1,79,'#583159')
  for(const y of [17,25]){
    rect(9,y,18,2,ink)
    for(const x of [11,24])rect(x,y-2,2,2,ink)
    line(18,y+7,25,y+1,ink)
  }
  rect(12,28,5,9,ink);rect(12,30,5,1,navy)
  rect(0,83,128,1,navy);rect(0,90,128,1,ink)
  rect(12,82,20,2,ink);line(18,90,30,83,ink)
  rect(0,116,128,2,navy)
  for(let i=0;i<75;i++){
    const x=(i*53)%128
    const y=round(125-(i%6)-12*(x/64-1)**2)
    line(x,127,x+i%7-3,y,i%3?ink:navy)
    if(i%7===0)rect(x,y,2,2,rose)
  }
}

// A cat courier on a retro rocket. The planet's tilted ring passes behind
// the disc and crosses in front, with two speeds of streaks in the distance.
function courier({rect,oval,line,stamp,star},f) {
  const dark='#110f33', blue='#3c42a5', aqua='#67fff2', white='#fff4dd', pink='#ff578c', red='#aa316b'
  rect(0,0,64,64,dark)
  for(let i=0;i<36;i++){
    const x=(i*17-f*4+64)%64, y=(i*29+5)%64
    if(i%4)star(x,y,(f+i)%8===0?1:0,i%2?'#aaa7ff':blue)
    else {
      rect(x,y,4,1,blue);rect(x+4,y,1,1,aqua)
    }
  }
  const ring=front=>{
    for(let a=0;a<Math.PI;a+=.04) {
      const x=Math.cos(a)*15,y=Math.sin(a)*3*(front?1:-1)
      rect(14+x,13+y-x*.32,2,1,front?pink:red)
    }
  }
  ring(false)
  oval(15,13,9,9,blue);oval(13,11,7,7,'#8761db');oval(11,9,4,4,'#bf84ee')
  line(8,13,20,9,blue);line(9,14,21,10,blue);ring(true)
  star(51,9,1+(f>>2)%2,white);star(7,47,1,aqua)
  const y=round(2*wave(f))
  // Canopy, passenger and a glint on the glass.
  oval(36,25+y,15,15,dark)
  oval(36,25+y,14,14,aqua);oval(36,26+y,13,13,'#399fc9')
  oval(37,27+y,12,12,'#285786')
  stamp(27,16+y,[
    '..dd...........dd..',
    '..dod.........dod..',
    '..doood.....doood..',
    '..dopooodddooopod..',
    '..dopooowowooopod..',
    '..dooaoowowooaood..',
    '.doooaoowowooaoood.',
    '.doooooooooooooood.',
    '.doooooooowooooood.',
    '.doooodoowwwoodood.',
    '.doooodowwpwwodood.',
    '.dooppoowdddwwppod.',
    '..doowwwwwwwwwwod..',
    '...dwwwwwwwwwwwd...',
    '...dpppppppppppd...',
    '...drrppppwwpprd...'
  ],{d:ink,o:'#ffae48',p:pink,a:'#d66342',w:white,r:red})
  if(f===11){
    rect(33,25+y,1,1,'#ffae48')
    rect(41,25+y,1,1,'#ffae48')
  }
  rect(23,22+y,1,4,white);rect(24,19+y,1,2,white);rect(25,18+y,2,1,white)
  star(46,17+y,1,white)
  // Tail fins, exhaust and hull.
  const base=37+y
  for(let i=0;i<11;i++)rect(12+i,base-12+i,4,11,red)
  rect(12,base-12,4,1,pink)
  oval(13,base+3,11+round(2*wave(f*3)),4,'#ee4957')
  oval(14,base+3,9+round(2*wave(f*2)),2,'#ffae48')
  rect(9,base+3,9,1,sun)
  rect(15,base-3,6,13,blue);rect(16,base-3,1,13,aqua)
  oval(38,base+3,22,9,ink)
  oval(38,base+3,21,8,red)
  oval(38,base+1,20,6,pink)
  oval(38,base-1,17,4,white)
  for(let i=0;i<6;i++)rect(51+i,base-3+i,4,5,pink)
  rect(30,base-6,15,2,ink)
  for(const x of [37,45]){
    oval(x,base+2,3,3,ink);oval(x,base+2,2,2,blue)
    rect(x-1,base+1,2,2,aqua)
  }
  for(let i=0;i<7;i++)rect(24-i*2,base+4+i,9,2,i<2?aqua:blue)
  for(let i=0;i<3;i++)rect((5+i*23-f*8+128)%64,57+i*2,9,1,blue)
}

// A bobbing tabby in headphones and a spinning vinyl highlight.
function tabby({rect,oval,stamp,star},f) {
  const bg='#331849', black='#170e33', plum='#612460', melon='#ff5985', teal='#32d5be'
  const palette={d:black,t:teal,h:'#c1fff0',v:'#4e4099',p:melon,o:'#ffb747',r:'#d95335',w:'#fff9ce',l:'#e69541'}
  rect(0,0,32,32,bg)
  oval(16,15,13,13,plum)
  oval(16,15,12,12,'#a53770')
  const y=2+round(wave(2*f))
  oval(15,21,6,2,black)
  stamp(2,y,[
    '..........ddddddd..........',
    '........ddhhhhhhhdd........',
    '......ddtttttttttttdd......',
    '.....dttddvvvvvvvddttd.....',
    '....dtdoodddddddddoodtd....',
    '...dtdooodddddddddooodtd...',
    '...dtdopoooodddoooopodtd...',
    '..dtddoppoooooooooppoddtd..',
    '..dtddoooroororooroooddtd..',
    '..dtddoooroororooroooddtd..',
    '.ddddooooooooooooooooodddd.',
    'dhttdooooooooooooooooodtthd',
    'dtvtdooooddoooooddoooodtvtd',
    'dtvtdoooooooowoooooooodtvtd',
    'dtvtdooppowwwdwwwoppoodtvtd',
    '.dttdloowwwddwddwwwooldttd.',
    '..dd.ddllwwwwwwwwwlldd.dd..',
    '.......ddddwwwwwdddd.......'
  ],palette)
  for(let i=0;i<2;i++){
    const x=i?27:1, yy=i?6-(f+4)%8:6-f%8
    rect(x,yy,3,2,melon);rect(x+2,yy-3,1,4,melon);rect(x+3,yy-3,1,2,melon)
  }
  rect(0,23,32,9,'#4e4099');rect(0,23,32,1,teal)
  oval(16,25,13,5,black);oval(16,25,10,3,bg);oval(16,25,9,2,black)
  rect(15+8*wave(f),25+2*wave(f+4),3,1,teal)
  rect(15-8*wave(f),25-2*wave(f+4),2,1,'#8761db')
  oval(16,25,4,1,melon);rect(16,25,1,1,sun)
  for(const x of [7,22]){
    const h=x===7?0:round(wave(2*f))
    oval(x,21+h,3,2,black);oval(x,21+h,2,1,palette.o)
    rect(x-1,22+h,3,1,palette.w)
  }
  star(28,28,1,sun)
}

// The 16 px design uses individual cells even at the largest LCD preview.
function jelly({rect,stamp},f) {
  const palette={v:'#7651cd',b:'#6c9bfa',m:'#65faff',d:'#181b49',w:'#fff3ff',p:'#ff74d7'}
  rect(0,0,16,16,'#101334')
  for(const [x,y] of [[1,5],[3,1],[13,3],[14,14],[2,12],[12,9]])rect(x,(y+16-f)%16,1,1,x%2?'#275293':palette.b)
  const y=2+round(wave(f))
  for(let i=0;i<4;i++)for(let j=0;j<5;j++){
    const x=4+2*i+round(wave(f+i*3-j*2))
    rect(x,y+6+j,1,1,j<2?palette.m:j<4?palette.b:palette.v)
  }
  stamp(2,y,[
    '....mmmm....',
    '..mmwbbbmm..',
    '.mmwbbbbbbm.',
    '.mwbbbbbbbm.',
    'mbbbdbbdbbbm',
    'mbppbbbbppbm',
    'vbbbbbbbbbbv',
    '.vvvmmmmvvv.'
  ],palette)
}

// Group scanline runs by colour and merge identical runs on adjacent rows.
// A frame cache avoids re-rasterizing a drawing on each simulator tick.
function paths(rows) {
  const scale=128/rows.length, colours=new Map()
  let previous=new Map()
  rows.forEach((row,y)=>{
    const current=new Map()
    for(let x=0;x<row.length;){
      const c=row[x], start=x
      while(x<row.length && row[x]===c)x++
      const above=previous.get(start)
      if(above && above.c===c && above.w===x-start){
        above.h++
        current.set(start,above)
      }else{
        const run={c,x:start,y,w:x-start,h:1}
        current.set(start,run)
        if(!colours.has(c))colours.set(c,[])
        colours.get(c).push(run)
      }
    }
    previous=current
  })
  return Array.from(colours,([c,runs])=>[c,runs.map(({x,y,w,h})=>
    'M'+(16+x*scale)+' '+y*scale+'h'+w*scale+'v'+h*scale+'h-'+w*scale+'z').join('')])
}

const draw=[coast,courier,tabby,jelly]
const frames=demoScenes.map(()=>[])
export function demoPaths(index,frame=0) {
  if(!Number.isInteger(index) || !demoScenes[index] || !Number.isFinite(frame))return []
  const f=((Math.floor(frame)%16)+16)%16
  if(!frames[index][f]){
    const grid=canvas(demoScenes[index].size)
    draw[index](grid,f)
    frames[index][f]=paths(grid.rows)
  }
  return frames[index][f]
}
