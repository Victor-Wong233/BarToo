import { painter } from './pixel-painter.js'

// 24 × 24, two-pixel primary strokes. Keep the silhouette and all colour
// separations in a single mask for each shortcut.
// i, p are the warm keylight and its shadow. Other letters are pairs
// of light and shade for the material of the object.
export const enamel={
  i:'#fff9e9', p:'#cbd9ef', s:'#88a6c5', d:'#1b324d', n:'#0a1c33',
  a:'#ffb54f', o:'#fa7839', r:'#ff564a', b:'#b63249', y:'#ffe78a',
  t:'#55efd4', u:'#12bfae', m:'#087884', c:'#8fdfff', l:'#42adff',
  k:'#2764af', v:'#bd9aff', f:'#795bdb', h:'#ffffff'
}

const digits={
  1:'..11./.111./..11./..11./..11./..11./.1111',
  2:'.111./11.11/...11/..11./.11../11.../11111',
  3:'1111./...11/...11/.111./...11/...11/1111.',
  4:'...11/..111/.1.11/11.11/11111/...11/...11'
}
const kinds=['faceList','tempC','tempF','clock24','clock12','calendar',
  'album','nowPlaying','repeatOne','repeat','shuffle','settings',
  'heart','musicBars','custom1','custom2','custom3','timer','frame']

