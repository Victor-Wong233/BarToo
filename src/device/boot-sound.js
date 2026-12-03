// Boot sound for the simulator, synthesised with Web Audio and timed to the
// boot animation (src/device/lcd/boot.js, 8 s):
//   0 / 0.2 s   a power-on blip, then a soft rising hum with the scan line
//   1.0–1.6 s   one beep per part checked, each a step higher
//   1.9–2.9 s   a calibration sweep from low to high, then a low thump
//   2.8–3.4 s   data ticks as the network nodes light up
//   3.5–4.0 s   a rising sweep as the aurora gathers into a line
//   4.0 s       an impact and a bright chord as the logo opens
//   4.5–7.0 s   a pad with a soft kick on every beat, shimmer at each glint
//   7.0–7.8 s   a falling arpeggio, then a ready ping as the dot goes out
// The master gain follows the device volume while it plays (turning VOL
// during the animation is heard), and mute silences it.

const chord = [261.63, 329.63, 392.0, 493.88] // C major 7

export function playBootSound(ctx) {
  const t0 = ctx.currentTime + 0.02
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  const nodes = []
  const tone = (type, freq, start, dur, peak, { attack = 0.01, glideTo } = {}) => {
    const osc = ctx.createOscillator(), amp = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t0 + start)
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, t0 + start + dur)
    amp.gain.setValueAtTime(0.0001, t0 + start)
    amp.gain.exponentialRampToValueAtTime(peak, t0 + start + attack)
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dur)
    osc.connect(amp).connect(master)
    osc.start(t0 + start); osc.stop(t0 + start + dur + 0.05)
    nodes.push(osc, amp)
  }
  // Power and scan.
  tone('sine', 880, 0, 0.14, 0.2)
  tone('triangle', 160, 0.2, 0.7, 0.05, { attack: 0.3, glideTo: 520 })
  // Self-check beeps: knobs, buttons, screen.
  ;[1.0, 1.2, 1.4, 1.45, 1.5, 1.55, 1.6].forEach((at, k) => tone('sine', 1046.5 * 1.06 ** k, at, 0.09, 0.09))
  // Calibration sweep and thump.
  tone('sine', 70, 1.9, 1.0, 0.14, { attack: 0.1, glideTo: 3200 })
  tone('sine', 100, 2.9, 0.4, 0.5, { glideTo: 40 })
  // Network data ticks.
  for (let k = 0; k < 12; k++) tone('triangle', 1800 + k * 90, 2.8 + k * 0.045, 0.04, 0.05, { attack: 0.003 })
  // Riser.
  tone('sawtooth', 180, 3.5, 0.5, 0.06, { attack: 0.4, glideTo: 1400 })
  // Impact and chord.
  tone('sine', 90, 4.0, 0.7, 0.8, { glideTo: 35 })
  for (const f of chord) tone('triangle', f * 2, 4.0, 1.6, 0.08, { attack: 0.02 })
  // Pad, kicks and glints under the hold.
  for (const f of chord.slice(0, 3)) tone('sawtooth', f / 2, 4.5, 2.5, 0.03, { attack: 0.6 })
  for (let k = 0; k < 5; k++) tone('sine', 110, 4.5 + k * 0.5, 0.25, 0.35, { glideTo: 45 })
  for (const at of [4.8, 6.1]) for (let k = 0; k < 4; k++) tone('sine', 1567.98 * (1 + k * 0.25), at + k * 0.05, 0.35, 0.05)
  // Ready.
  ;[987.77, 783.99, 659.25, 523.25].forEach((f, k) => tone('triangle', f, 7.0 + k * 0.15, 0.4, 0.12))
  tone('sine', 1046.5, 7.75, 0.9, 0.15)
  return {
    /** Follow the device volume (0–100) and mute while playing. */
    setLevel(volume, muted) {
      master.gain.setTargetAtTime(muted ? 0 : 0.6 * Math.max(0, Math.min(100, volume)) / 100, ctx.currentTime, 0.03)
    },
    stop() {
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.02)
      setTimeout(() => { for (const n of nodes) { try { n.disconnect() } catch { /* already stopped */ } } master.disconnect() }, 200)
    }
  }
}
