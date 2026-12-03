// Boot animation: plays for 8 s after a long press on power from standby
// (the hardware's cold-start time), then the clock appears. It cannot be
// skipped. It is drawn entirely in code on the 160 × 128 grid as an LED dot
// matrix (the speaker grille and the pixel display at once) and tells the
// story of a smart speaker starting up, in one palette: magenta, violet and
// cyan on deep navy. A row of progress dots along the top fills over 7 s.
//
//   0.0–0.8 s  power: the centre dot blinks, a scan line lights the rows
//   0.8–1.9 s  self-check: the matrix draws the device outline; the knobs,
//              the four buttons and the screen are checked one by one
//              (cyan while checking, magenta when done)
//   1.9–2.9 s  acoustic calibration: two driver rings pulse, a sweep wave
//              between them rises from low to high frequency
//   2.8–3.7 s  network wake: outer nodes light up and send data pulses into
//              a central core
//   3.5–4.4 s  aurora: the core bursts into flowing colour bands that
//              gather into one bright line
//   4.0–4.6 s  logo: the line opens into the Divoom wordmark (2×, no ® mark)
//   4.6–7.0 s  hold: a glint sweeps the logo, a dot equaliser dances below
//   7.0–8.0 s  ready: the dots switch off from the edges in to one bright
//              pixel that blooms and goes out, then the clock
//
// `level` (0–1, the volume) scales the driver pulses, the sweep, the beat
// and the equaliser, so turning VOL during the animation makes it react.
// Frames are 32 ms (250 frames); everything is a function of time, so a
// frame always looks the same.
import { html } from './html.js'

export const bootMs = 8000
export const bootFrameMs = 32

// Divoom wordmark, 3 px strokes, 64 × 30 (D rises above the x-height).
const D = ['######...', '#######..', '########.', ...Array(24).fill('###...###'), '########.', '#######..', '######...']
const I = [...Array(9).fill('...'), '#..', '##.', ...Array(19).fill('###')]
const V = [...Array(9).fill('.........'), ...Array(13).fill('###...###'), '###...###', '.###.###.', '.#######.', '..#####..', '..#####..', '...###...', '...###...', '....#....']
const O = [...Array(9).fill('.........'), '..#####..', '.#######.', ...Array(17).fill('###...###'), '.#######.', '..#####..']
const M = [...Array(9).fill('...............'), '##############.', '###############', '###############', ...Array(18).fill('.###..###...###')]
export const logo = Array.from({ length: 30 }, (_, y) => [D, I, V, O, O, M].map(letter => letter[y]).join('..'))
export const logoWidth = logo[0].length

const clamp01 = v => Math.max(0, Math.min(1, v))
const span = (t, a, b) => clamp01((t - a) / (b - a))
const smooth = p => p * p * (3 - 2 * p)
const hex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')
const lerp = (a, b, p) => a.map((v, i) => v + (b[i] - v) * p)

// One palette for the whole piece, cyclic: magenta → violet → cyan → magenta.
const stops = [[255, 61, 187], [138, 92, 255], [45, 226, 255]]
const base = [14, 16, 32], white = [255, 255, 255]
function gradient(u) {
  const k = ((u % 1) + 1) % 1 * stops.length, i = Math.floor(k)
  return lerp(stops[i], stops[(i + 1) % stops.length], smooth(k - i))
}

// Dot matrix: 40 × 32 dots on a 4 px pitch, each dot 3 × 3.
const COLS = 40, ROWS = 32, PITCH = 4
const magenta = stops[0], violet = stops[1], cyan = stops[2]
const beatAt = (t, level) => (1 - (t % 500) / 500) ** 3 * (0.5 + 0.5 * level)
const near = (v, target, w = 2.2) => Math.abs(v - target) < w
const onFrame = (x, y, x0, y0, x1, y1) => x > x0 - 2.2 && x < x1 + 2.2 && y > y0 - 2.2 && y < y1 + 2.2 && (near(x, x0) || near(x, x1) || near(y, y0) || near(y, y1))
const onRing = (x, y, cx, cy, r) => near(Math.hypot(x - cx, y - cy), r, 2.1)
const fade = (t, a, b, edge = 150) => smooth(span(t, a, a + edge)) * (1 - smooth(span(t, b - edge, b)))
// Self-check: each part is checked in its slot, cyan and blinking while it
// is checked, then magenta.
const parts = [
  { at: 1000, hit: (x, y) => onRing(x, y, 30, 62, 11) },
  { at: 1200, hit: (x, y) => onRing(x, y, 130, 62, 11) },
  ...[14, 17, 22, 25].map((col, k) => ({ at: 1400 + k * 50, hit: (x, y, i, j) => j === 25 && i === col })),
  { at: 1600, hit: (x, y) => onFrame(x, y, 52, 40, 108, 84), screen: true }
]
const checkColour = (t, at) => t < at + 200 ? [0.55 + 0.45 * (Math.floor((t - at) / 64) % 2), lerp(cyan, white, 0.3)] : [0.9, magenta]
// Network: outer nodes and the core they feed.
const nodes = [[20, 24], [44, 14], [72, 30], [100, 12], [136, 22], [142, 92], [118, 110], [84, 100], [48, 108], [18, 96], [30, 60], [132, 58]]
const core = [80, 64]
function segment(x, y, [ax, ay], [bx, by]) {
  const t = clamp01(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2))
  return [Math.hypot(x - (ax + t * (bx - ax)), y - (ay + t * (by - ay))), t]
}

