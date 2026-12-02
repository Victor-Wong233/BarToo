// LCD primitives: shapes, 1× pixel text, icons, touch targets and the
// shared position rail. Every coordinate is a whole native pixel.
import { createContext } from 'preact'
import { useContext } from 'preact/hooks'
import { html } from './html.js'
import { textGeometry, textWidth } from '../lcd-text.js'
import { tone, metrics } from '../lcd-theme.js'

export const Rect = ({x, y, w, h, fill, r = 0, ...rest}) =>
  html`<rect x=${x} y=${y} width=${w} height=${h} fill=${fill} rx=${r || undefined} ...${rest}/>`

export const Line = ({x1, y1, x2, y2, color, width = 1}) =>
  html`<line x1=${Math.round(x1)} y1=${Math.round(y1)} x2=${Math.round(x2)} y2=${Math.round(y2)} stroke=${color} stroke-width=${width} stroke-linecap="round"/>`

/** One label in the BarToo pixel strike. `y` is the baseline. `size="small"`
 * marks secondary values and captions: they use the 10 px Latin strike when it
 * covers every character, otherwise the regular 12 px strike. */
export function Text({x, y, value, fill = tone.text, scale = 1, anchor = 'start', maxWidth, size, ...rest}) {
  const g = textGeometry(x, y, value, {scale, anchor, maxWidth, size})
  return html`<g data-lcd-text="1" ...${rest} fill=${fill} transform=${'translate(' + g.left + ' ' + g.top + ') scale(' + g.scale + ')'}><desc>${g.original}</desc>${g.glyphs.map(glyph => html`<path transform=${'translate(' + glyph.x + ' ' + glyph.y + ')'} d=${glyph.d}/>`)}</g>`
}

// Pixel icons: 12 × 12 one-colour bitmaps centred in the 16 px icon box,
// drawn as whole-pixel runs so edges stay crisp at every integer zoom.
// Every icon sits centred in a target of at least 32 px.
const bitmaps = {
  volume: [
    '............',
    '.....#......',
    '....##...#..',
    '...###.#..#.',
    '######..#.#.',
    '######..#.#.',
    '######..#.#.',
    '######..#.#.',
    '...###.#..#.',
    '....##...#..',
    '.....#......',
    '............',
  ],
  mute: [
    '............',
    '.....#......',
    '....##......',
    '...###......',
    '######.#...#',
    '######..#.#.',
    '######...#..',
    '######..#.#.',
    '...###.#...#',
    '....##......',
    '.....#......',
    '............',
  ],
  light: [
    '.....##.....',
    '.#........#.',
    '....####....',
    '...######...',
    '...######...',
    '##.######.##',
    '##.######.##',
    '...######...',
    '...######...',
    '....####....',
    '.#........#.',
    '.....##.....',
  ],
  lamp: [
    '....####....',
    '...######...',
    '..##....##..',
    '..#......#..',
    '..#......#..',
    '..##....##..',
    '...##..##...',
    '....####....',
    '....####....',
    '............',
    '....####....',
    '.....##.....',
  ],
  back: [
    '............',
    '............',
    '.......##...',
    '......##....',
    '.....##.....',
    '....##......',
    '....##......',
    '.....##.....',
    '......##....',
    '.......##...',
    '............',
    '............',
  ],
  chevron: [
    '............',
    '............',
    '...##.......',
    '....##......',
    '.....##.....',
    '......##....',
    '......##....',
    '.....##.....',
    '....##......',
    '...##.......',
    '............',
    '............',
  ],
  gear: [
    '.....##.....',
    '.##.####.##.',
    '.##########.',
    '..###..###..',
    '.###....###.',
    '####....####',
    '####....####',
    '.###....###.',
    '..###..###..',
    '.##########.',
    '.##.####.##.',
    '.....##.....',
  ],
  cycle: [
    '............',
    '.....##.....',
    '....####....',
    '...######...',
    '..###..###..',
    '............',
    '............',
    '..###..###..',
    '...######...',
    '....####....',
    '.....##.....',
    '............',
  ],
  check: [
    '............',
    '............',
    '..........##',
    '.........##.',
    '........##..',
    '.##....##...',
    '..##..##....',
    '...####.....',
    '....##......',
    '............',
    '............',
    '............',
  ],
  minus: [
    '............',
    '............',
    '............',
    '............',
    '............',
    '..########..',
    '..########..',
    '............',
    '............',
    '............',
    '............',
    '............',
  ],
  plus: [
    '............',
    '............',
    '.....##.....',
    '.....##.....',
    '.....##.....',
    '..########..',
    '..########..',
    '.....##.....',
    '.....##.....',
    '.....##.....',
    '............',
    '............',
  ],
  folder: [
    '............',
    '............',
    '#####.......',
    '#...#.......',
    '#...########',
    '#..........#',
    '#..........#',
    '#..........#',
    '#..........#',
    '#..........#',
    '############',
    '............',
  ],
  albums: [
    '............',
    '...#########',
    '...#.......#',
    '#########..#',
    '#.......#..#',
    '#.......#..#',
    '#.......#..#',
    '#.......####',
    '#.......#...',
    '#.......#...',
    '#########...',
    '............',
  ],
  play: [
    '............',
    '..#.........',
    '..###.......',
    '..#####.....',
    '..#######...',
    '..#########.',
    '..#########.',
    '..#######...',
    '..#####.....',
    '..###.......',
    '..#.........',
    '............',
  ],
  single: [
    '............',
    '############',
    '#..........#',
    '#.......##.#',
    '#.......##.#',
    '#..........#',
    '#...#......#',
    '#..###..#..#',
    '#.#####.##.#',
    '############',
    '............',
    '............',
  ],
  sliders: [
    '..##........',
    '############',
    '..##........',
    '............',
    '.......##...',
    '############',
    '.......##...',
    '............',
    '....##......',
    '############',
    '....##......',
    '............',
  ],
  clock: [
    '....####....',
    '..##....##..',
    '.#........#.',
    '.#...#....#.',
    '#....#.....#',
    '#....#.....#',
    '#....####..#',
    '#..........#',
    '.#........#.',
    '.#........#.',
    '..##....##..',
    '....####....',
  ],
  photo: [
    '............',
    '############',
    '#..........#',
    '#......##..#',
    '#......##..#',
    '#..#.......#',
    '#.###......#',
    '#####...#..#',
    '######.###.#',
    '############',
    '............',
    '............',
  ],
  pixel: [
    '###...###...',
    '###...###...',
    '###...###...',
    '...###...###',
    '...###...###',
    '...###...###',
    '###...###...',
    '###...###...',
    '###...###...',
    '...###...###',
    '...###...###',
    '...###...###',
  ],
  lyrics: [
    '.....#######',
    '.....#######',
    '.....#.....#',
    '.....#.....#',
    '.....#.....#',
    '.....#.....#',
    '.....#...###',
    '..####..####',
    '.#####..####',
    '.#####...##.',
    '..###.......',
    '............',
  ],
}
bitmaps.sun = bitmaps.light
bitmaps.settings = bitmaps.gear
function runsOf(rows) {
  let d = ''
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      if (row[x] !== '#') { x++; continue }
      const start = x
      while (row[x] === '#') x++
      d += 'M' + (start + 2) + ' ' + (y + 2) + 'h' + (x - start) + 'v1h-' + (x - start) + 'z'
    }
  })
  return d
}
export const iconBitmaps = bitmaps
export const iconPaths = Object.fromEntries(Object.entries(bitmaps).map(([kind, rows]) => [kind, runsOf(rows)]))

