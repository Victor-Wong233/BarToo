// Each watch face and list thumbnail is drawn on an integer pixel grid.
import { html } from './html.js'
import { Text, textWidth } from './ui.js'
import { tone, lcdThemes, palette } from '../lcd-theme.js'
import { clockText, clockPeriod, dateText, installedFaces, temperatureText, volumeRatio } from '../model.js'
import { localizeDevice } from '../device-words.js'
import { painter } from './pixel-painter.js'
import { twilight, bezel, hands, calendarPlate, secondsTrack, consolePlate } from './watch-art.js'

const font = {
  0: ['01110','10001','10011','10101','11001','10001','01110'],
  1: ['00100','01100','00100','00100','00100','00100','01110'],
  2: ['01110','10001','00001','00010','00100','01000','11111'],
  3: ['11110','00001','00001','01110','00001','00001','11110'],
  4: ['00010','00110','01010','10010','11111','00010','00010'],
  5: ['11111','10000','11110','00001','00001','10001','01110'],
  6: ['00110','01000','10000','11110','10001','10001','01110'],
  7: ['11111','00001','00010','00100','01000','01000','01000'],
  8: ['01110','10001','10001','01110','10001','10001','01110'],
  9: ['01110','10001','10001','01111','00001','00010','01100'],
  ':': ['0','0','1','0','1','0','0']
}

// One dot of `size` px. From 4 px up the corners are cut so it reads round.
function dot(x, y, size) {
  if (size < 4) return 'M' + x + ' ' + y + 'h' + size + 'v' + size + 'h-' + size + 'z'
  const s = size - 2
  return 'M' + (x + 1) + ' ' + y + 'h' + s + 'v1h1v' + s + 'h-1v1h-' + s + 'v-1h-1v-' + s + 'h1z'
}

const pad = n => String(n).padStart(2, '0')

function faceParts(s) {
  const d = new Date(s.now + s.offsetMs)
  return {
    d, time: clockText(s), date: dateText(s), period: clockPeriod(s),
    week: new Intl.DateTimeFormat(s.locale || 'zh-Hans', {weekday: 'short'}).format(d),
    blink: d.getSeconds() % 2 === 0
  }
}

// The horizontal face has its own 7 × 12 LED strike. Columns below are 0–9.
// Each 3 px lamp sits on a 4 px pitch. Compile both paths once per digit.
export const digitalRows = [
  '0111110 0001100 0111110 1111110 0000110 1111111 0111110 1111111 0111110 0111110',
  '1111111 0011100 1111111 1111111 0001110 1111111 1111110 1111111 1111111 1111111',
  '1100011 0111100 1100011 0000011 0001110 1100000 1100000 0000011 1100011 1100011',
  '1100011 0101100 0000011 0000011 0011110 1100000 1100000 0000011 1100011 1100011',
  '1100011 0001100 0000011 0000011 0110110 1100000 1100000 0000110 1100011 1100011',
  '1100011 0001100 0000111 0011110 0110110 1111110 1111110 0000110 0111110 1111111',
  '1100011 0001100 0001110 0011110 1100110 1111111 1111111 0001100 0111110 0111111',
  '1100011 0001100 0011100 0000011 1111111 0000011 1100011 0001100 1100011 0000011',
  '1100011 0001100 0111000 0000011 1111111 0000011 1100011 0011000 1100011 0000011',
  '1100011 0001100 1110000 0000011 0000110 1100011 1100011 0011000 1100011 0000011',
  '1111111 0111110 1111111 1111111 0000110 1111111 1111111 0011000 1111111 0111111',
  '0111110 0111110 1111111 1111110 0000110 0111110 0111110 0011000 0111110 0111110'
].map(row => row.split(' '))

const digitalDigits = Array.from({length: 10}, (_, n) => {
  let lit = '', unlit = ''
  digitalRows.forEach((row, y) => {
    for (let x = 0; x < 7; x++) {
      const lamp = dot(x * 4, y * 4, 3)
      if (row[n][x] === '1') lit += lamp
      else unlit += lamp
    }
  })
  return {lit, unlit}
})

// Twelve groups of five seconds span the same 142 px as the time.
const secondTicks = Array.from({length: 60}, (_, i) => {
  const x = 9 + i * 2 + Math.floor(i / 5) * 2
  return 'M' + x + (i % 5 ? ' -1h1v2h-1z' : ' -2h1v5h-1z')
})

