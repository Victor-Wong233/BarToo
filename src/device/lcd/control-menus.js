// Full-screen control menus share the LCD glyphs and hit map with every host.
import { html } from './html.js'
import { Hit, Rect, Switch, Text, textInk } from './ui.js'
import { MenuArt, bluetoothAction, eqTone } from './menu-art.js'
import { tone } from '../lcd-theme.js'
import { textWidth } from '../lcd-text.js'
import { localizeDevice } from '../device-words.js'
import { deckFrames, deckOffset, dialRatio, eqOptions, knobLabels, knobTargets } from '../model.js'

const say=(s,key)=>localizeDevice(String(key),s.locale ?? 'zh-Hans')
const white='#fbf7ed', muted='#a9b3c1', background='#06070a', blue='#50aeff', mint='#59e1bc'
const unit=n=>Math.max(0,Math.min(1,n))
function mix(a,b,r) {
  return '#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-r)+parseInt(b.slice(i,i+2),16)*r).toString(16).padStart(2,'0')).join('')
}

// Use the smaller native strike only where necessary. Very long translated
// labels share the row vertically rather than clipping the trailing words.
function Label({x,y,value,width=140,anchor='middle',fill=white,lines=1,title=false}) {
  const size=title&&textWidth(value,'title')<=width?'title':textWidth(value)>width?'small':undefined
  const baseline=(str,cy)=>{
    const [top,bottom]=textInk(str,0,size)
    return Math.round(cy+.5-(top+bottom)/2)
  }
  const label=(str,cy)=>html`<${Text} value=${str} x=${x} y=${baseline(str,cy)} fill=${fill} anchor=${anchor} maxWidth=${width} size=${size}/>`
  if(lines===2 && size && textWidth(value,size)>width){
    const words=value.includes(' ')?value.split(' '):[...value], joiner=value.includes(' ')?' ':''
    let split=1,best=Infinity
    for(let i=1;i<words.length;i++){
      const w=Math.max(textWidth(words.slice(0,i).join(joiner),size),textWidth(words.slice(i).join(joiner),size))
      if(w<best){split=i;best=w}
    }
    return html`${label(words.slice(0,split).join(joiner),y-6)}${label(words.slice(split).join(joiner),y+6)}`
  }
  return label(value,y)
}
// Shared rail for the main settings and the scrollable photo preferences.
export const settingTextX=46
export function SettingArtwork({s,index,y,showArrow=true}) {
  const arrow=s.lcdTheme==='lime'?tone.muted:'#78818f'
  return html`<${MenuArt} kind="badge" x=${24} y=${y} index=${index}/>
    ${showArrow?html`<${MenuArt} kind="arrow" x=${141} y=${y} index=${1} color=${arrow}/>`:null}`
}
export function MenuHeader({s,title,backWidth=36,height=24,children}) {
  return html`<g data-sketch-region="header">
    <${Hit} attrs=${{'data-screen-back':'1'}} x=${0} y=${0} w=${backWidth} h=${height}>
      <${MenuArt} kind="arrow" x=${14} y=${13} index=${-1} color="#afb6c1"/>
    </${Hit}>
    ${children??html`<${Label} x=${80} y=${13} value=${say(s,title)} width=${106}/>`}
  </g>`
}