export const Icon = ({kind, x, y, color = tone.accent, width: _stroke, ...rest}) =>
  html`<path data-icon=${kind} ...${rest} transform=${'translate(' + x + ' ' + y + ')'} fill=${color} d=${iconPaths[kind]}/>`

/** A touch target: the first child rect is the exact hit box (tests and hit
 * testing read it), the rest is the drawing inside it. */
export function Hit({attrs, x, y, w, h, children}) {
  // Rows sliding past a list edge keep their drawing but carry no target.
  if (!useContext(Targets)) return html`<g>${children}</g>`
  return html`<g ...${attrs}><rect x=${x} y=${y} width=${w} height=${h} fill="transparent"/>${children}</g>`
}
const Targets = createContext(true)
export const HitsOff = ({children}) => html`<${Targets.Provider} value=${false}>${children}</${Targets.Provider}>`

/** Scroll bar for continuous lists: the thumb's length is the visible share
 * of the list, its position the scroll offset. An overscroll shortens it. */
export function Scrollbar({scroll, max, viewport, content, top, bottom}) {
  if (max <= 0) return null
  const track = bottom - top, over = scroll < 0 ? -scroll : scroll > max ? scroll - max : 0
  const thumb = Math.max(6, Math.round(track * viewport / content) - Math.round(over))
  const y = top + Math.round((track - thumb) * Math.min(1, Math.max(0, scroll / max)))
  const x = metrics.rail
  return html`<g data-scrollbar=${Math.round(Math.min(max, Math.max(0, scroll))) + '/' + max}>
    <${Rect} x=${x} y=${top} w=${2} h=${track} fill=${tone.track} r=${1}/>
    <${Rect} x=${x} y=${y} w=${2} h=${thumb} fill=${tone.accent} r=${1} data-scroll-thumb="1"/>
  </g>`
}

/** Carousel dots for screens that switch as whole pages (settings groups,
 * watch faces, photos): one dot per screen, the current one a lime bar. */
export function Dots({index, count, cy = 76, opacity, backdrop = false}) {
  if (count < 2) return null
  const pitch = count > 8 ? 4 : 6, active = 8, height = (count - 1) * pitch + active
  const top = Math.round(cy - height / 2), x = metrics.rail - 1
  let y = top
  const dots = Array.from({length: count}, (_, i) => {
    const on = i === index, at = y
    y += on ? active + pitch - 3 : pitch
    return html`<${Rect} x=${x} y=${at} w=${3} h=${on ? active : 3} fill=${on ? tone.accent : tone.track} data-dot=${on ? 'on' : 'off'}/>`
  })
  return html`<g data-carousel-dots=${index + 1 + '/' + count} opacity=${opacity}>
    ${backdrop ? html`<${Rect} x=${x - 2} y=${top - 3} w=${7} h=${height + 6} fill=${tone.bg} r=${3}/>` : null}
    ${dots}
  </g>`
}

export const Switch = ({x, cy, on}) => html`<g data-switch=${on ? 'on' : 'off'}>
  <${Rect} x=${x} y=${cy - 7} w=${26} h=${14} fill=${on ? tone.accent : tone.track} r=${7}/>
  <circle cx=${on ? x + 19 : x + 7} cy=${cy} r="5" fill=${on ? tone.ink : tone.text}/>
</g>`

export { textWidth }
