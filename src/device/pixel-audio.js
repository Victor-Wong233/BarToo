// Local music is decoded off the output graph. Only the short sequence of
// normalised 16-band levels is retained by the pixel display.
const rate = 32000
const hop = rate / 10
const size = 4096
const bands = [30, 45, 65, 95, 140, 210, 310, 460, 680, 1000, 1500, 2200, 3300, 4900, 7200, 10800, 16000]
const bins = bands.map(hz => Math.ceil(hz * size / rate))

// Reuse one radix-2 FFT and its lookup tables across the whole track.
function spectrum(left, right) {
  const real = new Float32Array(size), imag = new Float32Array(size)
  const reversed = new Uint16Array(size), hann = new Float32Array(size)
  const cos = new Float32Array(size / 2), sin = new Float32Array(size / 2)
  for (let i = 0; i < size; i++) {
    const angle = 2 * Math.PI * i / size
    reversed[i] = (reversed[i >> 1] >> 1) | ((i & 1) * size / 2)
    hann[i] = (1 - Math.cos(angle)) / 2
    if (i < size / 2) {
      cos[i] = Math.cos(angle)
      sin[i] = -Math.sin(angle)
    }
  }
  return start => {
    // Centre the Hann window over this 100 ms interval. Pack stereo into
    // one complex transform to avoid losing out-of-phase content to a mix.
    const from = start - (size - hop) / 2
    for (let i = 0; i < size; i++) {
      const j = from + i, k = reversed[i]
      real[k] = (left[j] ?? 0) * hann[i]
      imag[k] = (right[j] ?? 0) * hann[i]
    }
    for (let width = 2; width <= size; width *= 2) {
      const half = width / 2, step = size / width
      for (let base = 0; base < size; base += width) {
        for (let i = base, t = 0; i < base + half; i++, t += step) {
          const j = i + half
          const a = real[j] * cos[t] - imag[j] * sin[t]
          const b = real[j] * sin[t] + imag[j] * cos[t]
          real[j] = real[i] - a
          imag[j] = imag[i] - b
          real[i] += a
          imag[i] += b
        }
      }
    }
    // Opposite bins together give the sum of left and right power. The
    // Hann window's mean square is 3/8. Show the top 60 dB of dynamic range.
    const levels = []
    for (let band = 0; band < bins.length - 1; band++) {
      let energy = 0
      for (let k = bins[band]; k < bins[band + 1]; k++) {
        const mirror = size - k
        energy += real[k] ** 2 + imag[k] ** 2 + real[mirror] ** 2 + imag[mirror] ** 2
      }
      const power = energy / (size * size * 3 / 8)
      levels.push(power > 1e-6 ? Math.min(1, 1 + Math.log10(power) / 6) : 0)
    }
    return levels
  }
}

/** @param {File} file @returns {Promise<number[][]>} 10 frames/s, bass to treble. */
export async function analyzePixelAudio(file) {
  if (!file?.size || file.size > 20 * 1024 * 1024) throw new RangeError('Expected a nonempty audio file up to 20 MiB')
  const Offline = globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext
  if (!Offline) throw new Error('Offline audio decoding is unavailable in this browser')
  const context = new Offline(1, 1, rate)
  const audio = await context.decodeAudioData(await file.arrayBuffer())
  if (!audio.length || audio.duration > 300) throw new RangeError('Expected up to five minutes of audio')
  const left = audio.getChannelData(0)
  const analyze = spectrum(left, audio.numberOfChannels > 1 ? audio.getChannelData(1) : left)
  const frames = []
  let lastYield = performance.now()
  for (let i = 0; i < audio.length; i += hop) {
    frames.push(analyze(i))
    if (performance.now() - lastYield > 12) {
      await new Promise(resolve => setTimeout(resolve, 0))
      lastYield = performance.now()
    }
  }
  return frames
}
