// Pixel icons, one flat grey each. Every icon is drawn in 2 × 2 LCD pixel
// cells: small icons are 6 × 6 cells (12 × 12 px, the same footprint as
// before), large icons (photo overlay) are 12 × 12 cells (24 × 24 px).
//
// Monochrome: on a 0.22 mm pixel a per-cell bevel turns to noise, so each
// icon is a single tone. The tone follows the function ladder:
//   w  current / active: knob and key feedback, the selected check, the
//      focused photo key, the active light effect
//   l  available action: photo keys, the gear, idle light effects
//   m  structure: back, chevron, plus, minus, empty-state art
//   d  off or waiting: light off, Bluetooth not connected, no media session
// Cells: any character other than `.` is lit.

export const iconPalette = {
  w: '#f4f1ea', // L1 current / active
  l: '#c4bfb5', // L2 available action
  m: '#87837a', // L3 structure
  d: '#504d47', // L4 off / waiting
  x: '#36342f'  // unlit
}
/** Function ladder, brightest first. */
export const iconLadder = ['w', 'l', 'm', 'd']

export const icons = {
  // Structural marks.
  back: ['...##.', '..##..', '.##...', '.##...', '..##..', '...##.'],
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
  breathe: ['.####.', '#....#', '#.##.#', '#.##.#', '#....#', '.####.'],
  flow: ['#..#..', '.#..#.', '..#..#', '#..#..', '.#..#.', '..#..#'],
  flash: ['...##.', '..##..', '.####.', '..##..', '.##...', '.#....'],
  rainbow: ['......', '.####.', '#....#', '#.##.#', '#.##.#', '......'],
  wave: ['.#...#', '#.#.#.', '...#..', '.#...#', '#.#.#.', '...#..'],
  sparkle: ['..#...', '..#..#', '#####.', '..#...', '..#..#', '#.....'],
  chase: ['##....', '##....', '..##..', '..##..', '....##', '....##'],
  beat: ['......', '...#..', '.#.#..', '.#.#.#', '##.###', '######'],
  // Empty states.
  photo: ['######', '#...##', '#....#', '#.#..#', '####.#', '######'],
  pixel: ['#.#.#.', '.#.#.#', '#.#.#.', '.#.#.#', '#.#.#.', '.#.#.#'],
  lyrics: ['..####', '..#..#', '..#..#', '.##.##', '###.##', '.#....'],
  // Photo popup: large icons, 12 × 12 cells.
  album: [
    '............',
    '...########.',
    '...#......#.',
    '.########.#.',
    '.#......#.#.',
    '.#......#.#.',
    '.#..#...#.#.',
    '.#.###..###.',
    '.#.####.#...',
    '.#......#...',
    '.########...',
    '............',
  ],
  nowPlaying: [
    '............',
    '............',
    '.##########.',
    '.#........#.',
    '.#..##....#.',
    '.#..####..#.',
    '.#..####..#.',
    '.#..##....#.',
    '.#........#.',
    '.##########.',
    '............',
    '............',
  ],
  single: [
    '............',
    '............',
    '.##########.',
    '.#........#.',
    '.#.....##.#.',
    '.#.....##.#.',
    '.#..#.....#.',
    '.#.###....#.',
    '.#######..#.',
    '.##########.',
    '............',
    '............',
  ],
  slideshow: [
    '............',
    '...########.',
    '...#......#.',
    '.########.#.',
    '.#......#.#.',
    '.#..#...#.#.',
    '.#..##..#.#.',
    '.#..###.###.',
    '.#..##..#...',
    '.#..#...#...',
    '.########...',
    '............',
  ],
  settings: [
    '............',
    '............',
    '.##########.',
    '.#....#...#.',
    '.#.######.#.',
    '.#....#...#.',
    '.#..#.....#.',
    '.#.######.#.',
    '.#..#.....#.',
    '.##########.',
    '............',
    '............',
  ],
}
icons.lampOff = icons.lamp
icons.light = icons.lamp

// Default tone per icon, from the function ladder.
const level = {
  back: 'l', chevron: 'm', minus: 'm', plus: 'm', check: 'w', gear: 'l',
  volume: 'w', mute: 'w', lamp: 'w', light: 'w', lampOff: 'd', usb: 'w', bluetooth: 'w', previous: 'w', next: 'w', power: 'w',
  breathe: 'l', flow: 'l', flash: 'l', rainbow: 'l', wave: 'l', sparkle: 'l', chase: 'l', beat: 'l',
  photo: 'm', pixel: 'm', lyrics: 'm',
  album: 'l', nowPlaying: 'l', single: 'l', slideshow: 'l', settings: 'l',
}
export const iconLevel = kind => level[kind] ?? 'l'

/** Lit cells per icon, each in the icon's default tone. */
export const iconCells = Object.fromEntries(Object.entries(icons).map(([kind, rows]) =>
  [kind, rows.map(row => row.replace(/[^.]/g, iconLevel(kind)))]))

/** Pixel size of an icon (cells × 2). */
export const iconSize = kind => (icons[kind]?.length ?? 6) * 2

// Run-length path of the lit cells. Cells are 2 × 2 px, offset 2 px into the box.
function path(rows) {
  let d = ''
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      if (row[x] === '.') { x++; continue }
      const start = x
      while (x < row.length && row[x] !== '.') x++
      const w = (x - start) * 2
      d += 'M' + (start * 2 + 2) + ' ' + (y * 2 + 2) + 'h' + w + 'v2h-' + w + 'z'
    }
  })
  return d
}
/** Single-colour silhouette per icon. */
export const iconPaths = Object.fromEntries(Object.entries(icons).map(([kind, rows]) => [kind, path(rows)]))
/** Per icon: [[tone letter, path]] in the default tone. */
export const iconLayers = Object.fromEntries(Object.keys(icons).map(kind => [kind, [[iconLevel(kind), iconPaths[kind]]]]))
/** Off / waiting variant: the bottom step of the ladder. */
export const iconLayersDim = Object.fromEntries(Object.keys(icons).map(kind => [kind, [['d', iconPaths[kind]]]]))
