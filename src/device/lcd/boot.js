// Boot animation: plays for 7.2 s (240 frames of 30 ms) after a long press
// on power from standby, then the clock appears. It is drawn entirely in
// code on the 160 × 128 grid, in the spirit of a pixel gaming speaker:
//
//   0.0–0.6 s  a white pixel frame traces itself clockwise
//   0.6–1.7 s  the Divoom wordmark scans in column by column under a cyan
//              bar, "PIXEL GAMING AUDIO" fades in below
//   1.7–2.2 s  glitch: sliced rows jump sideways with an RGB split
//   2.2–3.7 s  esports neon: pink double frame, cyan wordmark with a pink
//              offset, scanlines, sparks and the "GAME ON" tagline
//   3.7–3.85 s black
//   3.85–5.0 s boot console: green log lines type in and scroll
//   5.0–7.2 s  HUD: a pulsing speaker cone, an equaliser either side, the
//              function icons and a striped loading bar; the last 200 ms fade
//
// The wordmark is redrawn as a 64 × 30 pixel bitmap from the product owner's
// logo, without the registered mark. Everything is deterministic in time
// (no random numbers), so a frame at a given time always looks the same.
import { html } from './html.js'
import { Rect, Text } from './ui.js'
import { iconPaths } from './icons.js'

export const bootMs = 7200
const green = '#3dff7a', dim = '#1d7a3d', pink = '#ff3dd8', cyan = '#38f4ff', white = '#f4f1ea', grey = '#87837a'

// Divoom wordmark, 3 px strokes, 64 × 30 (D rises above the x-height).
const D = ['######...', '#######..', '########.', ...Array(24).fill('###...###'), '########.', '#######..', '######...']
const I = [...Array(9).fill('...'), '#..', '##.', ...Array(19).fill('###')]
const V = [...Array(9).fill('.........'), ...Array(13).fill('###...###'), '###...###', '.###.###.', '.#######.', '..#####..', '..#####..', '...###...', '...###...', '....#....']
const O = [...Array(9).fill('.........'), '..#####..', '.#######.', ...Array(17).fill('###...###'), '.#######.', '..#####..']
const M = [...Array(9).fill('...............'), '##############.', '###############', '###############', ...Array(18).fill('.###..###...###')]
export const logo = Array.from({ length: 30 }, (_, y) => [D, I, V, O, O, M].map(letter => letter[y]).join('..'))
export const logoWidth = logo[0].length

/** Run-length path of the lit cells of `rows`, at (x, y), `scale` px a cell,
 * keeping only columns in [from, to). */
function bitmapPath(rows, x, y, { from = 0, to = Infinity, scale = 1 } = {}) {
  let d = ''
  rows.forEach((row, j) => {
    for (let i = Math.max(0, from); i < Math.min(row.length, to); i++) {
      if (row[i] !== '#') continue
      let k = i
      while (k + 1 < Math.min(row.length, to) && row[k + 1] === '#') k++
      d += 'M' + (x + i * scale) + ' ' + (y + j * scale) + 'h' + (k - i + 1) * scale + 'v' + scale + 'h-' + (k - i + 1) * scale + 'z'
      i = k
    }
  })
  return d
}

const clamp01 = v => Math.max(0, Math.min(1, v))
const span = (t, a, b) => clamp01((t - a) / (b - a))
const ease = p => 1 - (1 - p) ** 3
// Deterministic hash for glitch slices and sparks.
const hash = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v) }

const LX = 48, LY = 30, FX = 36, FY = 22, FW = 88, FH = 46

function Frame({ p = 1, color = white, x = FX, y = FY, w = FW, h = FH, t = 2 }) {
  // Clockwise trace from the top-left corner; `p` is the share drawn.
  const per = 2 * (w + h)
  let left = p * per
  const parts = []
  const seg = (len, make) => { const n = Math.max(0, Math.min(len, left)); left -= len; if (n > 0) parts.push(make(Math.round(n))) }
  seg(w, n => html`<${Rect} x=${x} y=${y} w=${n} h=${t} fill=${color}/>`)
  seg(h, n => html`<${Rect} x=${x + w - t} y=${y} w=${t} h=${n} fill=${color}/>`)
  seg(w, n => html`<${Rect} x=${x + w - n} y=${y + h - t} w=${n} h=${t} fill=${color}/>`)
  seg(h, n => html`<${Rect} x=${x} y=${y + h - n} w=${t} h=${n} fill=${color}/>`)
  return parts
}
const Logo = ({ x = LX, y = LY, color = white, from, to }) => html`<path fill=${color} d=${bitmapPath(logo, x, y, { from, to })}/>`

