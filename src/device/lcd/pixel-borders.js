import { html } from './html.js'
import { painter } from './pixel-painter.js'

// Paint one edge at its final resolution. The other edge reflects it, leaving
// the 128 px work (or the 40 px grey preview) completely untouched.
const tau = 2 * Math.PI
function blend(a, b, amount) {
  const channel = i => parseInt(a.slice(i,i+2),16) * (1-amount) + parseInt(b.slice(i,i+2),16) * amount
  return '#' + [1,3,5].map(i=>Math.round(channel(i)).toString(16).padStart(2,'0')).join('')
}

// The two soft pools of light take their colour from the current artwork.
function ambient({rect,w,h,hue}) {
  const tint = blend(hue,'#eeeaff',.12)
  const ramp = Array.from({length:32},(_,i)=>blend('#03050d',tint,i/34))
  for(let y=0;y<h;y++){
    const v = y/h, bloom = Math.exp(-70*(v-.27)**2) + .8*Math.exp(-52*(v-.8)**2)
    for(let x=0;x<w;x++){
      const u = (x+1)/w
      const light = 17*u**2 + 13*bloom*u
      rect(x,y,1,1,ramp[Math.round(light)])
    }
  }
  for(const [x,y] of [[.65,.18],[.4,.29],[.82,.37],[.72,.7],[.48,.84],[.82,.91]]){
    rect(Math.floor(w*x),Math.floor(h*y),1,1,blend(tint,'#ffffff',.28))
  }
}

// Cut-glass checkerboard with a fine rim and a white glint every fourth row.
function checker({rect,spark,small,h}) {
  const size = small?2:6, left = small?0:2
  for(let i=0;i<h/size;i++){
    const y=i*size
    for(let k=0;k<2;k++){
      const x=left+k*size, lit=(i+k)%2===0
      rect(x,y,size,size,lit?'#0673c9':'#102253')
      rect(x,y,size-1,size-1,lit?'#21d7ff':'#193c83')
      rect(x,y,size-1,1,lit?'#a1faff':'#335eb2')
      if(!small){
        rect(x,y+1,1,3,lit?'#74faff':'#2a4e9c')
        rect(x+1,y+1,1,1,lit?'#e6ffff':'#436bc5')
        rect(x+4,y+3,1,2,lit?'#1593df':'#18336f')
      }
    }
    if(!small && i%4===2)spark(left+size,y,2,'#f5ffff')
  }
}

// Parallel neon tubes take a pair of doglegs. The highlights travel in
// opposite directions with a slower, shared breathing cycle.
function neon({rect,h,small,phase}) {
  const glow = .34+.08*Math.sin(phase*tau)
  const tubes = ['#ff2fbd','#13eaff'].map((ink,i)=>({
    ink, core:blend(ink,'#ffffff',.57), halo:blend('#150b30',ink,glow),
    edge:blend('#100921',ink,.15), head:(i?1.35-phase:phase+.16)%1
  }))
  for(let y=0;y<h;y++){
    const edge=Math.min(y,h-1-y)
    const bend=small?0:Math.min(2,Math.max(0,edge-12),Math.max(0,48-edge))
    tubes.forEach(({ink,halo,edge:rim,core,head},i)=>{
      const x=small?1+2*i:3+7*i+bend
      const distance=Math.abs(y/h-head)
      const shine=Math.min(distance,1-distance)
      if(!small){
        rect(x-3,y,7,1,rim)
        rect(x-2,y,5,1,halo)
        rect(x-1,y,3,1,shine<.055?core:ink)
      }
      rect(x,y,1,1,shine<.027?'#ffffff':small?ink:core)
    })
  }
}

// Phosphor scanlines with a bright moving front and a decaying trail.
function scan({rect,h,w,small,phase}) {
  const beam = 2*Math.floor(((phase+.35)%1)*h/2)
  for(let y=0;y<h;y+=2){
    const age=(beam-y+h)%h
    const glow=Math.max(0,1-age/(h*.25))**2
    rect(0,y,w,1,blend('#15584d','#31ff9e',glow))
    rect(1,y,w-2,1,blend('#249568','#77ffc4',glow))
    if(!small && y%8===0)rect(0,y,3,1,'#69efaf')
    if(age===0){
      rect(0,y,w,1,'#c2ffdc')
      rect(0,y+1,w,1,'#35e391')
    }
  }
}

