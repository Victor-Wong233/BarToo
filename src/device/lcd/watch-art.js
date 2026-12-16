// Native artwork for the 160 × 128 display. All contours, including the
// rotating hands, are composed of solid LCD pixels. Static layers render once.
import { painter } from './pixel-painter.js'

const snow='#fff7e3', coral='#ff6655'
const layer=draw=>{
  const p=painter(160,128)
  draw(p)
  return p.paths()
}
function landscape(p) {
  const {rect,box,disk,spark}=p
  const sky=['#0d1335','#141a48','#242163','#3d3589','#5c4396','#935197',
    '#bd5c92','#eb717d','#ff9169','#ffc16a','#ffe392']
  sky.forEach((c,i)=>rect(0,i*7,160,7,c))
  // Twilight recedes into the foreground on the time side of the sky.
  for(let i=0;i<11;i++){
    const edge=96-4*i
    rect(0,i*7,edge,7,sky[Math.max(0,i-3)])
    rect(edge,i*7,9,7,sky[Math.max(0,i-2)])
    rect(edge+9,i*7,8,7,sky[Math.max(0,i-1)])
  }
  const stars=[[7,9],[39,5],[70,8],[84,21],[59,39],[148,24],[77,33],[8,64],[113,32],[96,9],[131,28],[21,25],[148,12]]
  stars.forEach(([x,y],i)=>i%4?spark(x,y,0,'#f9ceb4'):spark(x,y,1,'#fff9e0'))
  disk(117,58,21,'#ffb860')
  disk(117,58,19,'#ffdf82')
  disk(117,58,17,'#fff4aa')
  for(const [x,y,w] of [[75,43,27],[86,41,11],[132,48,28],[143,46,20],[89,58,46],[112,62,47],[82,66,56],[99,69,32]]){
    rect(x,y,w,1,y>55?'#ff9a5c':'#ffad91')
  }
  function ridge(points,color,edge) {
    for(let j=1;j<points.length;j++){
      const [x0,y0]=points[j-1], [x1,y1]=points[j]
      for(let x=x0;x<x1;x+=2){
        const y=Math.round((y0+(x-x0)*(y1-y0)/(x1-x0))/2)*2
        rect(x,y,2,88-y,color)
        if(edge && ((x<118)===(y1>y0)))rect(x,y,2,2,edge)
      }
    }
  }
  ridge([[0,27],[40,50],[52,42],[78,68],[92,56],[108,72],[128,72],[148,54],[160,60]],'#955196','#f49481')
  ridge([[0,15],[56,54],[68,50],[86,72],[98,66],[116,78],[128,76],[142,64],[146,66],[160,52]],'#513e85','#d67898')
  ridge([[0,32],[48,50],[76,66],[106,80],[132,80],[160,62]],'#302d68','#73579c')
  const lake=['#fe9571','#ce6685','#925492','#58438a','#393575','#26295c','#1b1e48']
  lake.forEach((c,i)=>rect(0,82+i*7,160,7,c))
  for(let i=0;i<17;i++){
    const w=34-i*2
    rect(117-(w>>1)+((i*17)%7)-3,82+i*2,w,1,i<6?'#ffdf85':'#f69784')
  }
  for(let i=0;i<36;i++)rect(77+(i*37)%80,84+(i*13)%38,2+(i*7)%12,1,i%2?'#524382':'#b46a99')
  const pine=(x,y,h,c)=>{
    rect(x-1,y-h,2,h,c)
    for(let i=2;i<h-2;i+=2){
      const span=Math.floor(i*.26)+(i%6===0?1:0)
      rect(x-span,y-h+i,span*2+1,2,c)
    }
  }
  for(let x=0;x<160;x+=3){
    const base=x<114?67+Math.round(x*.24):96-Math.round((x-114)*.38)
    if(x<108||x>131)pine(x,base,3+(x*7)%10,'#181c47')
  }
  for(let x=0;x<160;x++){
    const top=x<111?Math.round(65+x*.34):Math.round(107-(x-111)*.51)
    if(x<103||x>134)rect(x,top,1,top<84?88-top:2,'#181c47')
    const bank=x<118?Math.round(59+x*.63):Math.round(136-(x-118)*.83)
    rect(x,bank,1,128-bank,'#0c132c')
  }
  for(const [x,y,h] of [[4,65,42],[15,82,26],[53,97,23],[67,110,42],[76,115,31],[91,119,25],[104,128,18],[139,128,28],[150,119,54],[158,116,40]])pine(x,y,h,'#0c132c')
  box(7,61,62,2,1,'#ffa66e')
}
export const twilight=layer(landscape)

