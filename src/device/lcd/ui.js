// LCD primitives: shapes, 1× pixel text, icons, touch targets and the
// shared position rail. Every coordinate is a whole native pixel.
import { createContext } from 'preact'
import { useContext } from 'preact/hooks'
import { html } from './html.js'
import { MenuArt } from './menu-art.js'
import { switchPosition } from '../model.js'
import { textGeometry, textWidth } from '../lcd-text.js'
import { tone, metrics } from '../lcd-theme.js'
import { iconCells, iconLevel, iconPaths, iconPalette, iconInkRows } from './icons.js'

// Raised keys and the focus pill carry a one-pixel inner rim, painted only
// when a theme sets --lcd-rim (the Ultra glass highlight). Flat surfaces
// (platters) never do; `glass` adds the rim to any other fill.
const glassFills = new Set([tone.raised, tone.focus])
export const Rect = ({x, y, w, h, fill, r = 0, glass = false, ...rest}) => {
  const body = html`<rect x=${x} y=${y} width=${w} height=${h} fill=${fill} rx=${r || undefined} ...${rest}/>`
  if (!(glass || glassFills.has(fill)) || w < 4 || h < 4) return body
  return html`${body}<rect x=${x + 0.5} y=${y + 0.5} width=${w - 1} height=${h - 1} rx=${Math.max(0, r - 0.5) || undefined} fill="none" stroke="var(--lcd-rim,none)" data-glass-rim="1"/>`
}

export const Line = ({x1, y1, x2, y2, color, width = 1}) =>
  html`<line x1=${Math.round(x1)} y1=${Math.round(y1)} x2=${Math.round(x2)} y2=${Math.round(y2)} stroke=${color} stroke-width=${width} stroke-linecap="round"/>`

/** One label in the BarToo pixel strike. `y` is the baseline. `size="small"`
 * marks secondary values and captions: they use the 10 px Latin strike when it
 * covers every character, otherwise the regular 12 px strike. */
export function Text({x, y, value, fill = tone.text, scale = 1, anchor = 'start', maxWidth, size, ...rest}) {
  const g = textGeometry(x, y, value, {scale, anchor, maxWidth, size})
  return html`<g data-lcd-text=${size ?? '1'} ...${rest} fill=${fill} transform=${'translate(' + g.left + ' ' + g.top + ') scale(' + g.scale + ')'}><desc>${g.original}</desc>${g.glyphs.map(glyph => html`<path transform=${'translate(' + glyph.x + ' ' + glyph.y + ')'} d=${glyph.d}/>`)}</g>`
}

/** Ink rows [top, bottom) of a label drawn with its baseline at `y`, for
 * alignment: descenders (g, y, p) are clipped one row under the baseline, so
 * the span is the body of the words that the eye centres on. */
export function textInk(value, y, size) {
  const g = textGeometry(0, y, value, {size})
  let top = Infinity, bottom = -Infinity
  for (const glyph of g.glyphs) for (const m of glyph.d.matchAll(/M-?[\d.]+ (-?[\d.]+)h-?[\d.]+v(-?[\d.]+)/g)) {
    const at = g.top + (glyph.y + Number(m[1])) * g.scale
    top = Math.min(top, at); bottom = Math.max(bottom, at + Number(m[2]) * g.scale)
  }
  if (size !== 'title') bottom = Math.min(bottom, y + 1)
  return top < bottom ? [top, bottom] : [y - 10, y]
}
/** The `y` that puts an icon's ink on the middle of a text ink span, so an
 * icon and the words beside it share one centre in every script. A half-pixel
 * tie goes up. */
export function iconYFor(kind, [top, bottom]) {
  const [r0, r1] = iconInkRows(kind)
  return Math.ceil((top + bottom) / 2 - 2 - (r0 + r1 + 1) / 2 - 0.5)
}

