const headerBytes = 16
const recordBytes = 33
const codePoints = 65536
const magic = 'BTPIX16\0'

/** Decode the BarToo BMP strike: cell width, then 16 little-endian columns. */
export function createPixelFont(bytes) {
  const data = ArrayBuffer.isView(bytes)
    ? new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    : new DataView(bytes)
  if (data.byteLength !== headerBytes + codePoints * recordBytes ||
      ![...magic].every((char, i) => data.getUint8(i) === char.charCodeAt(0)) ||
      data.getUint32(8, true) !== codePoints || data.getUint32(12, true) !== recordBytes) {
    throw new Error('Invalid BarToo Pixel font header or length')
  }
  const cache = new Map()
  return {
    getGlyph(character) {
      if (typeof character !== 'string' || character.length !== 1) return null
      const cp = character.charCodeAt(0)
      if (cache.has(cp)) return cache.get(cp)
      const offset = headerBytes + cp * recordBytes
      const advance = data.getUint8(offset)
      if (!advance) return null
      if (advance !== 8 && advance !== 16) throw new Error('Invalid BarToo Pixel cell width')
      const columns = Uint16Array.from({length:16}, (_,x) => data.getUint16(offset + 1 + 2*x,true))
      const glyph = {advance,columns}
      cache.set(cp,glyph)
      return glyph
    }
  }
}

