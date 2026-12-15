// Three visual treatments of the same low-to-high audio bands. Pixel EQ is
// a display category and never changes the audio processor's preset.
const bands=16
const palettes=[
  ['#113957','#1f82ae','#15c8c2','#4df1b7','#b3fc78','#ffe16a','#ff8355','#ff5071'],
  ['#5a2142','#8f274e','#df3666','#ff5361','#ff834b','#ffb467','#ffde8b','#fff1be'],
  ['#372168','#6536cf','#9c68ff','#db77fd','#ff84d3','#ffb2d4','#82edff','#d6ffff']
]
export function pixelLevels(s,connected,volume) {
  const active=connected && s.playing && !s.muted && volume>0
  const t=(s.progress+s.mediaRemainder/1000)*(1.7+s.trackIndex*.12)
  return Array.from({length:bands},(_,i)=>{
    if(!active)return 0
    if(s.pixelSpectrum)return s.pixelSpectrum[i]*volume
    // Local simulator fallback only. A silent external spectrum stays silent.
    const kick=Math.pow(Math.max(0,Math.cos(2*Math.PI*t)),4)
    const synth=.39+.18*Math.cos(i*.66-t*3)+.13*Math.sin(i*1.85+t*6)+.10*Math.cos(i*.34+t*11)
    return volume*Math.min(1,Math.max(.05,synth+kick*(.38-i*.018)))
  })
}
export function eqPaths(mode,levels) {
  const palette=palettes[mode], paths=new Map()
  function tile(x,y,w,h,c){
    const color=typeof c==='number'?palette[c]:c
    const d='M'+Math.round(x)+' '+Math.round(y)+'h'+w+'v'+h+'h-'+w+'z'
    paths.set(color,(paths.get(color)||'')+d)
  }
  tile(16,0,128,128,['#040f19','#180b18','#0e0b25'][mode])
  if(mode===0){
    levels.forEach((level,i)=>{
      const x=17+i*8, n=Math.round(level*21)
      for(let j=0;j<22;j++)tile(x,103-j*4,6,3,j<n?Math.min(7,1+Math.floor(j/3)):'#0b2030')
      tile(x,102-n*4,6,2,n?7:0)
      for(let j=0;j<Math.min(4,Math.ceil(n/4));j++)tile(x,111+j*4,6,2,j===0?0:'#0b2030')
    })
  }else if(mode===1){
    levels.forEach((level,i)=>{
      const n=Math.round(level*14)
      for(let j=0;j<=n;j++){
        const c=n===0?0:Math.max(1,7-Math.floor(j/2))
        tile(17+i*8,60-j*4,6,3,c)
        tile(17+i*8,65+j*4,6,3,c)
      }
    })
  }else{
    for(let i=0;i<32;i++){
      const angle=Math.PI*i/16,n=Math.round(levels[i<16?i:31-i]*8)
      for(let j=0;j<=n;j++){
        const r=21+5*j
        tile(78+Math.sin(angle)*r,62-Math.cos(angle)*r,4,4,n?Math.min(7,j+1):0)
      }
    }
    const beat=Math.round(3+levels[0]*6)
    for(let y=-beat;y<=beat;y+=2){
      const w=beat-Math.abs(y)+1
      tile(80-w,63+y,2*w,2,levels[0]?6:0)
    }
  }
  return [...paths]
}