function Intro(t) {
  const trace = ease(span(t, 0, 600)), reveal = Math.round(logoWidth * span(t, 600, 1400))
  const caption = span(t, 1000, 1700)
  return html`<${Frame} p=${trace}/>
    ${reveal > 0 ? html`<${Logo} to=${reveal}/>` : null}
    ${reveal > 0 && reveal < logoWidth ? html`<${Rect} x=${LX + reveal} y=${LY - 2} w=${2} h=${34} fill=${cyan}/>` : null}
    ${caption > 0 ? html`<g opacity=${caption.toFixed(2)}><${Text} x=${80} y=${92} value="PIXEL GAMING AUDIO" fill=${grey} anchor="middle" size="small"/></g>` : null}`
}

function Glitch(t) {
  // Twelve horizontal slices of the logo frame shift sideways; the cyan and
  // pink copies split apart and snap back.
  const step = Math.floor(t / 60), slices = []
  for (let k = 0; k < 12; k++) {
    const y = FY + k * 4, shift = Math.round((hash(step * 13 + k) - 0.5) * 18)
    slices.push(html`<g clip-path=${'url(#boot-slice-' + k + ')'}><clipPath id=${'boot-slice-' + k}><rect x="0" y=${y} width="160" height="4"/></clipPath>
      <g transform=${'translate(' + shift + ' 0)'} opacity=".55"><${Logo} color=${pink} x=${LX - 2}/><${Logo} color=${cyan} x=${LX + 2}/></g>
      <g transform=${'translate(' + Math.round(shift / 2) + ' 0)'}><${Frame} color=${grey}/><${Logo} color=${white}/></g></g>`)
  }
  return slices
}

function Neon(t) {
  const local = t - 2200, pulse = 0.5 + 0.5 * Math.sin(local / 140)
  const tag = span(t, 2500, 2900)
  const sparks = []
  for (let k = 0; k < 10; k++) {
    const life = (local / 900 + hash(k)) % 1, angle = hash(k + 20) * Math.PI * 2
    const r = 50 + life * 30, x = Math.round(80 + Math.cos(angle) * r), y = Math.round(45 + Math.sin(angle) * r * 0.55)
    if (life < 0.8) sparks.push(html`<${Rect} x=${x} y=${y} w=${2} h=${2} fill=${k % 2 ? cyan : pink} opacity=${(1 - life).toFixed(2)}/>`)
  }
  const lines = []
  for (let y = 0; y < 128; y += 3) lines.push(html`<${Rect} x=${0} y=${y} w=${160} h=${1} fill="#000" opacity=".28"/>`)
  return html`${sparks}
    <${Frame} color=${pink} x=${FX - 3} y=${FY - 3} w=${FW + 6} h=${FH + 6} t=${1}/>
    <${Frame} color=${pink}/>
    <g opacity=${(0.6 + 0.4 * pulse).toFixed(2)}><${Logo} color=${pink} x=${LX + 1} y=${LY + 1}/></g>
    <${Logo} color=${cyan}/>
    ${tag > 0 ? html`<g opacity=${tag.toFixed(2)}><${Text} x=${81} y=${93} value="GAME ON · SOUND UP" fill=${pink} anchor="middle" size="small"/><${Text} x=${80} y=${92} value="GAME ON · SOUND UP" fill=${cyan} anchor="middle" size="small"/></g>` : null}
    ${lines}`
}

