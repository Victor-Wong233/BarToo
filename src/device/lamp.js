import { available, dialRatio, eqOptions, hueColor, lampColor, volumeRatio } from './model.js'
import { pixelLevels } from './lcd/pixel-eq.js'

const tau=2*Math.PI
const wave=x=>.5+.5*Math.cos(tau*x)
const dim=(color,amount)=>'color-mix(in srgb, '+color+' '+Math.round(amount*100)+'%, #11151b)'
const off='#454a50'
const range=(size,map)=>Array.from({length:size},(_,i)=>map(i))
const levelColors=(size,level,on)=>range(size,i=>i<Math.round(size*level)?on(i):off)

// Sample the same light field for the enclosure, the control ring and mobile.
// The beat uses the existing 16-band feed, including its silent / demo paths.
export function lampFrame(s,now){
  const color=lampColor(s),mode=s.lightMode
  if(!mode)return [color]
  const t=now/(4400-s.lightSpeed*800)
  const spectrum=mode===8?pixelLevels(s,available(s),volumeRatio(s)):null
  return range(20,i=>{
    const x=i/20
    switch(mode){
      case 1:return dim(color,.28+.72*wave(t/2))
      case 2:return hueColor((t*90)%360)
      case 3:{
        const trail=((t%1)-x+1)%1
        return dim(hueColor(202+105*trail),.15+.85*Math.exp(-7*trail))
      }
      case 4:return dim('#3edffc',.22+.78*wave(2*x-t))
      case 5:return hueColor((x+1-t%1)*360)
      case 6:return dim('#ffe4a7',.19+.81*wave(i*.617+t*(1+i%5*.16))**8)
      case 7:return dim(color,.15+.85*wave(4*x-3*t)**3)
      case 8:return dim(hueColor(170+156*x),.13+.87*spectrum[Math.round(i*15/19)])
    }
  })
}

export function lightRing(s,target,frame) {
  if(target==='eq'){
    return range(eqOptions(s).length,i=>i===s.preset?'#6becdf':off)
  }
  const model=s.rules?.model
  const step=model?.lightStep??10
  if(target==='screen')return levelColors(Math.ceil(100/step),s.displayBrightness/100,()=>'#66cbff')
  const level=s.lightOn?dialRatio(s,s.light):0
  const color=i=>frame[Math.floor(i*frame.length/size)]
  const size=target==='strip'?Math.ceil(((model?.rangeMax??100)-(model?.rangeMin??0))/step):20
  if(target==='strip')return levelColors(size,level,color)
  return range(size,i=>level?dim(color(i),level):off)
}