function digital(s, p) {
  const positions = [9, 42, 91, 124]
  const colon = 77
  const hour = lcdThemes[s.lcdTheme]?.watch ? palette.text : tone.text
  const elapsed = p.d.getSeconds() + 1
  return html`
    <${Text} x=${9} y=${27} value=${p.date}/>
    <${Text} x=${p.period ? 17 + textWidth(p.date) : 151} y=${27} value=${p.week} anchor=${p.period ? 'start' : 'end'} fill=${tone.muted}/>
    ${p.period ? html`<${Text} x=${151} y=${27} value=${p.period} fill=${tone.accent} anchor="end"/>` : null}
    <g data-dot-digits=${p.time} transform="translate(0 44)">
      <desc>${p.time}</desc>
      ${positions.map((x, i) => {
        const digit = digitalDigits[p.time[i < 2 ? i : i + 1]]
        return html`<g transform=${'translate(' + x + ' 0)'}>
          <path d=${digit.unlit} fill=${tone.dim}/>
          <path d=${digit.lit} fill=${i < 2 ? hour : tone.accent}/>
        </g>`
      })}
      <path d=${dot(colon, 10, 6) + dot(colon, 31, 6)} fill=${p.blink ? hour : tone.track}/>
    </g>
    <g data-second-ticks=${elapsed} transform="translate(0 109)">
      <path d=${secondTicks.slice(0, elapsed).join('')} fill=${tone.accent}/>
      ${elapsed<60?html`<path d=${secondTicks.slice(elapsed).join('')} fill=${tone.track}/>`:null}
    </g>`
}

// Compact solid figures have their own strike at 14, 21 and 28 px.
// The clock, date and countdown share the same stroke and keylines.
const strikes=new Map()
function figure(ch,scale) {
  const w=7*scale,h=12*scale,key=ch+'-'+scale
  if(strikes.has(key))return strikes.get(key)
  const {box,rect,line,rows}=painter(w,h)
  const t=2*scale-1,r=t+1,mid=Math.round((h-t)/2)
  const ring=(top,bottom)=>{
    box(0,top,w,bottom-top,r,'1')
    box(t,top+t,w-2*t,bottom-top-2*t,scale,null)
  }
  if(ch==='0')ring(0,h)
  if(ch==='1'){
    const stem=Math.ceil((w-t)/2)
    rect(stem,0,t,h,'1')
    line(scale-1,2*scale,stem,0,'1',t-1)
    rect(scale,h-t,w-2*scale,t,'1')
  }
  if(ch==='2'){
    box(0,0,w,5*scale,r,'1')
    box(t,t,w-t*2,5*scale,scale,null)
    rect(0,4*scale,w-t,2*scale,null)
    line(w-t,4*scale-1,0,h-t-scale,'1',t)
    rect(0,h-t-scale,t,scale,'1')
    rect(0,h-t,w,t,'1')
  }
  if(ch==='3'||ch==='8')ring(0,mid+t)
  if(ch==='3'||ch==='5'||ch==='8')ring(mid,h)
  if(ch==='3'){
    rect(0,3*scale,t+scale,6*scale,null)
    rect(2*scale,mid,w-4*scale,t,'1')
  }
  if(ch==='4'){
    const stem=w-t-scale
    line(stem,0,0,7*scale,'1',t)
    rect(stem,0,t,h,'1')
    rect(0,7*scale,w,t,'1')
  }
  if(ch==='5'){
    rect(0,0,w,t,'1')
    rect(0,0,t,mid+t,'1')
    rect(0,mid,w>>1,t,'1')
    rect(0,mid+t,t+scale,2*scale,null)
  }
  if(ch==='6'){
    box(0,0,w,6*scale,r,'1')
    box(t,t,w-t*2,mid,scale,null)
    rect(t,3*scale,w-t,4*scale,null)
    ring(mid,h)
    rect(0,4*scale,t,4*scale,'1')
  }
  if(ch==='7'){
    rect(0,0,w,t,'1')
    line(w-t,t,scale,h-t,'1',t)
  }
  const glyph=ch==='9'?[...figure('6',scale)].reverse().join(''):rows().join('/')
  strikes.set(key,glyph)
  return glyph
}