export function DeviceSettings({s,m}){
  const home=m.page==='settings',about=m.page==='about',clock=m.page==='clockSettings'
  const ink=s.lcdTheme==='lime'?tone.text:white
  const secondary=s.lcdTheme==='lime'?tone.muted:muted
  function row(label,i,y){
    const name=say(s,label)
    if(home||clock)return html`
      <${SettingArtwork} s=${s} index=${clock?[8,6,9][i]:i} y=${y}/>
      <${Label} x=${settingTextX} y=${y} anchor="start" fill=${ink} value=${name} width=${86} lines=${2}/>`
    if(about){
      if(i===2){
        const text=textWidth(name)>101?say(s,'恢复出厂（短）'):name
        const start=80-Math.round((Math.min(101,textWidth(text))+26)/2)
        return html`<${Rect} x=${12} y=${y-14} w=${136} h=${28} fill="#36181a" r=${8} data-reset-button="1"/>
          <${MenuArt} kind="warning" x=${start+10} y=${y}/>
          <${Label} x=${start+26} y=${y} anchor="start" fill="#ff796f" value=${text} width=${101}/>`
      }
      const value=m.controls[i].value,width=128-textWidth(value)
      const text=!i&&textWidth(name)>width?say(s,'固件版本（短）'):name
      return html`<g data-info=${i?'storage':'firmware'}>
        <${Label} x=${13} y=${y} anchor="start" fill=${secondary} value=${text} width=${width} lines=${2}/>
        <${Label} x=${147} y=${y} anchor="end" fill=${ink} value=${value} width=${82}/>
      </g>`
    }
    const disabled=m.controls[i].disabled
    const color=i?(disabled?'#8796a9':bluetoothAction):ink
    return html`<${Label} x=${14} y=${y} anchor="start" fill=${color} width=${i?103:94} lines=${2} value=${name}/>
      ${i===0?html`<${Switch} s=${s} index=${i} right=${147} cy=${y} on=${s.btAutoConnect}/>`:
        html`<${MenuArt} kind=${i===1?(disabled?'disconnected':'disconnect'):(disabled?'unpaired':'forget')} x=${136} y=${y} color=${color}/>`}`
  }
  return html`<g data-settings-page=${m.page} shape-rendering="crispEdges">
    <${Rect} x=${0} y=${0} w=${160} h=${128} fill=${background}/>
    ${home?null:html`<${MenuHeader} s=${s} title=${m.title}/>`}
    <g data-sketch-region="content">
    ${m.rows.map((label,i)=>{
      const h=home?42:34,top=(home?1:26)+i*h,y=top+h/2
      const inactive=about&&i!==2 || m.controls?.[i].disabled
      const body=html`<g pointer-events="none">${row(label,i,y)}
        ${i<2&&(!about||!i)?html`<rect x=${home||clock?46:13} y=${top+h-1} width=${home||clock?100:134} height="1" fill=${clock?'#242930':'#22272d'}/>`:null}
      </g>`
      return inactive?body:html`<${Hit} attrs=${{'data-action-row':String(i),'aria-label':say(s,label)}} x=${0} y=${top} w=${160} h=${h}>${body}</${Hit}>`
    })}
    </g></g>`
}

// Both arithmetic and navigation keys use a 12 px grid. The arrow tips
// are mirrored on the same two-pixel centre line as the minus and plus.
const minus='M-6 -1h12v2h-12z'
const chevron='M-4 -6h3v1h1v1h1v1h1v1h1v1h1v2h-1v1h-1v1H1v1H0v1h-1v1h-3v-1h1v-1h1v-1h1V2h1V1h1v-2H0v-1h-1v-1h-1v-1h-1v-1h-1Z'
const keyPaths={less:minus,more:'M-1 -6h2v5h5v2H1v5h-2V1h-5v-2h5Z',prev:chevron,next:chevron}
const releaseMs=160
// The track and all five pairs of keys share one centre line. Use the
// thumb's actual travel for both its paint position and pointer mapping.
const keyY=64, trackX=35, trackWidth=90, trackInset=5
const thumbStart=trackX+trackInset, thumbTravel=trackWidth-2*trackInset
const sliderTop=42, selectorTop=74, sideWidth=32, sideBottom=86
function SideKey({s,keyName,x,limit=false}){
  const held=s.deckKeyDown===keyName
  const elapsed=s.overlay.stepKey===keyName&&!s.deckKeyDown?s.now-s.overlay.at:Infinity
  const glow=held?1:unit((releaseMs-elapsed)/100)
  const y=keyY+(!s.reduceMotion&&(held||elapsed<60)?1:0)
  const ink=mix(limit?'#515b68':'#98a5b5','#fffaf3',glow)
  return html`<g data-deck-key=${keyName} data-key-pressed=${held?'1':undefined} transform=${'translate('+x+' '+y+')'}>
    <path fill=${ink} transform=${keyName==='prev'?'scale(-1 1)':undefined} d=${keyPaths[keyName]}/>
  </g>`
}

