import { createPixelFont } from './pixel-font.js'

const fontFile = 'bartoo-pixel-16.bin'
async function readFont() {
  if (typeof document === 'undefined') {
    // The model's Node tests render the same SVG using the shipping BIN.
    const fs = process.getBuiltinModule('node:fs')
    return fs.promises.readFile(new URL(['../..', 'public', 'fonts', fontFile].join('/'), import.meta.url))
  }
  const root = new URL(document.querySelector('meta[name="bartoo-root"]')?.content ?? import.meta.env.BASE_URL, document.baseURI)
  const url = new URL('fonts/' + fontFile, root)
  const response = await fetch(url)
  if (!response.ok) throw new Error('无法加载 LCD 点阵字库，HTTP ' + response.status)
  return response.arrayBuffer()
}

const font = createPixelFont(await readFont())
const replacement = font.getGlyph('�') ?? font.getGlyph('?')
const outlines = new WeakMap()
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]))
const glyphFor = character => font.getGlyph(character) ?? replacement
const segmenter = new Intl.Segmenter(undefined,{granularity:'grapheme'})
function shape(cluster) {
  let advance=0, base=0
  const positions=[]
  const characters=cluster.replaceAll('ำ','ํา').replace(/([\u0e48-\u0e4b])\u0e4d/gu,'ํ$1')
  for(const ch of characters){
    if(/\p{M}/u.test(ch) && advance){
      // The upstream HEX font contains free-standing mark pixels. Composite
      // them on the previous cell; upper vowels and tones occupy distinct rows.
      const glyph=glyphFor(ch)
      positions.push({glyph,x:Math.max(base,advance-glyph.advance),y:0})
    }else{
      const glyph=glyphFor(ch)
      base=advance
      positions.push({glyph,x:base,y:0})
      advance+=glyph.advance
    }
  }
  return {advance,positions}
}

function shapedText(value) {
  const normalized=String(value).normalize('NFC')
  const clusters=/[\p{M}\u0e33]/u.test(normalized) ? [...segmenter.segment(normalized)].map(s=>s.segment) : [...normalized]
  return clusters.map(shape)
}

function outline(glyph) {
  if (outlines.has(glyph)) return outlines.get(glyph)
  let path = ''
  for (let y = 0; y < 16; y++) {
    const bit = 1 << y
    let x = 0
    while (x < 16) {
      if (!(glyph.columns[x] & bit)) { x++; continue }
      const left = x++
      while (x < 16 && (glyph.columns[x] & bit)) x++
      const width = x - left
      path += `M${left} ${y}h${width}v1h-${width}z`
    }
  }
  outlines.set(glyph, path)
  return path
}

export function textWidth(value) {
  return shapedText(value).reduce((sum,cluster)=>sum+cluster.advance,0)
}

// Positions and scaling are in whole native LCD pixels. Row 12 is the
// Latin baseline in the supplied strike, and descenders can use rows 13–15.
function layout(x, baseline, value, {scale = 1, anchor = 'start', maxWidth} = {}) {
  const original = String(value)
  const limit = maxWidth ?? (anchor === 'end' ? x : anchor === 'middle' ? 2 * Math.min(x, 160 - x) : 160 - x)
  let clusters=shapedText(original)
  let width=clusters.reduce((sum,cluster)=>sum+cluster.advance,0)
  while (scale > 1 && width * scale > limit) scale--
  if (width > limit) {
    const ellipsis = shape('…')
    let used = ellipsis.advance, count=0
    for (const cluster of clusters) {
      if (used + cluster.advance > limit) break
      used += cluster.advance
      count++
    }
    clusters = limit>=ellipsis.advance ? [...clusters.slice(0,count),ellipsis] : []
    width = used
  }
  const left = Math.round(x - (anchor === 'end' ? width * scale : anchor === 'middle' ? width * scale / 2 : 0))
  return {original, clusters, scale, left, top: baseline - 13 * scale, width}
}

export function pixelText(x, baseline, value, fill, options = {}) {
  const {original, clusters, scale, left, top} = layout(x, baseline, value, options)
  let pen = 0, paths = ''
  for (const cluster of clusters) {
    for(const {glyph,x,y} of cluster.positions){
      const d=outline(glyph)
      if(d)paths+='<path transform="translate('+(pen+x)+' '+y+')" d="'+d+'"/>'
    }
    pen+=cluster.advance
  }
  return `<g data-lcd-text="" ${options.attribute ?? ''} fill="${fill}" transform="translate(${left} ${top}) scale(${scale})"><desc>${escape(original)}</desc>${paths}</g>`
}

/** Same layout as pixelText, as data for the component renderer: one
 * outline per glyph cell, offset by its pen position. */
export function textGeometry(x, baseline, value, options = {}) {
  const {original, clusters, scale, left, top, width} = layout(x, baseline, value, options)
  let pen = 0
  const glyphs = []
  for (const cluster of clusters) {
    for (const {glyph, x: gx, y: gy} of cluster.positions) {
      const d = outline(glyph)
      if (d) glyphs.push({x: pen + gx, y: gy, d})
    }
    pen += cluster.advance
  }
  return {original, scale, left, top, width, glyphs}
}