function numerals(text,cx,y,scale,ink,{blink=true,shade,secondInk=ink}={}) {
  const step=8*scale, mark=4*scale
  const width=[...text].reduce((n,c)=>n+(c===':'?mark:step),0)-scale
  const p=painter(width,12*scale+2)
  let x=0,color=ink
  for(const ch of text){
    if(ch===':'){
      for(const row of [3,8])p.box(x,row*scale,2*scale,2*scale,Math.floor(scale/2),blink?ink:'#475466')
      x+=mark
      color=secondInk
    }else{
      const glyph=figure(ch,scale),center=x+Math.floor(3.5*scale)
      if(shade)p.mask(center,6*scale+2,glyph,shade)
      p.mask(center,6*scale,glyph,color)
      x+=step
    }
  }
  return html`<g data-face-numerals=${text} transform=${'translate('+Math.round(cx-width/2)+' '+y+')'}><desc>${text}</desc>${p.paths()}</g>`
}

function Caption({value,y,ink,period,size}){
  const w=textWidth(value,size)+(period?8+textWidth(period,size):0)
  const x=Math.round(80-w/2)
  return html`<${Text} x=${x} y=${y} value=${value} size=${size} fill=${ink}/>
    ${period?html`<${Text} x=${x+w} y=${y} value=${period} size=${size} fill=${ink} anchor="end"/>`:null}`
}

function stacked(s,p) {
  return html`${twilight}
    ${numerals(p.time.slice(0,2),38,9,4,'#fff8e9',{shade:'#442e61'})}
    ${numerals(p.time.slice(3),38,69,4,'#ffb166',{shade:'#472545'})}
    <${Text} x=${117} y=${22} value=${p.week} fill="#fff2dd" anchor="middle" maxWidth=${s.muted?48:70}/>
    ${p.period?html`<${Text} x=${117} y=${36} value=${p.period} anchor="middle" fill="#ffe7ba" size="small" maxWidth=${64}/>`:null}`
}
function analog(s,p) {
  return html`${bezel}${hands(p.d)}
    <${Caption} value=${p.time} y=${123} ink="#ffda94" period=${p.period}/>`
}
function calendar(s,p) {
  return html`${calendarPlate}
    <${Text} x=${40} y=${31} value=${pad(p.d.getMonth()+1)} fill="#fff9f1" anchor="middle"/>
    ${numerals(pad(p.d.getDate()),40,49,3,'#19233a')}
    <${Text} x=${116} y=${32} value=${p.week} anchor="middle" fill="#ff9381" maxWidth=${70}/>
    ${numerals(p.time,116,47,2,'#fff7de',{blink:p.blink})}
    ${p.period?html`<${Text} x=${116} y=${90} value=${p.period} anchor="middle" fill="#b4c6df" maxWidth=${70} size="small"/>`:null}
    <${Text} x=${80} y=${121} value=${p.date} anchor="middle" fill="#c9d8ee" maxWidth=${120}/>`
}
function seconds(s,p) {
  const sec=p.d.getSeconds()
  return html`<g data-seconds-track=${sec}>${secondsTrack(sec)}</g>
    <${Caption} value=${p.date} y=${34} ink="#a9d3d5" period=${p.period} size="small"/>
    ${numerals(p.time,80,42,3,'#f0fffb',{blink:p.blink,secondInk:'#55efd2'})}
    <${Text} x=${80} y=${100} value=${pad(sec)} fill="#69f2db" anchor="middle"/>`
}
function status(s,p) {
  const degrees=temperatureText(s)
  const temp=s.weatherC==null?localizeDevice(degrees,s.locale):degrees
  const volume=volumeRatio(s)
  return html`<g data-status-volume=${s.volume}>${consolePlate(s,volume)}</g>
    <${Text} x=${9} y=${21} value=${p.date} fill="#bed0e1" maxWidth=${80}/>
    <${Text} x=${s.muted?141:151} y=${21} value=${temp} anchor="end" fill="#99dcff" maxWidth=${s.weatherC==null?60:34} size="small"/>
    ${numerals(p.time,80,p.period?30:35,3,'#eff6ff',{blink:p.blink,secondInk:'#ffb552'})}
    ${p.period?html`<${Text} x=${80} y=${79} value=${p.period} fill="#c7d3ea" anchor="middle" size="small" maxWidth=${66}/>`:null}
    <${Text} x=${31} y=${108} value=${s.source} fill="#e6f6ff" maxWidth=${28}/>
    <${Text} x=${69} y=${100} value="VOL" fill="#9fb4c9" size="small"/>
    <${Text} x=${143} y=${100} value=${String(s.volume)} anchor="end" fill="#fff9e8"/>`
}