const lightAccents=['#ffaf4a','#66cbff','#ffae78','#b59aff']
const accent=(eq,i)=>eq?eqTone[i%eqTone.length][1]:lightAccents[i]
const brightnessLevel=(s,i)=>i?s.displayBrightness:Math.round(100*dialRatio(s,s.light))

function Brightness({s,i,fl}){
  const level=brightnessLevel(s,i)
  const min=i?10:0,fill=Math.round(thumbTravel*unit((level-min)/(100-min)))
  const color=lightAccents[i]
  return html`<g data-brightness-level=${level}>
    <${MenuArt} kind="brightness" x=${28} y=${0} index=${i} pulse=${fl} level=${level}/>
    <rect x=${trackX} y=${keyY-3} width=${trackWidth} height="6" rx="3" fill="#36404e"/>
    ${fill?html`<rect x=${trackX} y=${keyY-3} width=${fill+trackInset+3} height="6" rx="3" fill=${color}/>
      <rect x=${trackX+3} y=${keyY-3} width=${fill} height="1" fill=${mix(color,white,.32)}/>`:null}
    <${MenuArt} kind="thumb" x=${thumbStart+fill} y=${keyY}/>
  </g>`
}

function Page({s,i,eq,dx,t,fl}){
  const level=!eq&&i<2
  const name=eq?eqOptions(s)[i]:knobLabels[i]
  const index=eq?i:i===2?s.lightColor:s.lightEffect-1
  const artY=eq?13:i===2?13:14
  return html`<g data-deck-page=${eq?'eq-'+i:knobTargets[i]} data-page-x=${80+dx} transform=${'translate('+dx+' 0)'}>
    ${level?html`<${Brightness} s=${s} i=${i} fl=${fl}/>`:
      html`<${MenuArt} kind=${eq?'eq':i===2?'globe':'effect'} index=${index} x=${28} y=${artY} t=${t} pulse=${fl}/>`}
    <${Label} x=${80} y=${111} width=${146} title=${true} fill="#bec8d4" value=${say(s,name)}/>
  </g>`
}

