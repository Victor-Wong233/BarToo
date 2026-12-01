// LCD primitives: shapes, 1× pixel text, icons, touch targets and the
// shared position rail. Every coordinate is a whole native pixel.
import { html } from './html.js'
import { textGeometry, textWidth } from '../lcd-text.js'
import { tone, metrics } from '../lcd-theme.js'

export const Rect = ({x, y, w, h, fill, r = 0, ...rest}) =>
  html`<rect x=${x} y=${y} width=${w} height=${h} fill=${fill} rx=${r || undefined} ...${rest}/>`

export const Line = ({x1, y1, x2, y2, color, width = 1}) =>
  html`<line x1=${Math.round(x1)} y1=${Math.round(y1)} x2=${Math.round(x2)} y2=${Math.round(y2)} stroke=${color} stroke-width=${width} stroke-linecap="round"/>`

/** One label in the BarToo pixel strike. `y` is the baseline. */
export function Text({x, y, value, fill = tone.text, scale = 1, anchor = 'start', maxWidth, ...rest}) {
  const g = textGeometry(x, y, value, {scale, anchor, maxWidth})
  return html`<g data-lcd-text="1" ...${rest} fill=${fill} transform=${'translate(' + g.left + ' ' + g.top + ') scale(' + g.scale + ')'}><desc>${g.original}</desc>${g.glyphs.map(glyph => html`<path transform=${'translate(' + glyph.x + ' ' + glyph.y + ')'} d=${glyph.d}/>`)}</g>`
}

// 16 px icon grid, 2 px strokes. Every icon sits centred in a target of at least 32 px.
export const iconPaths = {
  volume: '<path d="M1 5h3l4-3v12l-4-3H1z"/><path d="M11 5q3 3 0 6m2-8q5 5 0 10"/>',
  mute: '<path d="M1 5h3l4-3v12l-4-3H1z"/><path d="m11 6 4 4m0-4-4 4"/>',
  light: '<circle cx="8" cy="8" r="3"/><path d="M8 1v2m0 10v2M1 8h2m10 0h2M3 3l1.5 1.5m7 7L13 13m0-10-1.5 1.5m-7 7L3 13"/>',
  sun: '<circle cx="8" cy="8" r="3"/><path d="M8 1v2m0 10v2M1 8h2m10 0h2M3 3l1.5 1.5m7 7L13 13m0-10-1.5 1.5m-7 7L3 13"/>',
  lamp: '<path d="M5 10a4.5 4.5 0 1 1 6 0v2H5z"/><path d="M6 14.5h4"/>',
  back: '<path d="M10 3 5 8l5 5"/>',
  gear: '<circle cx="8" cy="8" r="2.2"/><path d="M8 1.5v2m0 9v2M1.5 8h2m9 0h2M3.4 3.4l1.4 1.4m6.4 6.4 1.4 1.4m0-9.2-1.4 1.4M4.8 11.2l-1.4 1.4"/>',
  chevron: '<path d="m6 4 4 4-4 4"/>',
  cycle: '<path d="M5 6 8 3l3 3M5 10l3 3 3-3"/>',
  check: '<path d="m3 8 3.5 3.5L13 5"/>',
  minus: '<path d="M4 8h8"/>',
  plus: '<path d="M4 8h8M8 4v8"/>',
  folder: '<path d="M1.5 13V3h4l1.5 2h7.5v8z"/>',
  albums: '<path d="M2 4h9v9H2z"/><path d="M5 1.5h9.5V11"/>',
  play: '<path d="M4 2.5v11l9-5.5z"/>',
  single: '<path d="M2 3h12v10H2z"/><path d="m2 11 4-4 3 3 2-2 3 3"/>',
  sliders: '<path d="M2 4h12M2 8h12M2 12h12"/><path d="M5 2.5v3m6 1v3M7 10.5v3"/>',
  // Module glyphs for the module capsule.
  clock: '<circle cx="8" cy="8" r="6.5"/><path d="M8 4.5V8l2.5 1.5"/>',
  photo: '<rect x="1.5" y="2.5" width="13" height="11" rx="2"/><path d="m2 12 4-4 3 3 2-2 3.5 3.5"/><circle cx="11" cy="6" r=".8"/>',
  pixel: '<path d="M2 2h5v5H2zM9 2h5v5H9zM2 9h5v5H2zM9 9h5v5H9z"/>',
  lyrics: '<path d="M6 12V3l8-1.5v9"/><circle cx="4" cy="12" r="2"/><circle cx="12" cy="10.5" r="2"/>',
  settings: '<path d="M2 4h12M2 12h12"/><circle cx="5.5" cy="4" r="1.6"/><circle cx="10.5" cy="12" r="1.6"/><path d="M2 8h12"/><circle cx="8" cy="8" r="1.6"/>'
}

export const Icon = ({kind, x, y, color = tone.accent, width = 2, ...rest}) =>
  html`<g ...${rest} transform=${'translate(' + x + ' ' + y + ')'} fill="none" stroke=${color} stroke-width=${width} stroke-linecap="round" stroke-linejoin="round" dangerouslySetInnerHTML=${{__html: iconPaths[kind]}}/>`

/** A touch target: the first child rect is the exact hit box (tests and hit
 * testing read it), the rest is the drawing inside it. */
export const Hit = ({attrs, x, y, w, h, children}) =>
  html`<g ...${attrs}><rect x=${x} y=${y} width=${w} height=${h} fill="transparent"/>${children}</g>`

/** Vertical position rail at the right edge: one meaning everywhere,
 * "where am I among the items of this level". */
export function Rail({index, count, top, bottom, opacity, backdrop = false}) {
  if (count < 2) return null
  const height = bottom - top, thumb = Math.max(6, Math.round(height / count))
  const y = top + Math.round((height - thumb) * index / (count - 1))
  const x = metrics.rail
  return html`<g data-position-rail=${index + 1 + '/' + count} opacity=${opacity}>
    ${backdrop ? html`<${Rect} x=${x - 3} y=${top - 3} w=${8} h=${height + 6} fill=${tone.bg} r=${4} fill-opacity=".72"/>` : null}
    <${Rect} x=${x} y=${top} w=${2} h=${height} fill=${tone.track} r=${1}/>
    <${Rect} x=${x} y=${y} w=${2} h=${thumb} fill=${tone.accent} r=${1} data-rail-thumb="1"/>
  </g>`
}

export const Switch = ({x, cy, on}) => html`<g data-switch=${on ? 'on' : 'off'}>
  <${Rect} x=${x} y=${cy - 7} w=${26} h=${14} fill=${on ? tone.accent : tone.track} r=${7}/>
  <circle cx=${on ? x + 19 : x + 7} cy=${cy} r="5" fill=${on ? tone.ink : tone.text}/>
</g>`

export { textWidth }
