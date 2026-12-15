// Pixel works: small colour animations drawn on a 64 × 64 grid and shown at
// 2× in the 128 × 128 pixel canvas. Each work is a loop of `frames` frames;
// `draw(g, f)` paints frame `f` into the grid with palette colours.

export { demoScenes, demoPaths } from './pixel-scenes.js'

export const workFrames = 16
export const workFrameMs = 125
export const workLoopMs = workFrames * workFrameMs

const N = 64

function grid() {
  const cells = Array.from({ length: N }, () => new Array(N).fill(null))
  const set = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < N && y < N) cells[y][x] = c }
  const rect = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, c) }
  const disc = (cx, cy, r, c) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) set(cx + x, cy + y, c) }
  return { cells, set, rect, disc }
}

// Deterministic star field (no Math.random, so frames repeat exactly).
const stars = Array.from({ length: 28 }, (_, i) => [(i * 37 + 11) % N, (i * 23 + 5) % N, i % 3])

// 0 · Desk buddy: a little robot on a desk; it blinks, its antenna light
// pulses and a heart floats up from the screen on its chest.
function deskBuddy(g, f) {
  g.rect(0, 0, N, 46, '#1b1f3b')
  g.rect(0, 46, N, 18, '#6b4a2f'); g.rect(0, 46, N, 2, '#8a6240')
  const bob = f % 8 < 4 ? 0 : 1
  g.rect(31, 10 + bob, 2, 6, '#c4bfb5'); g.disc(32, 9 + bob, 2, f % 4 < 2 ? '#ff4d6d' : '#ff9fb2')
  g.rect(20, 16 + bob, 24, 18, '#7ad7f0'); g.rect(20, 16 + bob, 24, 2, '#b8f0ff')
  g.rect(23, 19 + bob, 18, 11, '#0f2a3a')
  const blink = f === 6 || f === 7
  if (blink) { g.rect(26, 24 + bob, 4, 1, '#7dffb0'); g.rect(34, 24 + bob, 4, 1, '#7dffb0') }
  else { g.rect(26, 22 + bob, 4, 4, '#7dffb0'); g.rect(34, 22 + bob, 4, 4, '#7dffb0') }
  g.rect(29, 28 + bob, 6, 1, '#7dffb0')
  g.rect(24, 34, 16, 12, '#5aa9c9'); g.rect(28, 37, 8, 6, '#ffd166')
  g.rect(18, 36, 6, 3, '#5aa9c9'); g.rect(40, 36 - (f % 8 < 4 ? 2 : 0), 6, 3, '#5aa9c9')
  const hy = 34 - (f % 16) * 2
  if (hy > 2) { const hx = 50; g.set(hx - 1, hy, '#ff4d6d'); g.set(hx + 1, hy, '#ff4d6d'); g.rect(hx - 2, hy + 1, 5, 1, '#ff4d6d'); g.rect(hx - 1, hy + 2, 3, 1, '#ff4d6d'); g.set(hx, hy + 3, '#ff4d6d') }
}

// 1 · Blue planet: a ringed planet turns (its continents scroll) among
// twinkling stars.
function bluePlanet(g, f) {
  g.rect(0, 0, N, N, '#0b1026')
  for (const [x, y, k] of stars) if ((f + k * 5) % 8 !== 0) g.set(x, y, k ? '#8fa3ff' : '#ffffff')
  const cx = 32, cy = 32, r = 18
  // The ring: an ellipse drawn behind the planet, then its near half in front.
  const ring = front => { for (let a = 0; a < 360; a += 2) {
    const t = a * Math.PI / 180, x = Math.round(Math.cos(t) * 28), y = Math.round(Math.sin(t) * 6)
    if (!front || y >= 0) { g.set(cx + x, cy + y, '#ffd166'); g.set(cx + x, cy + y + 1, '#f4a259') }
  } }
  ring(false)
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    if (x * x + y * y > r * r) continue
    const u = ((x + r + f * 2) % 24 + 24) % 24, v = y + r
    const land = (u > 3 && u < 9 && v > 8 && v < 20) || (u > 14 && u < 19 && v > 18 && v < 30)
    const shade = x + y > 10 ? 1 : 0
    g.set(cx + x, cy + y, land ? (shade ? '#2f8f4e' : '#4cc96a') : (shade ? '#1f5fbf' : '#3a8bff'))
  }
  ring(true)
}