// One compact selector. Map each tap to the nearest dot, with forgiving
// end stops. Its spacing and colour stay fixed while editing a light effect.
function Positions({s,eq}){
  const count=eq?eqOptions(s).length:knobTargets.length
  const pitch=Math.min(12,160/count)
  const edge=i=>Math.max(0,Math.min(160,Math.round(80+(i-count/2)*pitch)+(i===0?-16:i===count?16:0)))
  const selected=s.overlay.index
  return html`<g data-deck-position=${(selected+1)+'/'+count}>
    ${Array.from({length:count},(_,i)=>{
      const x=edge(i),center=Math.round(80+(i-(count-1)/2)*pitch)
      const active=i===selected,fill=active?mix(background,accent(eq,i),.76):'#4a515e'
      return html`<${Hit} attrs=${{'data-screen-command':'page:'+i,'aria-label':say(s,eq?eqOptions(s)[i]:knobLabels[i])}}
          x=${x} y=${selectorTop} w=${edge(i+1)-x} h=${34}>
        <g transform=${'translate('+center+' 89)'} pointer-events="none">
          ${active?null:html`<rect x="-1" y="-1" width="3" height="3" fill="#282d36"/>`}
          <path fill=${fill} d=${active?'M-2 -1h5v1h1v1H3v1h-5V1h-1V0h1Z':'M0 -1h1v1h1v1H1v1H0V1h-1V0h1Z'}/>
        </g>
      </${Hit}>`
    })}
  </g>`
}
function Input({s,t,fl,offset}){
  const current=s.overlay.index,travel=unit(current-offset)
  const extra=Math.round(6*Math.sin(Math.PI*travel))
  return html`<g data-source-selection=${s.source}>
    ${[0,1].map(k=>{
      const x=40+80*k,on=k===current,amount=k?travel:1-travel
      const linked=k?s.btConnected:s.usbReady
      const label=k?(linked?'蓝牙':'蓝牙未连接（短）'):(linked?'USB 音频（短）':'USB 未连接（短）')
      return html`<g data-source-item=${k?'BT':'USB'} data-connected=${String(linked)}>
        <${MenuArt} kind="source" x=${x-52} y=${15} t=${t} index=${k} pulse=${on&&linked?fl:0} dim=${.46*(1-amount)}/>
        <${Label} x=${x} y=${94} width=${70} lines=${2} fill=${mix('#a2adbc','#fffaf3',amount)} value=${say(s,label)}/>
      </g>`
    })}
    <rect x=${28+Math.round(80*travel)-extra} y="111" width=${24+2*extra} height="4" rx="2" fill=${mix(mint,blue,travel)}/>
  </g>`
}
// Side targets continue below the icon without covering the slider or the
// compact page selector. Even the five-position EQ strip starts at x=34.
function command(key,x,y,w,h,attrs={},sideX){
  return html`<${Hit} attrs=${{'data-screen-command':key,...attrs}} x=${x} y=${y} w=${w} h=${h}>
    ${sideX==null?null:html`<rect x=${sideX} y=${y+h} width=${sideWidth} height=${sideBottom-y-h} fill="transparent"/>`}
  </${Hit}>`
}
function DeckHits({s}){
  const o=s.overlay
  if(o.deck==='source')return html`${command('USB',0,0,80,128)}${command('BT',80,0,80,128)}`
  if(o.deck==='light'&&o.index<2)return html`
    ${command('less',0,0,80,sliderTop,{},0)}${command('more',80,0,80,sliderTop,{},160-sideWidth)}
    ${command('slider:'+o.index,sideWidth,sliderTop,160-2*sideWidth,selectorTop-sliderTop,
      {'data-slider-track':thumbStart+' '+(thumbTravel+1)})}`
  return html`${command('prev',0,0,36,selectorTop,{},0)}${command('middle',36,0,88,selectorTop)}${command('next',124,0,36,selectorTop,{},160-sideWidth)}`
}

function SideKeys({s,moving}){
  const {deck,index}=s.overlay,brightness=deck==='light'&&index<2
  const level=brightness?brightnessLevel(s,index):null
  return html`<g data-deck-keys="1">
    ${moving?html`<rect x="0" y="0" width="25" height="84" fill=${background}/>
      <rect x="135" y="0" width="25" height="84" fill=${background}/>`:null}
    <${SideKey} s=${s} keyName=${brightness?'less':'prev'} limit=${brightness&&level===(index?10:0)} x=${15}/>
    <${SideKey} s=${s} keyName=${brightness?'more':'next'} limit=${brightness&&level===100} x=${145}/>
  </g>`
}
export function Adjustment({s}){
  const o=s.overlay,eq=o.deck==='eq',source=o.deck==='source'
  const t=s.reduceMotion ? .49 : s.now/1000,fl=s.reduceMotion||(!o.changed&&(eq||source||o.index>1))?0:unit(1-(s.now-o.at)/560)
  const frames=source?[]:s.reduceMotion?[{index:o.index,x:0}]:deckFrames(o,s.now)
  return html`<g data-control-deck=${o.deck} data-knob-target=${o.deck==='light'?s.knobTarget:undefined} shape-rendering="crispEdges">
    <rect width="160" height="128" fill=${background}/>
    <g pointer-events="none" data-sketch-region="content">
      ${source?html`<${Input} s=${s} t=${t} fl=${fl} offset=${s.reduceMotion?0:deckOffset(o,s.now)}/>`:
        frames.map(({index,x})=>{
          const dx=Math.round(160*x)
          if(Math.abs(dx)>=160)return null
          return html`<${Page} s=${s} i=${index} eq=${eq} dx=${dx} t=${t} fl=${index===o.index?fl:0}/>`
        })}
      ${source?null:html`<${SideKeys} s=${s} moving=${frames.length>1}/>`}
    </g>
    ${source?null:html`<${Positions} s=${s} eq=${eq}/>`}
    <${DeckHits} s=${s}/>
  </g>`
}
