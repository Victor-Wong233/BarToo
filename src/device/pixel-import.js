// module.pixel. Decode locally into the same native-size PNG frames as App
// delivery. Inspect the actual container before allocating a bitmap.
import { pixelSizes } from './pixel-library.js'

function invalid(code) {
  const error = new Error('Pixel import: ' + code)
  error.code = code
  throw error
}

function checkSize(width, height) {
  if (width !== height || !pixelSizes.includes(width)) invalid('size')
}

function inspect(buffer) {
  const bytes = new DataView(buffer)
  const tag = (offset, length = 4) => String.fromCharCode(...new Uint8Array(buffer, offset, length))
  if (bytes.byteLength < 12) invalid('type')
  if (tag(0, 6) === 'GIF89a' || tag(0, 6) === 'GIF87a') {
    checkSize(bytes.getUint16(6, true), bytes.getUint16(8, true))
    return 'image/gif'
  }
  if (bytes.getUint32(0) === 0x89504e47 && bytes.getUint32(4) === 0x0d0a1a0a && tag(12) === 'IHDR') {
    checkSize(bytes.getUint32(16), bytes.getUint32(20))
    // APNG must not turn into a still image on the PNG fallback path.
    for (let i = 8; i + 12 <= buffer.byteLength; i += 12 + bytes.getUint32(i)) {
      const chunk = tag(i + 4)
      if (chunk === 'acTL') invalid('type')
      if (chunk === 'IDAT') return 'image/png'
    }
    invalid('decode')
  }
  if (tag(0) === 'RIFF' && tag(8) === 'WEBP') {
    const format = tag(12)
    if (format === 'VP8X') {
      const uint24 = i => bytes.getUint16(i, true) + (bytes.getUint8(i + 2) << 16)
      checkSize(uint24(24) + 1, uint24(27) + 1)
      if (bytes.getUint8(20) & 2) return 'image/webp'
    } else if (format === 'VP8L') {
      const wh = bytes.getUint32(21, true)
      checkSize((wh & 0x3fff) + 1, ((wh >>> 14) & 0x3fff) + 1)
    } else if (format === 'VP8 ') {
      checkSize(bytes.getUint16(26, true) & 0x3fff, bytes.getUint16(28, true) & 0x3fff)
    } else invalid('type')
    return 'image/webp-still'
  }
  invalid('type')
}

// Pick a visible colour from the artwork, avoiding transparent or dark backdrops.
function representative(ctx, size) {
  const pixels = ctx.getImageData(0, 0, size, size).data
  const weights = new Map()
  let best = 0, hue = '#ffae64'
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2], a = pixels[i + 3]
    const high = Math.max(r, g, b), chroma = high - Math.min(r, g, b)
    if (high < 32 || a < 64) continue
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
    const weight = (weights.get(key) ?? 0) + high * (32 + chroma) * a
    weights.set(key, weight)
    if (weight > best) {
      best = weight
      hue = '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')
    }
  }
  return hue
}

export async function decodePixelFile(file) {
  if (!file?.size || file.size > 4 * 1024 * 1024) invalid('file-limit')
  let decoder
  try {
    const buffer = await file.arrayBuffer()
    const type = inspect(buffer)
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    const name = (file.name || '').replace(/\.[^.]+$/, '').trim().slice(0, 96) || 'Pixel'
    const frames = [], delays = []
    let size, hue
    function append(image) {
      try {
        const w = image.displayWidth ?? image.width, h = image.displayHeight ?? image.height
        checkSize(w, h)
        if (!frames.length) canvas.width = canvas.height = size = w
        if (size !== w) invalid('size')
        ctx.clearRect(0, 0, size, size)
        ctx.drawImage(image, 0, 0)
        if (!frames.length) hue = representative(ctx, size)
        frames.push(canvas.toDataURL('image/png'))
        delays.push(Math.max(10, Math.min(60000, Math.round((image.duration ?? 125000) / 1000))))
      } finally {
        image.close()
      }
    }
    if (type === 'image/png' || type === 'image/webp-still') {
      append(await createImageBitmap(file))
    } else {
      if (!globalThis.ImageDecoder || !await ImageDecoder.isTypeSupported(type)) invalid('animation-unavailable')
      decoder = new ImageDecoder({data: buffer, type, preferAnimation: true})
      await decoder.tracks.ready
      await decoder.completed
      const count = decoder.tracks.selectedTrack?.frameCount
      if (!count || count > 240) invalid('frames')
      for (let i = 0; i < count; i++) {
        const {image} = await decoder.decode({frameIndex:i})
        append(image)
      }
    }
    return {name, size, hue, frames, delays}
  } catch (error) {
    if (typeof error.code === 'string') throw error
    invalid('decode')
  } finally {
    decoder?.close()
  }
}