const log = [
  'DIVOOM AUDIO OS 1.3', 'PIXEL GAMING SPEAKER', '', 'BOOT ROM ........ OK', 'DSP CORE 48KHZ .. OK',
  'WOOFER L/R ...... OK', 'TWEETER L/R ..... OK', 'BASS BOOST ...... ON', 'RGB 8 ZONES ..... OK',
  'BT 5.3 LE AUDIO . OK', 'LCD 160X128 ..... OK', 'TOUCH PANEL ..... OK', 'ENCODERS 2 ...... OK',
  'GAME MODE LOW LATENCY', 'LOADING PIXEL ART ...', 'READY'
]
function Console(t) {
  const local = t - 3850, shown = Math.min(log.length, Math.floor(local / 70) + 1)
  const first = Math.max(0, shown - 11), rows = []
  for (let i = first; i < shown; i++) {
    const typed = i === shown - 1 ? log[i].slice(0, Math.ceil(log[i].length * ((local % 70) / 70 + 0.2))) : log[i]
    rows.push(html`<${Text} x=${4} y=${11 + (i - first) * 11} value=${typed || ' '} fill=${i < 2 ? green : /OK|ON|READY/.test(log[i]) ? green : dim} size="small"/>`)
  }
  const caret = Math.floor(local / 200) % 2 === 0
  return html`${rows}${caret ? html`<${Rect} x=${4} y=${4 + (shown - first) * 11} w=${5} h=${8} fill=${green}/>` : null}`
}

const hudIcons = ['volume', 'bluetooth', 'lamp', 'pixel', 'lyrics', 'power']
function Hud(t) {
  const local = t - 5000, beat = Math.abs(Math.sin(local / 230)), load = span(t, 5000, 6900)
  const fade = 1 - span(t, 7000, 7200)
  const rings = [0, 1, 2].map(k => {
    const r = 10 + k * 8 + Math.round(beat * (3 - k))
    return html`<circle cx="80" cy="50" r=${r} fill="none" stroke=${k ? dim : green} stroke-width=${k ? 1 : 2}/>`
  })
  const bars = []
  for (let k = 0; k < 8; k++) {
    const h = 3 + Math.round(18 * Math.abs(Math.sin(local / 170 + k * 0.7) * Math.sin(local / 420 + k)))
    bars.push(html`<${Rect} x=${38 + k * 3} y=${72 - h} w=${2} h=${h} fill=${green}/><${Rect} x=${120 - k * 3} y=${72 - h} w=${2} h=${h} fill=${green}/>`)
  }
  const tiles = hudIcons.map((kind, i) => {
    const x = i < 3 ? 4 : 128, y = 6 + (i % 3) * 26
    return html`<${Rect} x=${x} y=${y} w=${28} h=${22} fill="none" stroke=${dim} r=${3}/><path transform=${'translate(' + (x + 6) + ' ' + (y + 3) + ')'} fill=${green} d=${iconPaths[kind]}/>`
  })
  const stripes = []
  const filled = Math.round(140 * load)
  for (let x = 0; x < filled; x += 4) stripes.push(html`<${Rect} x=${11 + x} y=${92} w=${2} h=${6} fill=${green}/>`)
  return html`<g opacity=${fade.toFixed(2)}>
    ${tiles}${rings}<circle cx="80" cy="50" r=${4 + Math.round(beat * 2)} fill=${green}/>${bars}
    <${Rect} x=${8} y=${89} w=${144} h=${12} fill="none" stroke=${green} r=${3}/>${stripes}
    <${Text} x=${80} y=${116} value=${'LOADING ' + Math.round(load * 100) + '%'} fill=${green} anchor="middle" size="small"/>
  </g>`
}

/** The boot animation frame at `t` ms after the long press. */
export function BootAnimation({ t }) {
  const frame = Math.min(bootMs - 1, Math.max(0, Math.floor(t / 30) * 30))
  let body = null
  if (frame < 1700) body = Intro(frame)
  else if (frame < 2200) body = Glitch(frame)
  else if (frame < 3700) body = Neon(frame)
  else if (frame >= 3850 && frame < 5000) body = Console(frame)
  else if (frame >= 5000) body = Hud(frame)
  return html`<g data-boot-frame=${Math.floor(frame / 30)} pointer-events="none"><rect x="0" y="0" width="160" height="128" fill="#000"/>${body}<desc>Divoom</desc></g>`
}