// Pixel icons: one flat grey each, drawn in 2 × 2 px cells
// (src/device/lcd/icons.js). The grey follows the function ladder; `level`
// overrides it ('w' current, 'l' action, 'm' structure, 'd' off), `dim`
// draws the off / waiting step, and `mono` draws the silhouette in `color`
// (for example ink on a solid accent fill). Every icon sits centred in a
// target of at least 32 px.
export const iconBitmaps = iconCells
export { iconPaths }
/** The ink box of an icon as drawn at (0, 0), paths' 2 px inset included. */
export function iconInk(kind) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (const m of (iconPaths[kind] ?? '').matchAll(/M(-?\d+) (-?\d+)h(\d+)/g)) {
    const x = +m[1], y = +m[2], w = +m[3]
    x0 = Math.min(x0, x); x1 = Math.max(x1, x + w); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1)
  }
  return {x0, x1, y0, y1}
}
/** Where to draw an icon so the middle of its ink sits on (cx, cy). */
export function centreIcon(kind, cx, cy) {
  const b = iconInk(kind)
  return {x: Math.round(cx - (b.x0 + b.x1) / 2), y: Math.round(cy - (b.y0 + b.y1) / 2)}
}

export function Icon({kind, x, y, color = tone.text, mono = false, dim = false, level, width: _stroke, ...rest}) {
  const transform = 'translate(' + x + ' ' + y + ')'
  if (mono) return html`<path data-icon=${kind} ...${rest} transform=${transform} fill=${color} d=${iconPaths[kind]}/>`
  const step = dim ? 'd' : level ?? iconLevel(kind)
  return html`<path data-icon=${kind} data-icon-tone=${step} ...${rest} transform=${transform} fill=${iconPalette[step]} d=${iconPaths[kind] ?? ''}/>`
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

// Position marks are grey, never the accent: the current position is one
// white mark and every other position one dark grey, so they stay visible
// without taking the eye.
const grey = ['#f4f1ea', '#87837a', '#504d47', '#36342f']
// The right-hand rail (scroll bar and carousel dots) matches the back chevron:
// one pixel wide, its lit mark in the same light action grey, the rest a step
// down the ladder, so it reads as quietly as the header keys.
const rail = {on: iconPalette.l, off: iconPalette.d, track: iconPalette.x}

/** Scroll bar for continuous lists: a one-pixel line whose lit part is the
 * visible share of the list at the scroll offset. An overscroll shortens it.
 * A light grey thumb (the back chevron's grey) on a dark track. */
export function Scrollbar({scroll, max, viewport, content, top, bottom}) {
  if (max <= 0) return null
  const track = bottom - top, over = scroll < 0 ? -scroll : scroll > max ? scroll - max : 0
  const thumb = Math.max(6, Math.round(track * viewport / content) - Math.round(over))
  const y = top + Math.round((track - thumb) * Math.min(1, Math.max(0, scroll / max)))
  const x = metrics.rail
  return html`<g data-scrollbar=${Math.round(Math.min(max, Math.max(0, scroll))) + '/' + max}>
    <${Rect} x=${x} y=${top} w=${1} h=${track} fill=${rail.track}/>
    <${Rect} x=${x} y=${y} w=${1} h=${thumb} fill=${rail.on} data-scroll-thumb="1"/>
  </g>`
}

/** Grey of a position mark `distance` steps away from the current one. */
export const markTone = distance => grey[Math.min(3, Math.abs(distance))]

/** Carousel dots for screens that switch as whole pages (settings groups,
 * albums, works): one pixel wide like the scroll bar, the current one a 1 × 5
 * bar in the back chevron's grey, the others 1 × 2 a step darker. */
export function Dots({index, count, cy = 64, opacity, backdrop = false}) {
  if (count < 2) return null
  const pitch = 4, active = 5, height = (count - 1) * pitch + active
  const top = Math.round(cy - height / 2), x = metrics.rail
  let y = top
  const dots = Array.from({length: count}, (_, i) => {
    const on = i === index, at = y
    y += on ? active + pitch - 2 : pitch
    return html`<${Rect} x=${x} y=${at} w=${1} h=${on ? active : 2} fill=${on ? rail.on : rail.off} data-dot=${on ? 'on' : 'off'}/>`
  })
  return html`<g data-carousel-dots=${index + 1 + '/' + count} opacity=${opacity}>
    ${backdrop ? html`<${Rect} x=${x - 2} y=${top - 3} w=${5} h=${height + 6} fill=${tone.screen} r=${3}/>` : null}
    ${dots}
  </g>`
}

export const switchWidth = 32
export function Switch({s,index,right,cy,on}) {
  const progress = switchPosition(s,index,on)
  return html`<g data-switch=${on?'on':'off'}>
    <${MenuArt} kind="switch" x=${right-switchWidth/2} y=${cy} progress=${progress}/>
  </g>`
}

export { textWidth }