// The two strokes of a reflecting rim share a highlight on the top
// and keep a one-pixel cool shadow along the lower-right curve.
export function shortcutRows(kind,frame=-1) {
  const p=painter(24,24), {rect,box,mask,line,spark}=p
  const lit=frame>=0
  function bevel(x,y,w,h,r,top,face,bottom){
    box(x,y,w,h,r,bottom)
    box(x,y,w,h-1,r,face)
    rect(x+r,y,w-r*2,1,top)
  }
  function shine(x,y) {
    if(lit && frame<7)spark(x,y,[0,1,2,3,2,1,0][frame],'h')
  }
  switch(kind){
    case 'faceList':
      // Leave a one-pixel gap above and to the left of the front dial.
      bevel(1,2,18,16,4,'i','p','s')
      box(3,4,14,12,2,'d')
      box(4,5,20,18,5,null)
      bevel(5,6,18,16,3,'y','a','o')
      box(7,8,14,12,1,'n')
      mask(13,14,'111...1.1..1./1.1.1.1.1.11./111...111..1./..1.1...1..1./111.....1.111','i')
      rect(10,13,1,1,'a')
      rect(10,15,1,1,'a')
      break
    case 'tempC': case 'tempF': {
      const c=kind==='tempC'
      const [edge,body,base]=c?['i','c','l']:['i','y','a']
      box(1,2,7,7,3,'a')
      rect(3,2,3,1,'y')
      rect(3,4,3,3,null)
      if(c){
        bevel(9,4,13,17,5,edge,body,base)
        box(12,7,8,11,3,null)
        rect(17,8,6,9,null)
        rect(19,7,3,1,base)
      }else{
        rect(10,4,4,17,body)
        rect(10,4,12,3,body)
        rect(10,4,12,1,edge)
        rect(13,11,7,3,body)
        rect(10,20,4,1,base)
        rect(14,13,6,1,base)
      }
      shine(4,5)
      break
    }
    case 'clock24': case 'clock12': {
      bevel(1,1,22,22,10,'i','t','u')
      box(3,3,18,18,9,'d')
      box(4,4,16,16,8,'n')
      rect(11,3,2,2,'t')
      rect(11,19,2,2,'u')
      mask(9,12,digits[kind[5]],'i')
      mask(15,12,digits[kind[6]],'i')
      if(lit){
        for(let j=0;j<3;j++){
          const angle=(frame-j*.4)*Math.PI/4
          rect(11+Math.round(10*Math.sin(angle)),11-Math.round(10*Math.cos(angle)),2,2,['h','y','a'][j])
        }
      }
      break
    }
    case 'calendar':
      bevel(2,4,20,18,3,'i','i','s')
      box(2,4,20,6,2,'r')
      rect(2,8,20,2,'r')
      rect(2,9,20,1,'b')
      for(const x of [6,15]){
        box(x-1,4,5,4,1,'b')
        rect(x,2,3,5,'p')
        rect(x,2,2,4,'h')
      }
      for(const y of [11,16])for(const x of [5,10,15])
        rect(x,y,3,3,x===10&&y===11?'r':'d')
      break
    case 'album': case 'nowPlaying': {
      const stack=kind==='album'
      if(stack) {
        rect(6,2,12,1,'o')
        rect(4,4,16,1,'y')
      }
      const y=stack?6:3
      bevel(1,y,22,21-y,3,'h','i','s')
      box(3,y+2,18,17-y,1,'k')
      rect(4,y+2,16,2,'l')
      box(5,y+3,4,4,2,'y')
      for(let j=0;j<18;j++){
        const peak=11+Math.abs(j-12),left=14+Math.abs(j-5)
        const edge=Math.min(peak,left,17)
        rect(3+j,edge,1,19-edge,'m')
        if(peak<=left && j<=12)rect(3+j,edge,1,19-edge,'u')
        if(left<peak)rect(3+j,left,1,19-left,j<=5?'t':'u')
        if(peak<14)rect(3+j,edge,1,1,'i')
      }
      if(!stack){
        box(10,10,15,15,7,null)
        mask(18,17,'1......./111...../11111.../1111111./1111111./11111.../111...../1.......','a')
        rect(14,13,1,8,'y')
      }
      break
    }
    case 'repeat': case 'repeatOne': {
      // Separate arrowheads, preserve a clear aperture for the numeral.
      const single=kind==='repeatOne'
      for(let j=0;j<2;j++){
        const flip=(x,y,w,h,col)=>rect(j?24-x-w:x,j?24-y-h:y,w,h,col)
        const key=j?'c':'a'
        flip(2,8,3,4,j?'l':'o')
        flip(3,6,3,3,key)
        flip(5,5,11,3,key)
        flip(6,5,9,1,j?'i':'y')
        for(let x=0;x<5;x++)flip(15+x,2+x,1,9-2*x,key)
      }
      if(single)mask(12,12,'.11/111/.11/.11/111','i')
      if(lit)rect(frame<4?5+frame*2:16-(frame-4)*2,frame<4?5:17,3,2,'h')
      break
    }
    case 'shuffle':
      for(const y of [5,17]){
        const key=y===5?'a':'c'
        rect(2,y,5,2,y===5?'c':'a')
        rect(2,y+1,4,1,y===5?'l':'o')
        rect(16,y,3,2,key)
        mask(20,y+1,'1..../11.../111../1111./1111./111../11.../1....',key)
      }
      line(6,5,9,8,'c',2)
      line(13,14,16,17,'c',2)
      line(6,17,16,5,'a',2)
      if(lit)rect(6+Math.round(frame*1.5),17-Math.round(frame*1.7),2,2,'h')
      break
    case 'settings':
      for(let k=0;k<8;k++){
        const a=k*Math.PI/4
        const x=Math.round(9*Math.sin(a)),y=Math.round(9*Math.cos(a))
        bevel(10+x,10+y,4,4,1,'i','p','s')
      }
      bevel(3,3,18,18,9,'i','p','s')
      box(6,6,12,12,6,'d')
      bevel(8,8,8,8,4,'y','a','o')
      box(10,10,4,4,2,'n')
      break
    case 'heart':
      for(let y=0;y<17;y++){
        const x=y<3?[2,1,0][y]:Math.max(0,y-7)
        rect(2+x,4+y,20-2*x,1,y>13?'b':'r')
        if(y<3)rect(9+y,4+y,6-2*y,1,null)
        if(y>5&&y<15)rect(20-x,4+y,2,1,'b')
      }
      mask(7,8,'.111/11../1...','y')
      rect(16,5,3,1,'a')
      shine(19,5)
      break
    case 'musicBars':
      for(let i=0;i<4;i++){
        const x=2+i*5, wave=lit?Math.round(4*Math.sin((frame+i)*1.4)):0
        const y=Math.max(2,[11,3,8,5][i]+wave)
        rect(x,y,4,2,'i')
        rect(x,y+3,4,18-y,['l','t','y','r'][i])
        rect(x,18,4,3,['k','u','a','b'][i])
      }
      break
    case 'custom1': case 'custom2': case 'custom3':
      bevel(1,3,10,7,2,'y','a','o')
      bevel(1,6,22,15,3,'i','a','o')
      rect(3,8,18,1,'y')
      mask(12,14,digits[kind.at(-1)],'n')
      if(lit)rect(3+frame*2,7,4,2,'h')
      break
    case 'timer':
      bevel(3,4,18,19,9,'i','p','s')
      box(5,6,14,14,7,'d')
      rect(9,1,6,2,'a')
      rect(11,3,2,2,'i')
      line(18,5,19,6,'a',2)
      rect(11,8,2,6,'a')
      line(12,12,15,14,'a',2)
      rect(11,12,2,2,'i')
      break
    case 'frame':
      bevel(1,3,22,18,3,'i','v','f')
      box(4,6,16,12,1,'n')
      rect(6,8,12,8,'c')
      rect(8,10,8,4,null)
      rect(5,4,4,1,'i')
      break
  }
  return p.rows()
}
export const shortcutIcons=Object.fromEntries(kinds.map(kind=>[kind,shortcutRows(kind)]))