function field(t, level) {
  const out = []
  const beat = beatAt(t, level)
  const progress = Math.round(COLS * smooth(span(t, 0, 7000)))
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
    const x = i * PITCH + 1.5, y = j * PITCH + 1.5, dx = x - 80, dy = y - 64, r = Math.hypot(dx, dy * 1.25)
    let b = 0, colour = violet, glow = 0
    const put = (v, c) => { if (v > b) { b = v; colour = c } }
    // Power: the centre dot blinks twice, then a scan line runs down.
    if (t < 1000) {
      if ((i === 19 || i === 20) && (j === 15 || j === 16) && t < 800) put(t < 250 ? (Math.floor(t / 125) % 2 ? 0.3 : 1) : 1, white)
      const scan = span(t, 200, 800) * (ROWS + 1)
      if (t >= 200) {
        if (j < scan - 1) put(0.13 * (1 - span(t, 800, 1000)), violet)
        if (Math.abs(j - scan + 0.5) < 0.5) put(1 - span(t, 780, 820), lerp(cyan, white, 0.5))
        else if (Math.abs(j - scan + 0.5) < 1.5) put(0.35 * (1 - span(t, 780, 820)), cyan)
      }
    }
    // Self-check: the device outline and its parts.
    if (t >= 800 && t < 2000) {
      const on = fade(t, 800, 2000)
      if (onFrame(x, y, 10, 30, 150, 106)) put(0.45 * on, violet)
      for (const part of parts) {
        if (t < part.at) continue
        if (part.hit(x, y, i, j)) { const [v, c] = checkColour(t, part.at); put(v * on, c) }
        if (part.screen && x > 54 && x < 106 && y > 42 && y < 82 && (i + j) % 2 === 0) {
          const sweep = 42 + (t - part.at) * 0.22
          put((0.15 + 0.6 * Math.exp(-((y - sweep) ** 2) / 20)) * on, cyan)
        }
      }
    }
    // Acoustic calibration: driver rings and a rising sweep.
    if (t >= 1900 && t < 2950) {
      const on = fade(t, 1900, 2950), amp = 0.5 + 0.5 * level
      for (const cx of [36, 124]) {
        if (Math.hypot(x - cx, y - 64) < 3.5) put(on, lerp(violet, white, 0.4))
        for (let k = 0; k < 3; k++) {
          const ring = ((t - 1900) * 0.024 + k * 7) % 21
          if (ring > 3 && onRing(x, y, cx, 64, ring)) put((1 - ring / 24) * amp * on, lerp(violet, cyan, ring / 21))
        }
      }
      const f = 0.05 + 0.3 * span(t, 1900, 2900)
      const wave = X => 64 + Math.sin((X - 46) * f - t * 0.012) * 14 * amp
      const a = wave(x - 2), c = wave(x + 2)
      if (x > 46 && x < 114 && y >= Math.min(a, c) - 2.2 && y <= Math.max(a, c) + 2.2) put(on, gradient(x / 160))
    }
    // Network wake: nodes appear one by one, pulses run into the core.
    if (t >= 2800 && t < 3800) {
      const on = fade(t, 2800, 3800)
      if (Math.hypot(dx, dy) < 2 + 4 * span(t, 2800, 3600)) put(on, white)
      nodes.forEach((n, k) => {
        const at = 2800 + k * 45
        if (t < at) return
        if (Math.hypot(x - n[0], y - n[1]) < 3.2) put(on, lerp(gradient(n[0] / 160), white, 0.3))
        const [d, u] = segment(x, y, n, core)
        if (d < 2.1) {
          const head = ((t - at) / 420) % 1
          put((0.25 + 0.75 * Math.exp(-((u - head) ** 2) / 0.01)) * on * span(t, at, at + 120), gradient(n[0] / 160 + u * 0.3))
        }
      })
    }
    // Aurora: bursts from the core, flows, then gathers into a line.
    if (t >= 3500 && t < 4500) {
      const u = i / COLS * 0.6 + j / ROWS * 0.25 + t / 4000
      const crest = Math.sin(dx * 0.045 + t * 0.0021) * 22 + Math.sin(dx * 0.11 - t * 0.0035) * 7
      const gather = smooth(span(t, 3700, 4050))
      const width = 26 - 22 * gather
      const yy = dy - crest * (1 - gather)
      const a = Math.exp(-(yy * yy) / (2 * width * width))
      const out = 1 - smooth(span(t, 4000, 4500))
      const v = (a * (0.55 + 0.45 * beat) + 0.08) * clamp01((t - 3500) * 0.3 - r + 6) * out
      if (v > b) { put(v, gradient(u)); glow = gather * a * out }
    }
    // Hold: a faint aurora behind the logo and a dot equaliser at the bottom.
    if (t >= 4200 && t < 7400) {
      const on = smooth(span(t, 4200, 4800)) * (1 - smooth(span(t, 7000, 7400)))
      const u = i / COLS * 0.6 + j / ROWS * 0.25 + t / 4000
      put((0.06 + 0.05 * Math.sin(i * 0.4 + t * 0.003)) * on, gradient(u))
      if (j >= 24) {
        const h = 1.5 + 6 * (0.35 + 0.65 * level) * Math.abs(Math.sin(i * 0.52 + t * 0.006) * Math.sin(i * 0.17 - t * 0.0041) + 0.25 * beatAt(t, level))
        const k = ROWS - 1 - j
        if (k < h) put((0.35 + 0.65 * (1 - k / 6)) * on, gradient(u))
      }
    }
    // Progress: the top row fills over 7 s.
    if (j === 0 && i < progress) put(0.9, gradient(i / COLS * 0.7))
    // Ready: switch off from the edges in.
    if (t >= 7000) b *= clamp01((150 - Math.hypot(dx, dy * 1.25) - (t - 7000) * 0.17) / 12 + 1) * (r < 150 - (t - 7000) * 0.17 ? 1 : 0)
    if (b > 0.03) out.push([i, j, b, lerp(colour, white, glow * 0.7)])
  }
  return out
}