const point=(x,y,r,turn)=>[x+Math.round(r*Math.sin(turn*2*Math.PI)),y-Math.round(r*Math.cos(turn*2*Math.PI))]
function radial(p,turn,r1,r2,width,ink) {
  const off=Math.floor(width/2)
  p.line(...point(80-off,55-off,r1,turn),...point(80-off,55-off,r2,turn),ink,width)
}
export const bezel=layer(p=>{
  const {disk,rect}=p
  for(const [r,c] of [[53,'#263646'],[52,'#8794a0'],[51,'#475564'],[49,'#192637'],[47,'#07101b'],[35,'#122233'],[34,'#0d1b29']])disk(80,55,r,c)
  for(let n=0;n<60;n++){
    const major=n%5===0,cardinal=n%15===0
    radial(p,n/60,major?38:44,46,major?3:1,major?cardinal?'#ffbc63':snow:'#6c8097')
    if(major)radial(p,n/60,38,42,1,cardinal?'#fff4c6':'#91f7e3')
  }
  // Paired markers at noon, a fine rail at the tips of the hour batons.
  rect(77,10,2,8,'#ffd799')
  rect(82,10,2,8,'#ffd799')
  rect(79,9,3,10,'#07101b')
  for(let n=0;n<12;n++)rect(...point(80,55,31,n/12),1,1,'#7591a4')
  rect(69,36,23,1,'#385162')
  rect(76,33,9,1,'#808476')
  rect(71,75,19,1,'#385162')
})
export function hands(d){
  return layer(p=>{
    const hour=(d.getHours()+d.getMinutes()/60)/12
    const minute=(d.getMinutes()+d.getSeconds()/60)/60
    const second=d.getSeconds()/60
    for(const [turn,length,width,fill] of [[hour,24,5,snow],[minute,36,3,'#94f1e1']]){
      radial(p,turn,-4,length,width+2,'#07101b')
      radial(p,turn,-3,length,width,fill)
      radial(p,turn,4,length-4,1,'#405261')
    }
    radial(p,second,-9,42,1,'#ff7040')
    p.disk(...point(80,55,40,second),2,'#ff7040')
    p.disk(80,55,4,'#07101b')
    p.disk(80,55,3,'#ffaa60')
    p.disk(80,55,1,snow)
  })
}

export const calendarPlate=layer(({rect,box})=>{
  rect(0,0,160,128,'#0c1429')
  for(let i=0;i<3;i++)box(9-i,21-3*i,66,76,7,['#394866','#8492ae',snow][i])
  rect(7,29,66,9,coral)
  box(7,15,66,19,6,coral)
  rect(7,37,66,2,'#c83c40')
  for(const x of [19,55]){
    box(x-1,19,8,7,3,'#9e263c')
    box(x,10,6,14,3,'#36445c')
    box(x+1,10,4,12,2,'#eef4ff')
    rect(x+1,13,1,7,'#b8c8e1')
  }
  for(let x=13;x<69;x+=5)rect(x,43,2,1,'#c7ae94')
  rect(8,103,144,1,'#36415d')
  for(const x of [10,145])box(x,113,5,5,2,coral)
})
export function secondsTrack(second){
  return layer(p=>{
    const {rect,box}=p
    rect(0,0,160,128,'#051419')
    box(5,5,150,118,34,'#16343c')
    box(6,6,148,116,33,'#07191f')
    // Intersect each second's ray with the rounded dial, spaced by equal
    // angles. Every fifth index extends toward the centre.
    for(let i=0;i<60;i++){
      const a=i*Math.PI/30,dx=Math.sin(a),dy=-Math.cos(a)
      let r=53
      while(Math.hypot(Math.max(0,Math.abs(dx*r)-42),Math.max(0,Math.abs(dy*r)-26))<32)r++
      const major=i%5===0, current=i===second
      const w=current?4:2
      const at=k=>[Math.round(80+dx*k-w/2),Math.round(64+dy*k-w/2)]
      const color=current?snow:i>second?'#34525c':i<20?'#59f3cf':i<40?'#4cd2f8':'#828fff'
      p.line(...at(r-1),...at(r-(major?7:4)),color,w)
    }
    box(60,84,40,21,7,'#163a3d')
    rect(42,94,12,1,'#2a575d')
    rect(106,94,12,1,'#2a575d')
  })
}

export function consolePlate(s,volume) {
  return layer(({rect,box,line,disk})=>{
    rect(0,0,160,128,'#080d16')
    box(6,83,148,38,9,'#1c2939')
    box(7,84,146,36,8,'#121d2a')
    // Thermometer
    if(s.weatherC!=null) {
      const tx=s.muted?109:119
      box(tx-2,9,5,11,2,'#79d6f8')
      rect(tx,11,1,6,'#163451')
      disk(tx,19,3,'#79d6f8')
      rect(tx,17,1,3,'#ffffff')
    }
    const usb=s.source==='USB'
    const connected=usb?s.usbReady:s.btConnected
    const color=connected?usb?'#5bf0d4':'#7bbdff':'#7b8795'
    if(usb){
      box(14,93,12,8,1,'#b9cde0')
      for(const x of [16,22])rect(x,96,2,2,'#243448')
      box(12,100,16,9,2,color)
      rect(18,109,4,4,color)
    }else{
      rect(20,92,2,20,color)
      for(const y of [92,110]){
        line(21,y,27,(y+101)/2,color,2)
        line(27,(y+101)/2,14,202-(y+101)/2,color,2)
      }
    }
    rect(60,90,1,24,'#31465b')
    for(let i=0;i<16;i++){
      const on=(i+.5)/16<=volume && !s.muted
      const ink=i<9?'#4fe6ba':i<12?'#ffd670':'#ff795c'
      rect(66+i*5,105,4,7,on?ink:'#344557')
      if(on)rect(66+i*5,105,4,1,'#cdf9e8')
    }
  })
}