const drawers = {digital, stacked, analog, calendar, seconds, status}
export function Clock({s}) {
  const face = installedFaces(s)[s.clockFace]?.id ?? 'digital'
  return html`<g data-watch-art=${face}>${(drawers[face] ?? digital)(s,faceParts(s))}</g>`
}

// 34 × 28 previews are authored at their final size; no fractional scaling.
const smallFaces=new Map()
function thumbnail(id) {
  const p=painter(34,28),{rect,box,disk,line}=p
  const white='#fff6e4', gold='#ffad54', mint='#50e8cc', graphite='#223144'
  box(0,0,34,28,4,'#070b11')
  function pair(value,x,y,ink){
    for(const c of value){
      font[c].forEach((row,j)=>[...row].forEach((v,i)=>{if(v==='1')rect(x+i,y+j,1,1,ink)}))
      x+=6
    }
  }
  function clock(ink,col){
    pair('10',4,10,ink)
    rect(16,12,1,1,ink);rect(16,14,1,1,ink)
    pair('08',19,10,col)
  }
  if(id==='stacked'){
    box(0,0,34,28,4,'#282651')
    rect(0,10,34,11,'#935194')
    disk(24,13,5,'#ffe38e')
    for(let x=0;x<34;x++){
      const y=12+Math.round(Math.min(Math.abs(15-x),Math.abs(32-x))*.7)
      rect(x,y,1,22-y,'#433475')
    }
    rect(0,18,34,7,'#121635')
    rect(20,18,10,1,'#fe8c71')
    rect(22,20,6,1,'#f59395')
    pair('10',3,4,white)
    pair('08',3,16,gold)
  }else if(id==='analog'){
    disk(17,13,12,'#718094');disk(17,13,11,'#0a1322')
    for(let j=0;j<12;j++)rect(17+9*Math.sin(j*Math.PI/6),13-9*Math.cos(j*Math.PI/6),1,1,j%3?white:gold)
    line(17,13,21,7,mint);line(16,12,12,10,white,2);line(17,13,13,20,coral)
    disk(17,13,1,gold)
  }else if(id==='calendar'){
    box(2,4,16,19,2,white)
    box(2,3,16,6,2,coral)
    rect(5,2,2,4,white);rect(13,2,2,4,white)
    pair('15',4,12,graphite)
    rect(21,8,8,1,coral)
    pair('08',20,12,white)
  }else if(id==='seconds'){
    box(1,1,32,26,7,'#0f242b')
    for(let i=0;i<30;i++){
      const a=i*Math.PI/15
      rect(16+14*Math.sin(a),13-11*Math.cos(a),2,2,i<19?mint:'#38556a')
    }
    clock(white,mint)
    rect(14,20,6,1,mint)
  }else if(id==='status'){
    rect(4,4,12,1,'#88a3bf')
    rect(25,4,5,1,'#83dfff')
    clock(white,gold)
    rect(4,20,6,4,'#64dcca')
    for(let i=0;i<9;i++)rect(13+i*2,20,1,4,i<6?mint:i===6?gold:graphite)
  }else{
    rect(4,5,9,1,'#abbbce');rect(26,5,4,1,'#718494')
    clock(white,gold)
    for(let i=0;i<13;i++)rect(4+2*i,22,1,1,i<8?gold:graphite)
  }
  return p.paths()
}
const coral='#ff6554'
export function FaceThumb({id,x,y}) {
  if(!smallFaces.has(id))smallFaces.set(id,thumbnail(id))
  const art=smallFaces.get(id)
  return html`<g data-face-thumbnail=${id} transform=${'translate('+x+' '+y+')'}>${art}
    <rect x=".5" y=".5" width="33" height="27" rx="4" stroke="#3a4354" fill="none"/></g>`
}
