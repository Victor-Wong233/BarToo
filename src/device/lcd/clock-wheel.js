// module.clock and settings.time share the 7 × 12 watch face strike.
// The larger 12 × 20 strike keeps even the narrow “1” on the same baseline.
import { html } from './html.js'
import { Hit, Text, textInk } from './ui.js'
import { digitalRows } from './faces.js'
import { localizeDevice } from '../device-words.js'
import { wheelY, wheelPitch, bandRadius, clockFields, wheelNumber } from '../clock-wheel.js'

const primary = [
  '000111111000 000001110000 000111111000 000111111000 000000011100 111111111111 000111111000 111111111111 000111111000 000111111000',
  '011111111110 000011110000 011111111110 011111111110 000000011100 111111111111 011111111110 111111111111 011111111110 011111111110',
  '011111111110 000111110000 011111111110 011111111110 000000111100 111111111111 011111111110 111111111111 011111111110 011111111110',
  '111100001111 001111110000 111100001111 111100001111 000000111100 111000000000 111100001111 000000000111 111100001111 111100001111',
  '111000000111 011111110000 111000000111 111000000111 000001111100 111000000000 111000000111 000000000111 111000000111 111000000111',
  '111000000111 011101110000 111000000111 111000000111 000011111100 111000000000 111000000111 000000000111 111000000111 111000000111',
  '111000000111 011001110000 111000000111 000000000111 000011111100 111000000000 111000000000 000000001110 111000000111 111000000111',
  '111000000111 010001110000 000000001111 000000001111 000111011100 111000000000 111000000000 000000001110 111100001111 111000000111',
  '111000000111 000001110000 000000011110 000011111110 001110011100 111111111000 111111111000 000000011100 011111111110 111100001111',
  '111000000111 000001110000 000000111110 000011111110 001110011100 111111111110 111111111110 000000011100 011111111110 011111111111',
  '111000000111 000001110000 000001111000 000011111110 011100011100 111111111110 111111111110 000000111000 011111111110 011111111111',
  '111000000111 000001110000 000011110000 000000001111 111111111111 111100001111 111100001111 000000111000 111100001111 000111111111',
  '111000000111 000001110000 000111100000 000000000111 111111111111 000000000111 111000000111 000001110000 111000000111 000000000111',
  '111000000111 000001110000 001111000000 000000000111 111111111111 000000000111 111000000111 000001110000 111000000111 000000000111',
  '111000000111 000001110000 011110000000 111000000111 000000011100 111000000111 111000000111 000011100000 111000000111 111000000111',
  '111000000111 000001110000 111100000000 111000000111 000000011100 111000000111 111000000111 000011100000 111000000111 111000000111',
  '111100001111 000001110000 111100000000 111100001111 000000011100 111100001111 111100001111 000011100000 111100001111 111100001111',
  '011111111110 011111111111 111111111111 011111111110 000000011100 011111111110 011111111110 000111000000 011111111110 011111111110',
  '011111111110 011111111111 111111111111 011111111110 000000011100 011111111110 011111111110 000111000000 011111111110 011111111110',
  '000111111000 011111111111 111111111111 000111111000 000000011100 000111111000 000111111000 001110000000 000111111000 000111111000',
].map(line => line.split(' '))
const adjacent = digitalRows.filter((_, row) => row !== 3 && row !== 8)

// The short Chinese captions are drawn at 10 px, matching the small Latin
// strike. Other scripts retain their native font and regional glyph forms.
const micro = {
   '小':['....1....','....1....','....1....','..1.1.1..','..1.1..1.','.1..1..1.','.1..1...1','1...1...1','....1....','..11.....'],
   '时':['.......1..','111....1..','1.1.111111','1.1....1..','111.1..1..','1.1..1.1..','1.1....1..','1.1....1..','111....1..','.....111..'],
   '分':['...1..1...','..1....1..','..1....1..','.1......1.','1.111111.1','...1...1..','...1...1..','..1....1..','..1....1..','.1...11...'],
   '钟':['.1....1...','.111..1...','1...11111.','111.1.1.1.','.1..1.1.1.','111.1.1.1.','.1..11111.','.1.1..1...','.11...1...','.1....1...'],
   '月':['.1111111.','.1.....1.','.1.....1.','.1111111.','.1.....1.','.1.....1.','.1111111.','.1.....1.','.1.....1.','1....111.'],
   '日':['1111111','1.....1','1.....1','1.....1','1111111','1.....1','1.....1','1.....1','1.....1','1111111']
 }