// A diagonal band of light runs continuously through a closed colour ramp.
const spectrum = ['#ff4a6d','#ffaa4d','#66f7a4','#1edfee','#357aff','#8946ff','#f049ce']
const ribbon = spectrum.flatMap((color,i)=>[0,.25,.5,.75].map(t=>{
  const body=blend(color,spectrum[(i+1)%spectrum.length],t)
  return [blend('#070a1c',body,.32),blend('#070a1c',body,.67),body,blend(body,'#ffffff',.38)]
}))
function flow({rect,w,h,small,phase}) {
  const shades=small?[0,1,2,3,1]:[0,0,1,1,2,2,2,2,2,2,3,3,2,1,1,0]
  for(let y=0;y<h;y++){
    for(let x=0;x<w;x++){
      const v=(y/h+.12*x/w+1-phase)%1
      const ramp=ribbon[Math.floor(v*ribbon.length)]
      rect(x,y,1,1,ramp[shades[x]])
    }
  }
}

// A staggered terracotta wall. Each lintel has a sunlit lip, one recessed
// side and a few chips. The darker joints are one pixel wide at both sizes.
function bricks({rect,small,w,h}) {
  const width=small?4:10, height=small?3:7
  const clay=['#d55331','#f67739','#e85f2c','#bf412b','#ef783d']
  for(let row=0;row<h/height;row++){
    const y=row*height
    for(let x=-(row%2)*width/2,col=0;x<w;x+=width,col++){
      const seed=(row*7+col*3)%clay.length
      rect(x,y,width-1,height-1,small?clay[seed]:'#842338')
      rect(x,y,width-1,1,'#ffb962')
      if(!small){
        rect(x,y+1,width-2,height-3,clay[seed])
        rect(x,y,1,height-2,'#ff9252')
        rect(x+1,y,seed%3+2,1,'#ffe093')
        rect(x+2+seed,y+3,2,1,'#a8372b')
      }
    }
  }
}

// Horizontal LED stacks with independently delayed peak indicators.
function levels({rect,small,h,phase}) {
  const step=small?4:8, cells=5
  const palette=['#13bdb0','#32ed99','#c3ee4b','#ffb82e','#ff575a']
  for(let i=0;i<h/step;i++){
    const y=i*step+1
    const count=t=>Math.round(3+1.3*Math.sin(t*tau*2+i*.76)+.7*Math.sin(t*tau*5-i*1.43))
    const n=count(phase), peak=Math.max(n,count(phase-.055))
    for(let k=0;k<cells;k++){
      const x=small?k:1+3*k, color=palette[k]
      const ink=k<n?color:'#14262c'
      rect(x,y,small?1:2,step-2,ink)
      if(!small && k<n)rect(x,y,2,1,blend(color,'#ffffff',.6))
      if(k===peak-1 && peak>n)rect(x,y,1,step-2,'#fff9c4')
    }
  }
}

// IDs and order match model.borderNames. Animated borders repeat every
// four seconds, with an integer phase step per 100 ms display tick.
const styles = [null,ambient,checker,neon,scan,flow,bricks,levels]
export function PixelBorder({mode,hue='#ffae64',t=0,small=false}) {
  const draw=styles[mode]
  if(!draw)return null
  const w=small?5:16, h=small?40:128
  const p=painter(w,h), id='pixel-edge-'+(small?'preview-':'')+mode
  const phase=(Math.floor(t/100)%40+40)%40/40
  draw({...p,w,h,hue,phase,small})
  return html`<g shape-rendering="crispEdges" pointer-events="none">
    <g id=${id}>${p.paths()}</g>
    <use href=${'#'+id} transform=${'matrix(-1 0 0 1 '+(h+2*w)+' 0)'}/>
  </g>`
}
