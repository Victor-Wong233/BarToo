// Watch faces. Large numerals are a 5 × 7 dot matrix: crisp lit dots over a
// faint unlit grid, like an LED panel; the colon blinks with the seconds.
import { html } from './html.js'
import { Rect, Line, Text, textWidth } from './ui.js'
import { tone, moduleHue, metrics } from '../lcd-theme.js'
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

// Captions around the numerals are secondary: muted, and in the 10 px strike
// wherever it covers them (digits, Latin weekdays), so the time has air.
function digital(s, p) {
  const width = dotWidth(p.time, 5), x = Math.round((160 - width) / 2)
  const limit = (s.muted ? 118 : 150) - x
  const day = s.dateFormat === 0 ? '· ' + pad(p.d.getMonth() + 1) + '.' + pad(p.d.getDate()) : ''
  // The weekday keeps a trailing space so the screen text still reads "周四 · 11.26".
  const week = day ? p.week + ' ' : p.week, weekWidth = textWidth(week, 'small')
  return html`
    <${Text} x=${x} y=${30} value=${week} fill=${tone.muted} maxWidth=${limit} size="small"/>
    ${day && weekWidth + textWidth(day, 'small') <= limit ? html`<${Text} x=${x + weekWidth} y=${30} value=${day} fill=${tone.muted} size="small"/>` : null}
    <${DotDigits} x=${x} y=${44} text=${p.time} pitch=${5} colon=${p.blink}/>
    <${Rect} x=${x} y=${90} w=${width} h=${1} fill=${tone.line}/>
    <${Text} x=${x} y=${110} value=${p.date} maxWidth=${p.period ? 104 - x : 150 - x} size="small"/>
    ${p.period ? html`<${Text} x=${x + width} y=${110} value=${p.period} fill=${tone.muted} anchor="end" maxWidth=${44} size="small"/>` : null}`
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

/** 34 × 28 preview used in the face list. */
export function FaceThumb({id, x, y}) {
  const bar = (a, b, w, h, c = tone.accent) => html`<${Rect} x=${x + a} y=${y + b} w=${w} h=${h} fill=${c} r=${1}/>`
  let ink = null
  if (id === 'digital') ink = html`${bar(5, 9, 5, 10)}${bar(11, 9, 5, 10)}${bar(17, 11, 1, 2, tone.muted)}${bar(17, 16, 1, 2, tone.muted)}${bar(19, 9, 5, 10)}${bar(25, 9, 5, 10)}`
  if (id === 'stacked') ink = html`${bar(5, 5, 10, 7)}${bar(19, 16, 10, 7, tone.text)}${bar(16, 4, 1, 20, tone.track)}`
  if (id === 'analog') ink = html`<circle cx=${x + 17} cy=${y + 14} r="10" fill="none" stroke=${tone.track}/><${Line} x1=${x + 17} y1=${y + 14} x2=${x + 21} y2=${y + 8} color=${tone.accent} width=${2}/><${Line} x1=${x + 17} y1=${y + 14} x2=${x + 11} y2=${y + 12} color=${tone.text} width=${2}/>`
  if (id === 'calendar') ink = html`${bar(5, 4, 24, 5, moduleHue.clock)}${bar(5, 11, 24, 13, tone.surface)}${bar(12, 14, 10, 7, tone.text)}`
  if (id === 'seconds') ink = html`${bar(5, 7, 20, 8)}${bar(5, 19, 24, 2, tone.line)}${bar(5, 19, 12, 2)}`
  if (id === 'status') ink = html`${bar(5, 5, 22, 8)}${bar(5, 18, 9, 4, tone.muted)}${bar(17, 18, 11, 4, tone.text)}`
  return html`<${Rect} x=${x} y=${y} w=${34} h=${28} fill=${tone.bg} r=${4} stroke=${tone.line}/>${ink}`
}
