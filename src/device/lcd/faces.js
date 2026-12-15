// The default face uses a 7 × 12 LED matrix, the smaller layouts use 5 × 7.
// The colon blinks with the seconds.
import { html } from './html.js'
import { Rect, Line, Text, textWidth } from './ui.js'
import { tone, moduleHue, metrics, lcdThemes, palette } from '../lcd-theme.js'
import { clockText, clockPeriod, dateText, faceList, temperatureText } from '../model.js'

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

export function dotWidth(text, pitch, gap = pitch - 1) {
  let width = 0
  for (const ch of String(text)) width += (ch === ':' ? pitch - 1 : 5 * pitch - 1) + gap
  return width - gap
}

/** Dot-matrix numerals. `colon` false leaves the colon dots unlit. */
export function DotDigits({x, y, text, pitch = 6, gap = pitch - 1, color = tone.accent, colon = true, grid = pitch > 4}) {
  let lit = '', unlit = '', pen = x
  const size = pitch - 1
  for (const ch of String(text)) {
    const rows = font[ch]
    if (!rows) continue
    for (let r = 0; r < 7; r++) for (let c = 0; c < rows[r].length; c++) {
      const on = rows[r][c] === '1' && (ch !== ':' || colon)
      const d = dot(pen + c * pitch, y + r * pitch, size)
      if (on) lit += d
      else if (ch !== ':' && grid) unlit += d
    }
    pen += (ch === ':' ? pitch - 1 : 5 * pitch - 1) + gap
  }
  return html`<g data-dot-digits=${text}><desc>${text}</desc>
    ${unlit ? html`<path d=${unlit} fill=${tone.dim}/>` : null}
    <path d=${lit} fill=${color}/>
  </g>`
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
const digitalRows = [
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
      <path d=${secondTicks.slice(elapsed).join('')} fill=${tone.track}/>
    </g>`
}

function stacked(s, p) {
  return html`
    <${DotDigits} x=${10} y=${14} text=${p.time.slice(0, 2)} pitch=${6}/>
    <${Rect} x=${79} y=${14} w=${1} h=${100} fill=${tone.line}/>
    <${Text} x=${88} y=${30} value=${p.week} fill=${tone.muted} maxWidth=${s.muted ? 40 : 64} size="small"/>
    <${DotDigits} x=${87} y=${70} text=${p.time.slice(3)} pitch=${6} color=${tone.text}/>
    <${Rect} x=${10} y=${70} w=${12} h=${2} fill=${moduleHue.clock} r=${1}/>
    ${p.period ? html`<${Text} x=${10} y=${100} value=${p.period} fill=${tone.muted} maxWidth=${62} size="small"/>` : null}`
}

function analog(s, p) {
  const cx = 80, cy = 54, ticks = []
  for (let k = 0; k < 60; k++) if (k % 5) {
    const a = k / 30 * Math.PI
    ticks.push(html`<${Rect} x=${Math.round(cx + Math.sin(a) * 42)} y=${Math.round(cy - Math.cos(a) * 42)} w=${1} h=${1} fill=${tone.line}/>`)
  }
  for (let k = 0; k < 12; k++) {
    const a = k / 6 * Math.PI, x = Math.round(cx + Math.sin(a) * 42), y = Math.round(cy - Math.cos(a) * 42)
    ticks.push(html`<${Rect} x=${x - (k % 3 ? 1 : 2)} y=${y - (k % 3 ? 1 : 2)} w=${k % 3 ? 2 : 4} h=${k % 3 ? 2 : 4} fill=${k % 3 ? tone.track : tone.text} r=${k % 3 ? 0 : 1}/>`)
  }
  const hand = (angle, length, color, width) =>
    html`<${Line} x1=${cx} y1=${cy} x2=${cx + Math.sin(angle) * length} y2=${cy - Math.cos(angle) * length} color=${color} width=${width}/>`
  const sec = p.d.getSeconds() * Math.PI / 30
  return html`
    ${ticks}
    ${hand((p.d.getHours() % 12 + p.d.getMinutes() / 60) * Math.PI / 6, 22, tone.text, 4)}
    ${hand(p.d.getMinutes() * Math.PI / 30, 34, tone.accent, 2)}
    <${Rect} x=${Math.round(cx + Math.sin(sec) * 36) - 1} y=${Math.round(cy - Math.cos(sec) * 36) - 1} w=${3} h=${3} fill=${moduleHue.clock} r=${1}/>
    <${Rect} x=${cx - 3} y=${cy - 3} w=${6} h=${6} fill=${tone.accent} r=${3}/>
    ${p.period ? html`<${Text} x=${78} y=${120} value=${p.time} anchor="end" size="small"/><${Text} x=${84} y=${120} value=${p.period} fill=${tone.muted} maxWidth=${70} size="small"/>` :
      html`<${Text} x=${80} y=${120} value=${p.time} anchor="middle" size="small"/>`}`
}

function calendar(s, p) {
  const day = pad(p.d.getDate()), time = p.time
  return html`
    <${Rect} x=${8} y=${8} w=${64} h=${20} fill=${moduleHue.clock} r=${metrics.radius}/>
    <${Rect} x=${8} y=${22} w=${64} h=${6} fill=${moduleHue.clock}/>
    <${Text} x=${40} y=${23} value=${String(p.d.getMonth() + 1)} fill=${tone.ink} anchor="middle" maxWidth=${56} size="small"/>
    <${Rect} x=${8} y=${28} w=${64} h=${70} fill=${tone.surface} r=${metrics.radius}/>
    <${Rect} x=${8} y=${28} w=${64} h=${6} fill=${tone.surface}/>
    <${DotDigits} x=${40 - Math.round(dotWidth(day, 5) / 2)} y=${46} text=${day} pitch=${5} color=${tone.text} grid=${false}/>
    <${Text} x=${82} y=${36} value=${p.week} fill=${tone.muted} maxWidth=${s.muted ? 48 : 72} size="small"/>
    <${DotDigits} x=${82} y=${50} text=${time} pitch=${3} gap=${2} colon=${p.blink}/>
    ${p.period ? html`<${Text} x=${82} y=${92} value=${p.period} fill=${tone.muted} maxWidth=${70} size="small"/>` : null}
    <${Text} x=${8} y=${120} value=${p.date} maxWidth=${144} size="small"/>`
}

function seconds(s, p) {
  const sec = p.d.getSeconds(), dots = []
  for (let i = 0; i < 60; i++)
    dots.push(html`<${Rect} x=${6 + (i % 30) * 5} y=${98 + Math.floor(i / 30) * 7} w=${3} h=${4} fill=${i < sec ? tone.accent : i === sec ? moduleHue.clock : tone.line} r=${1}/>`)
  return html`
    <${Text} x=${8} y=${24} value=${p.date} fill=${tone.muted} maxWidth=${s.muted ? 116 : 144} size="small"/>
    <${DotDigits} x=${8} y=${40} text=${p.time} pitch=${5} gap=${4}/>
    <${Text} x=${152} y=${74} value=${pad(sec)} fill=${moduleHue.clock} anchor="end" maxWidth=${24} size="small"/>
    ${p.period ? html`<${Text} x=${152} y=${54} value=${p.period} fill=${tone.muted} anchor="end" maxWidth=${26} size="small"/>` : null}
    ${dots}`
}

function status(s, p) {
  const width = dotWidth(p.time, 5, 4), x = Math.round((160 - width) / 2)
  const volume = Math.max(0, Math.min(1, s.volume / 100))
  return html`
    <${Text} x=${8} y=${22} value=${p.date} fill=${tone.muted} maxWidth=${76} size="small"/>
    <${Text} x=${88} y=${22} value=${temperatureText(s)} maxWidth=${s.muted ? 44 : 64} size="small"/>
    <${DotDigits} x=${x} y=${34} text=${p.time} pitch=${5} gap=${4}/>
    ${p.period ? html`<${Text} x=${152} y=${86} value=${p.period} fill=${tone.muted} anchor="end" maxWidth=${40} size="small"/>` : null}
    <${Rect} x=${8} y=${92} w=${144} h=${1} fill=${tone.line}/>
    <${Text} x=${8} y=${114} value=${s.source} maxWidth=${48} size="small"/>
    <${Text} x=${62} y=${114} value=${'VOL ' + s.volume} fill=${tone.muted} maxWidth=${56} size="small"/>
    <${Rect} x=${120} y=${107} w=${32} h=${3} fill=${tone.track} r=${1}/>
    <${Rect} x=${120} y=${107} w=${Math.round(32 * volume)} h=${3} fill=${tone.accent} r=${1}/>`
}

const drawers = {digital, stacked, analog, calendar, seconds, status}

export function Clock({s}) {
  const face = faceList(s)[s.clockFace]?.id ?? 'digital'
  return (drawers[face] ?? digital)(s, faceParts(s))
}

// A 1 px strike keeps the sample time legible in the 34 × 28 preview.
const digitalSample = [...'10:08'].map((digit, i) => {
  let path = ''
  font[digit].forEach((row, y) => {
    for (let x = 0; x < row.length; x++)
      if (row[x] === '1') path += dot([4, 10, 17, 19, 25][i] + x, 10 + y, 1)
  })
  return path
})

/** 34 × 28 preview used in the face list. */
export function FaceThumb({id, x, y}) {
  const bar = (a, b, w, h, c = tone.accent) => html`<${Rect} x=${x + a} y=${y + b} w=${w} h=${h} fill=${c} r=${1}/>`
  let ink = null
  if (id === 'digital') ink = html`
    ${bar(4, 5, 9, 1, tone.muted)}${bar(26, 5, 4, 1, tone.muted)}
    <g transform=${'translate(' + x + ' ' + y + ')'}>
      ${digitalSample.map((d, i) => html`<path d=${d} fill=${i < 3 ? palette.text : tone.accent}/>`)}
    </g>
    ${bar(4, 22, 16, 1)}${bar(21, 22, 9, 1, tone.track)}`
  if (id === 'stacked') ink = html`${bar(5, 5, 10, 7)}${bar(19, 16, 10, 7, tone.text)}${bar(16, 4, 1, 20, tone.track)}`
  if (id === 'analog') ink = html`<circle cx=${x + 17} cy=${y + 14} r="10" fill="none" stroke=${tone.track}/><${Line} x1=${x + 17} y1=${y + 14} x2=${x + 21} y2=${y + 8} color=${tone.accent} width=${2}/><${Line} x1=${x + 17} y1=${y + 14} x2=${x + 11} y2=${y + 12} color=${tone.text} width=${2}/>`
  if (id === 'calendar') ink = html`${bar(5, 4, 24, 5, moduleHue.clock)}${bar(5, 11, 24, 13, tone.surface)}${bar(12, 14, 10, 7, tone.text)}`
  if (id === 'seconds') ink = html`${bar(5, 7, 20, 8)}${bar(5, 19, 24, 2, tone.line)}${bar(5, 19, 12, 2)}`
  if (id === 'status') ink = html`${bar(5, 5, 22, 8)}${bar(5, 18, 9, 4, tone.muted)}${bar(17, 18, 11, 4, tone.text)}`
  return html`<${Rect} x=${x} y=${y} w=${34} h=${28} fill=${tone.screen} r=${4} stroke=${tone.line}/>${ink}`
}