function outline(rows) {
  return rows.map((row, y) => [...row.matchAll(/1+/g)].map(run =>
    'M' + run.index + ' ' + y + 'h' + run[0].length + 'v1h-' + run[0].length + 'z').join('')).join('')
}

const digits = [primary, adjacent].map(rows =>
  Array.from({length:10}, (_, i) => outline(rows.map(row => row[i]))))

function Caption({label, x, active}) {
  const color = active ? '#ffc47f' : '#a6b1c2'
  if ([...label].every(c => micro[c])) {
    const rows = micro[label[0]].map((_, y) => [...label].map(c => micro[c][y]).join('.'))
    const left = x - Math.floor(rows[0].length / 2)
    return html`<g transform=${'translate('+left+' 111)'}><desc>${label}</desc><path fill=${color} d=${outline(rows)}/></g>`
  }
  const [top, bottom] = textInk(label, 0, 'small')
  return html`<${Text} x=${x} y=${116-Math.round((top+bottom)/2)} anchor="middle"
    fill=${color} value=${label} size="small" maxWidth=${60}/>`
}

const smooth = n => {
  const t = Math.max(0, Math.min(1, n))
  return t*t*(3-2*t)
}
function mix(a,b,t) {
  return '#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('')
}

function Pair({value, x, distance, active}) {
  const delta = Math.abs(distance)
  if (delta >= 1.27) return null
  const y = wheelY + Math.round(wheelPitch*distance)
  const strength = 1 - smooth((delta-.03)/.94)
  const color = mix(mix('#6c798a',active?'#ffb358':'#fffaf1',strength),'#06070a',smooth((delta-1)/.265))
  const small = delta >= .96, strike = digits[small ? 1 : 0]
  const w = 16 + Math.round(12*strength), h = 10 + Math.round(10*strength)
  const pos = 'translate('+(x-Math.floor(w/2))+' '+(y-Math.floor(h/2))+')'
  const scale = small || delta <= .05 ? '' : ' scale('+(w/28)+' '+(h/20)+')'
  return html`<g transform=${pos+scale} fill=${color}>
    <path d=${strike[Math.floor(value/10)]}/>
    <path transform=${small?'translate(9 0)':'translate(16 0)'} d=${strike[value%10]}/>
  </g>`
}

function Column({fields, label, column, motion}) {
  const x = column ? 112 : 48, active = motion?.column === column
  const offset = active ? motion.offset : 0
  const selected = String(fields.values[column]).padStart(2,'0')
  return html`<g data-clock-column=${column} data-value=${selected}>
    <desc>${selected}</desc>
    ${[-1,0,1].map(index=>{
      const step = Math.round(offset) + index
      return html`<${Pair} x=${x} distance=${step-offset} value=${wheelNumber(fields,column,step)} active=${active}/>`
    })}
    <${Caption} label=${label} x=${x} active=${active}/>
    <rect x=${column?81:2} y="14" width="77" height="96" fill="transparent"/>
  </g>`
}

export function ClockWheel({s, page}) {
  const time = page === 'timeWheel', fields = clockFields(s, page)
  const units = time ? ['小时','分钟'] : ['月','日']
  return html`<g data-clock-wheel=${page} shape-rendering="crispEdges">
    <rect width="160" height="128" fill="#06070a"/>
    <g data-sketch-region="content">
      <rect x="12" y=${wheelY-bandRadius} width="136" height=${2*bandRadius} rx="9" fill="#161b22"/>
      <g fill="#ffb262">
        ${time?html`<rect x="78" y="57" width="4" height="4" rx="1"/><rect x="78" y="67" width="4" height="4" rx="1"/>`:
          Array.from({length:7},(_,i)=>html`<rect x=${82-i} y=${57+2*i} width="2" height="2"/>`)}
      </g>
      ${units.map((unit,column)=>html`<${Column} fields=${fields} column=${column} motion=${s.wheelMotion}
        label=${localizeDevice(unit,s.locale)}/>`)}
    </g>
    <${Hit} attrs=${{'data-screen-back':'1'}} x=${0} y=${0} w=${36} h=${24}>
      <path fill="#a8b2bf" d="M16 7h3l-5 5 5 5h-3l-5-5z"/>
    </${Hit}>
  </g>`
}