// 2 · Amber cat: a cat sits under the moon, swings its tail and blinks.
function amberCat(g, f) {
  g.rect(0, 0, N, N, '#2a1b3d')
  g.disc(50, 12, 6, '#ffe8a3'); g.disc(52, 10, 5, '#2a1b3d')
  g.rect(0, 52, N, 12, '#3d2a56')
  const body = '#ffb547', dark = '#d98a1f'
  g.disc(30, 42, 10, body); g.rect(20, 42, 21, 10, body)
  g.disc(30, 26, 8, body)
  g.rect(23, 16, 3, 4, body); g.rect(35, 16, 3, 4, body); g.set(24, 15, body); g.set(36, 15, body)
  g.rect(24, 18, 1, 2, '#ff8fa3'); g.rect(36, 18, 1, 2, '#ff8fa3')
  g.rect(24, 40, 12, 2, dark); g.rect(26, 45, 8, 2, dark)
  if (f === 10 || f === 11) { g.rect(26, 26, 3, 1, '#1a1026'); g.rect(32, 26, 3, 1, '#1a1026') }
  else { g.rect(26, 25, 3, 3, '#7dffb0'); g.rect(32, 25, 3, 3, '#7dffb0'); g.set(27, 26, '#1a1026'); g.set(33, 26, '#1a1026') }
  g.set(30, 29, '#ff8fa3')
  const swing = [0, 1, 2, 3, 3, 2, 1, 0, 0, -1, -2, -3, -3, -2, -1, 0][f]
  for (let i = 0; i < 12; i++) { const x = 40 + i, y = 50 - Math.round(i * 0.9) - Math.round(swing * i / 11); g.rect(x, y, 2, 2, i > 8 ? dark : body) }
}

// 3 · Night ship: a spaceship cruises right while stars stream past in two
// layers and its engine flame flickers.
function nightShip(g, f) {
  g.rect(0, 0, N, N, '#070b1f')
  for (const [x, y, k] of stars) {
    const speed = k === 0 ? 4 : 2, sx = (x - f * speed + N * 8) % N
    g.set(sx, y, k === 0 ? '#ffffff' : '#5a6bd6'); if (k === 0) g.set(sx + 1, y, '#8fa3ff')
  }
  const y = 30 + (f % 8 < 4 ? 0 : 1)
  g.rect(20, y - 3, 22, 7, '#d9e2ff'); g.rect(42, y - 2, 4, 5, '#d9e2ff'); g.rect(46, y - 1, 3, 3, '#d9e2ff')
  g.rect(36, y - 2, 6, 3, '#4fd9e8')
  g.rect(24, y - 8, 10, 5, '#ff6fb1'); g.rect(24, y + 4, 10, 5, '#ff6fb1')
  const flame = f % 2 ? 7 : 4
  g.rect(20 - flame, y - 1, flame, 3, '#ffb547'); g.rect(20 - Math.floor(flame / 2), y, Math.floor(flame / 2), 1, '#fff3c4')
}

// 4 · Pixel radio: a retro radio plays; equaliser bars bounce and notes
// drift up.
function pixelRadio(g, f) {
  g.rect(0, 0, N, N, '#13212b')
  g.rect(8, 22, 48, 32, '#ff8a70'); g.rect(8, 22, 48, 2, '#ffb3a1'); g.rect(8, 52, 48, 2, '#c4604a')
  g.rect(40, 12, 1, 10, '#c4bfb5'); g.disc(40, 11, 1, '#ffd166')
  g.rect(12, 26, 22, 24, '#3a2a2a')
  for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) g.set(14 + x * 4, 28 + y * 4, '#7a5a52')
  const heights = [5, 9, 6, 11, 7, 10, 4, 8]
  for (let i = 0; i < 4; i++) {
    const h = 3 + (heights[(f + i * 3) % 8] % 9)
    g.rect(37 + i * 4, 48 - h, 3, h, ['#7dffb0', '#4fd9e8', '#ffd166', '#ff6fb1'][i])
  }
  g.rect(37, 26, 15, 4, '#1b1f3b'); g.rect(38 + (f % 13), 27, 1, 2, '#ff4d6d')
  const ny = 18 - (f % 8) * 2
  g.rect(52, ny, 1, 5, '#ffd166'); g.rect(50, ny + 4, 3, 2, '#ffd166'); g.rect(53, ny, 2, 1, '#ffd166')
}

export const pixelWorks = [[deskBuddy, bluePlanet], [amberCat, nightShip, pixelRadio]]

/** Run-length paths per colour for one frame, at `scale` from (x, y). */
export function workPaths(category, index, frame, x = 16, y = 0, scale = 2) {
  const draw = pixelWorks[category]?.[index]
  if (!draw) return []
  const g = grid()
  draw(g, ((frame % workFrames) + workFrames) % workFrames)
  const byColor = new Map()
  g.cells.forEach((row, j) => {
    for (let i = 0; i < N;) {
      const c = row[i]
      if (!c) { i++; continue }
      const start = i
      while (i < N && row[i] === c) i++
      const w = (i - start) * scale
      byColor.set(c, (byColor.get(c) ?? '') + 'M' + (x + start * scale) + ' ' + (y + j * scale) + 'h' + w + 'v' + scale + 'h-' + w + 'z')
    }
  })
  return [...byColor]
}

/** Main colour of a work, for the ambient and pixel-frame borders. */
export const workHue = [['#7ad7f0', '#3a8bff'], ['#ffb547', '#ff6fb1', '#ff8a70']]