// The wordmark at 2× (128 × 60), centred, as solid 2 × 2 cells lit by the
// gradient; it opens from the middle row outwards, a glint crosses it twice.
const LX = 16, LY = 34, LS = 2
function Logo(t) {
  if (t < 4000 || t >= 7400) return null
  const open = smooth(span(t, 4000, 4600)), half = Math.max(0.5, open * 15)
  const fade = 1 - smooth(span(t, 6950, 7350))
  const cells = []
  for (let j = 0; j < 30; j++) {
    if (Math.abs(j - 14.5) > half) continue
    const row = logo[j]
    for (let i = 0; i < row.length; i++) {
      if (row[i] !== '#') continue
      let k = i
      while (k + 1 < row.length && row[k + 1] === '#') k++
      // Colour each run by the gradient at its middle; the glint whitens it.
      const mid = (i + k) / 2, u = mid / 64 * 0.7 + j / 30 * 0.15 + t / 3000
      const g1 = Math.exp(-(((mid + j * 0.6) - (t - 4800) * 0.09) ** 2) / 40)
      const g2 = Math.exp(-(((mid + j * 0.6) - (t - 6100) * 0.09) ** 2) / 40)
      const glint = Math.max(g1, g2, open < 1 ? 1 - open : 0)
      cells.push(html`<rect x=${LX + i * LS} y=${LY + j * LS} width=${(k - i + 1) * LS} height=${LS} fill=${hex(lerp(gradient(u), white, glint * 0.85))}/>`)
      i = k
    }
  }
  return html`<g opacity=${fade.toFixed(2)} data-boot-logo="1">${cells}</g>`
}

/** The boot animation frame at `t` ms after the long press; `level` is the
 * volume, 0–1. */
export function BootAnimation({ t, level = 0.5 }) {
  const frame = Math.min(bootMs - bootFrameMs, Math.max(0, Math.floor(t / bootFrameMs) * bootFrameMs))
  const dots = field(frame, level).map(([i, j, b, tint]) => {
    return html`<rect x=${i * PITCH + 1} y=${j * PITCH + 1} width="3" height="3" fill=${hex(lerp(base, tint, Math.min(1, b)))}/>`
  })
  const grid = smooth(span(frame, 200, 800)) * (1 - smooth(span(frame, 7300, 7800)))
  // The last dot left: a bright pixel in the centre that blooms and goes out.
  const flash = frame >= 7500 ? Math.sin(span(frame, 7500, bootMs) * Math.PI) : 0
  return html`<g data-boot-frame=${Math.floor(frame / bootFrameMs)} pointer-events="none">
    <rect x="0" y="0" width="160" height="128" fill="#05060c"/>
    <pattern id="boot-grid" width="4" height="4" patternUnits="userSpaceOnUse"><rect x="1" y="1" width="3" height="3" fill="#0e1020"/></pattern>
    <rect x="0" y="0" width="160" height="128" fill="url(#boot-grid)" opacity=${grid.toFixed(2)}/>${dots}${Logo(frame)}
    ${flash > 0.01 ? html`<circle cx="80" cy="64" r=${(3 + 10 * flash).toFixed(1)} fill="#b9a6ff" opacity=${(0.35 * flash).toFixed(2)}/><rect x="78" y="62" width="4" height="4" fill="#fff" opacity=${flash.toFixed(2)}/>` : null}
    <desc>Divoom</desc></g>`
}
