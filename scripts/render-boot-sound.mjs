// Renders the code-drawn boot sound (src/device/boot-sound.js) to a WAV file
// the simulator plays with the boot animation: node scripts/render-boot-sound.mjs
// Needs the dev server (npm run dev). Mono, 22.05 kHz, 16-bit, 8 s.
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { localUrl } from './dev-port.mjs'

const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  await page.goto(localUrl('/'))
  const base64 = await page.evaluate(async () => {
    const { playBootSound } = await import('/src/device/boot-sound.js')
    const rate = 22050, seconds = 8
    const ctx = new OfflineAudioContext(1, rate * seconds, rate)
    playBootSound(ctx).setLevel(100, false)
    const data = (await ctx.startRendering()).getChannelData(0)
    let peak = 0
    for (const v of data) peak = Math.max(peak, Math.abs(v))
    const scale = peak > 0 ? 0.89 / peak : 1
    const bytes = new DataView(new ArrayBuffer(44 + data.length * 2))
    const text = (at, s) => [...s].forEach((c, i) => bytes.setUint8(at + i, c.charCodeAt(0)))
    text(0, 'RIFF'); bytes.setUint32(4, 36 + data.length * 2, true); text(8, 'WAVEfmt ')
    bytes.setUint32(16, 16, true); bytes.setUint16(20, 1, true); bytes.setUint16(22, 1, true)
    bytes.setUint32(24, rate, true); bytes.setUint32(28, rate * 2, true); bytes.setUint16(32, 2, true); bytes.setUint16(34, 16, true)
    text(36, 'data'); bytes.setUint32(40, data.length * 2, true)
    data.forEach((v, i) => bytes.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, v * scale)) * 32767), true))
    let out = ''
    const u8 = new Uint8Array(bytes.buffer)
    for (let i = 0; i < u8.length; i += 0x8000) out += String.fromCharCode(...u8.subarray(i, i + 0x8000))
    return btoa(out)
  })
  const file = new URL('../src/device/audio/boot-sound.wav', import.meta.url)
  await writeFile(file, Buffer.from(base64, 'base64'))
  console.log('Wrote ' + file.pathname)
} finally { await browser.close() }
