// LCD primitives: shapes, 1× pixel text, icons, touch targets and the
// shared position rail. Every coordinate is a whole native pixel.
import { createContext } from 'preact'
import { useContext } from 'preact/hooks'
import { html } from './html.js'
import { textGeometry, textWidth } from '../lcd-text.js'
import { tone, metrics } from '../lcd-theme.js'
import { icons, iconLayers, iconPaths, iconPalette } from './icons.js'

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

// Pixel icons: 12 × 12 colour bitmaps (src/device/lcd/icons.js) centred in
// the 16 px icon box, drawn as whole-pixel runs so edges stay crisp at every
// integer zoom. `#` cells take `color`; `mono` draws the whole silhouette in
// `color` (for example ink on a solid lime fill). Every icon sits centred in
// a target of at least 32 px.
export const iconBitmaps = icons
export { iconPaths }

export function Icon({kind, x, y, color = tone.accent, mono = false, width: _stroke, ...rest}) {
  const layers = iconLayers[kind] ?? []
  const transform = 'translate(' + x + ' ' + y + ')'
  if (mono || layers.every(([ch]) => ch === '#'))
    return html`<path data-icon=${kind} ...${rest} transform=${transform} fill=${color} d=${iconPaths[kind]}/>`
  return html`<g data-icon=${kind} ...${rest} transform=${transform}>${layers.map(([ch, d]) => html`<path fill=${ch === '#' ? color : iconPalette[ch]} d=${d}/>`)}</g>`
}

/** A touch target: the first child rect is the exact hit box (tests and hit
 * testing read it), the rest is the drawing inside it. */
export function Hit({attrs, x, y, w, h, children}) {
  // Rows sliding past a list edge keep their drawing but carry no target.
  if (!useContext(Targets)) return html`<g>${children}</g>`
  return html`<g ...${attrs}><rect x=${x} y=${y} width=${w} height=${h} fill="transparent"/>${children}</g>`
}
const Targets = createContext(true)
export const HitsOff = ({children}) => html`<${Targets.Provider} value=${false}>${children}</${Targets.Provider}>`

/** Scroll bar for continuous lists: a one-pixel line whose lit part is the
 * visible share of the list at the scroll offset. An overscroll shortens it. */
export function Scrollbar({scroll, max, viewport, content, top, bottom}) {
  if (max <= 0) return null
  const track = bottom - top, over = scroll < 0 ? -scroll : scroll > max ? scroll - max : 0
  const thumb = Math.max(6, Math.round(track * viewport / content) - Math.round(over))
  const y = top + Math.round((track - thumb) * Math.min(1, Math.max(0, scroll / max)))
  const x = metrics.rail
  return html`<g data-scrollbar=${Math.round(Math.min(max, Math.max(0, scroll))) + '/' + max}>
    <${Rect} x=${x} y=${top} w=${1} h=${track} fill=${tone.line}/>
    <${Rect} x=${x} y=${y} w=${1} h=${thumb} fill=${tone.accent} data-scroll-thumb="1"/>
  </g>`
}

/** Carousel dots for screens that switch as whole pages (settings groups,
 * photos, works): 2 px dots, the current one a 5 px lime bar. Just visible. */
export function Dots({index, count, cy = 64, opacity, backdrop = false}) {
  if (count < 2) return null
  const pitch = 4, active = 5, height = (count - 1) * pitch + active
  const top = Math.round(cy - height / 2), x = metrics.rail - 1
  let y = top
  const dots = Array.from({length: count}, (_, i) => {
    const on = i === index, at = y
    y += on ? active + pitch - 2 : pitch
    return html`<${Rect} x=${x} y=${at} w=${2} h=${on ? active : 2} fill=${on ? tone.accent : tone.track} data-dot=${on ? 'on' : 'off'}/>`
  })
  return html`<g data-carousel-dots=${index + 1 + '/' + count} opacity=${opacity}>
    ${backdrop ? html`<${Rect} x=${x - 2} y=${top - 3} w=${6} h=${height + 6} fill=${tone.bg} r=${3}/>` : null}
    ${dots}
  </g>`
}

export const Switch = ({x, cy, on}) => html`<g data-switch=${on ? 'on' : 'off'}>
  <${Rect} x=${x} y=${cy - 7} w=${26} h=${14} fill=${on ? tone.accent : tone.track} r=${7}/>
  <circle cx=${on ? x + 19 : x + 7} cy=${cy} r="5" fill=${on ? tone.ink : tone.text}/>
</g>`

export { textWidth }
