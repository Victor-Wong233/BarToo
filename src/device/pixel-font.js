const headerBytes = 16
const recordBytes = 33
const codePoints = 65536
// BTPIX16: Unifont strike (8 or 16 px cells). BTLCD12: the LCD strike, 12 px
// glyphs with proportional widths on the same 16-row grid.
const magics = ['BTPIX16\0', 'BTLCD12\0']

/** Decode a BarToo BMP strike: cell width, then 16 little-endian columns. */
export function createPixelFont(bytes) {
  const data = ArrayBuffer.isView(bytes)
    ? new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    : new DataView(bytes)
  if (data.byteLength !== headerBytes + codePoints * recordBytes ||
      !magics.some(magic => [...magic].every((char, i) => data.getUint8(i) === char.charCodeAt(0))) ||
      data.getUint32(8, true) !== codePoints || data.getUint32(12, true) !== recordBytes) {
    throw new Error('Invalid BarToo Pixel font header or length')
  }
  const proportional = data.getUint8(2) === 'L'.charCodeAt(0)
  const cache = new Map()
  return {
    getGlyph(character) {
      if (typeof character !== 'string' || character.length !== 1) return null
      const cp = character.charCodeAt(0)
      if (cache.has(cp)) return cache.get(cp)
      const offset = headerBytes + cp * recordBytes
      const advance = data.getUint8(offset)
      if (!advance) return null
      if (proportional ? advance > 16 : advance !== 8 && advance !== 16) throw new Error('Invalid BarToo Pixel cell width')
      const columns = Uint16Array.from({length:16}, (_,x) => data.getUint16(offset + 1 + 2*x,true))
      const glyph = {advance,columns}
      cache.set(cp,glyph)
      return glyph
    }
  }
}

