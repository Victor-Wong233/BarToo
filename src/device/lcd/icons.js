// Pixel icons in black, white and greys. Every icon is drawn in 2 × 2 LCD
// pixel cells: small icons are 6 × 6 cells (12 × 12 px, the same footprint
// as before), large icons (photo popup) are 12 × 12 cells (24 × 24 px).
//
// Cells: `#` is shaded automatically, light from the top left: a grey ramp
// across the icon plus a highlight on top-left corners and a shadow on
// bottom-right corners, so each icon reads as a small bevelled object.
// `w`, `l`, `m` and `d` force one tone. `.` is empty.

export const iconPalette = {
  w: '#f4f1ea', // highlight
  l: '#c4bfb5', // light body
  m: '#87837a', // shade
  d: '#504d47', // deep shadow
  x: '#36342f'  // unlit (dimmed deep shadow)
}
const ramp = ['w', 'l', 'm', 'd']
// Dimmed icons (off, waiting) drop two steps.
const dimmed = { w: 'm', l: 'd', m: 'd', d: 'x', x: 'x' }

export const icons = {
  // Structural marks.
  back: ['......', '...#..', '..#...', '...#..', '......', '......'],
  chevron: ['......', '..#...', '...#..', '..#...', '......', '......'],
  check: ['......', '.....#', '....#.', '#..#..', '.##...', '......'],
  minus: ['......', '......', '.####.', '......', '......', '......'],
  plus: ['..#...', '..#...', '#####.', '..#...', '..#...', '......'],
  gear: ['.#..#.', '.####.', '##..##', '##..##', '.####.', '.#..#.'],
  // Physical control feedback.
  volume: ['...#..', '..##..', '####.#', '####.#', '..##..', '...#..'],
  mute: ['..#...', '.##...', '###m.m', '###.m.', '.##m.m', '..#...'],
  lamp: ['..##..', '.####.', '.####.', '..##..', '..mm..', '..dd..'],
  usb: ['.####.', '.#..#.', '.####.', '..##..', '..##..', '..#...'],
  bluetooth: ['..##..', '#.#.#.', '.###..', '.###..', '#.#.#.', '..##..'],
  previous: ['......', '#...##', '#.####', '#.####', '#...##', '......'],
  next: ['......', '##...#', '####.#', '####.#', '##...#', '......'],
  power: ['..##..', '#.##.#', '#....#', '#....#', '.#..#.', '..##..'],
  // RGB light effects.
  breathe: ['......', '.####.', '.#mm#.', '.#mm#.', '.####.', '......'],
  flow: ['#..#..', '.#..#.', '..#..#', '#..#..', '.#..#.', '..#..#'],
  flash: ['...##.', '..##..', '.####.', '..##..', '.##...', '.#....'],
  rainbow: ['......', '.####.', '#mmmm#', '#m..m#', '#m..m#', '......'],
  // Empty states.
  photo: ['######', '#...##', '#....#', '#.#..#', '####.#', '######'],
  pixel: ['#.#.#.', '.#.#.#', '#.#.#.', '.#.#.#', '#.#.#.', '.#.#.#'],
  lyrics: ['..####', '..#..#', '..#..#', '.##.##', '###.##', '.#....'],
  // Photo popup: large icons, 12 × 12 cells.
  album: [
    '............',
    '...#########',
    '...#.......#',
    '...#.......#',
    '#########..#',
    '#.......#..#',
    '#.....#.#..#',
    '#.......#..#',
    '#..#....####',
    '#.###.#.#...',
    '#########...',
    '............',
  ],
  nowPlaying: [
    '............',
    '############',
    '#..........#',
    '#...#......#',
    '#...##.....#',
    '#...###....#',
    '#...####...#',
    '#...###....#',
    '#...##.....#',
    '#...#......#',
    '############',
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
    '#..###...#.#',
    '#.#####.####',
    '############',
    '............',
    '............',
  ],
  slideshow: [
    '............',
    '...#########',
    '...#.......#',
    '#########..#',
    '#.......#..#',
    '#..#....#..#',
    '#..##...#..#',
    '#..###..#..#',
    '#..##...####',
    '#..#....#...',
    '#########...',
    '............',
  ],
  settings: [
    '.....##.....',
    '..#.####.#..',
    '.##########.',
    '..########..',
    '.####..####.',
    '####....####',
    '####....####',
    '.####..####.',
    '..########..',
    '.##########.',
    '..#.####.#..',
    '.....##.....',
  ],
}
icons.lampOff = icons.lamp
icons.light = icons.lamp

const filled = (rows, x, y) => y >= 0 && y < rows.length && x >= 0 && x < rows[y].length && rows[y][x] !== '.'
/** Tone letter per cell, after automatic shading. */
export function shade(rows) {
  const n = Math.max(1, rows.length - 1)
  return rows.map((row, y) => [...row].map((ch, x) => {
    if (ch === '.') return '.'
    if (ch !== '#') return ch
    const diag = (x / n + y / n) / 2
    let tone = diag < 0.34 ? 0 : diag < 0.67 ? 1 : 2
    const hi = !filled(rows, x, y - 1) && !filled(rows, x - 1, y)
    const lo = !filled(rows, x, y + 1) && !filled(rows, x + 1, y)
    if (hi && !lo) tone = Math.max(0, tone - 1)
    if (lo && !hi) tone = Math.min(3, tone + 1)
    return ramp[tone]
  }).join(''))
}
export const iconCells = Object.fromEntries(Object.entries(icons).map(([kind, rows]) => [kind, shade(rows)]))
iconCells.lampOff = iconCells.lamp.map(row => [...row].map(ch => dimmed[ch] ?? ch).join(''))

/** Pixel size of an icon (cells × 2). */
export const iconSize = kind => (icons[kind]?.length ?? 6) * 2

// Run-length paths per tone. Cells are 2 × 2 px, offset 2 px into the box.
function runs(rows) {
  const byTone = new Map()
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      const ch = row[x]
      if (ch === '.') { x++; continue }
      const start = x
      while (row[x] === ch) x++
      const w = (x - start) * 2
      byTone.set(ch, (byTone.get(ch) ?? '') + 'M' + (start * 2 + 2) + ' ' + (y * 2 + 2) + 'h' + w + 'v2h-' + w + 'z')
    }
  })
  return [...byTone]
}
const dim = rows => rows.map(row => [...row].map(ch => dimmed[ch] ?? ch).join(''))
/** Per icon: [[tone letter, path], ...]. */
export const iconLayers = Object.fromEntries(Object.entries(iconCells).map(([kind, rows]) => [kind, runs(rows)]))
/** Dimmed variant: function off or waiting (for example Bluetooth not connected). */
export const iconLayersDim = Object.fromEntries(Object.entries(iconCells).map(([kind, rows]) => [kind, runs(dim(rows))]))
/** Single-colour silhouette per icon (for drawing on a solid accent fill). */
export const iconPaths = Object.fromEntries(Object.entries(iconCells).map(([kind, rows]) => [kind, runs(rows.map(r => r.replace(/[^.]/g, '#')))[0]?.[1] ?? '']))
