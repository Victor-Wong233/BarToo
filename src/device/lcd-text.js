import { createPixelFont, createSparseStrike } from './pixel-font.js'

async function readFont(fontFile) {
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

// Main 12 px strike, regional Han forms for Traditional Chinese and Japanese
// (only the glyphs that differ from the Simplified build), and the 10 px
// Latin/Greek/Cyrillic strike for secondary values and captions.
const [main, hant, ja, small] = await Promise.all(['bartoo-lcd-12.bin', 'bartoo-lcd-12-zh-hant.bin', 'bartoo-lcd-12-ja.bin', 'bartoo-lcd-10.bin'].map(readFont))
const font = createPixelFont(main)
const regional = {'zh-Hant': createSparseStrike(hant), ja: createSparseStrike(ja)}
const smallFont = createSparseStrike(small)
const replacement = font.getGlyph('�') ?? font.getGlyph('?')
const outlines = new WeakMap()
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]))
let overlay = null
/** Han unification: the same code point is drawn in the device language's
 * regional form. The renderer sets this before it lays out a screen. */
export function setTextLocale(locale) {
  overlay = regional[/^zh-(Hant|TW|HK|MO)/i.test(locale ?? '') ? 'zh-Hant' : String(locale ?? '').split('-')[0]] ?? null
}
const glyphFor = character => overlay?.getGlyph(character) ?? font.getGlyph(character) ?? replacement
const smallGlyph = character => smallFont.getGlyph(character)
/** True when every character has a 10 px glyph, so the whole label can use it. */
export const fitsSmall = value => [...String(value).normalize('NFC')].every(ch => smallFont.getGlyph(ch))
const segmenter = new Intl.Segmenter(undefined,{granularity:'grapheme'})
function shape(cluster, lookup = glyphFor) {
  let advance=0, base=0
  const positions=[]
  const characters=cluster.replaceAll('ำ','ํา').replace(/([\u0e48-\u0e4b])\u0e4d/gu,'ํ$1')
  for(const ch of characters){
    if(/\p{M}/u.test(ch) && advance){
      // The upstream HEX font contains free-standing mark pixels. Composite
      // them on the previous cell; upper vowels and tones occupy distinct rows.
      const glyph=lookup(ch)
      positions.push({glyph,x:Math.max(base,advance-glyph.advance),y:0})
    }else{
      const glyph=lookup(ch)
      base=advance
      positions.push({glyph,x:base,y:0})
      advance+=glyph.advance
    }
  }
  return {advance,positions}
}

const wide=/^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\u3000-\u303f\uff01-\uff60\u30fc]$/u
// size 'small' draws with the 10 px strike when it covers the whole label,
// otherwise the label keeps the 12 px strike (never a mix within one label).
function shapedText(value, size) {
  const normalized=String(value).normalize('NFC')
  const lookup=size==='small' && fitsSmall(normalized) ? smallGlyph : glyphFor
  const clusters=/[\p{M}\u0e33]/u.test(normalized) ? [...segmenter.segment(normalized)].map(s=>s.segment) : [...normalized]
  const shaped=clusters.map(cluster=>shape(cluster, lookup))
  // LIGHT and EQ captions use the native main glyphs. Give adjoining
  // full-width characters one extra pixel of separation on these pages.
  const tracking=size==='title'?2:1
  for(let i=0;i<shaped.length-1;i++)
    if(wide.test(clusters[i]) && wide.test(clusters[i+1])) shaped[i]={...shaped[i],advance:shaped[i].advance+tracking}
  return shaped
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

export function textWidth(value, size) {
  return shapedText(value, size).reduce((sum,cluster)=>sum+cluster.advance,0)
}

// Positions and scaling are in whole native LCD pixels. Row 12 is the
// Latin baseline in the supplied strike, and descenders can use rows 13–15.
function layout(x, baseline, value, {scale = 1, anchor = 'start', maxWidth, size} = {}) {
  const original = String(value)
  const limit = maxWidth ?? (anchor === 'end' ? x : anchor === 'middle' ? 2 * Math.min(x, 160 - x) : 160 - x)
  let clusters=shapedText(original, size)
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
