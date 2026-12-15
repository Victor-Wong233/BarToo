import { useInitializedDevice } from './initialized-device.mjs'
import { localUrl } from './dev-port.mjs'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright'
import { palette, panelInk } from '../src/device/lcd-theme.js'
import { iconBitmaps } from '../src/device/lcd/ui.js'

const { values, positionals } = parseArgs({
  options: { url: { type: 'string' }, report: { type: 'string' } }, allowPositionals: true,
})
const base = new URL(values.url ?? positionals[0] ?? localUrl('/'))
assert(['http:', 'https:'].includes(base.protocol) && ['localhost', '127.0.0.1', '[::1]'].includes(base.hostname))
const specPath = base.pathname.includes('/reference') ? '/spec/features.json' : './spec/features.json'
const res = await fetch(new URL(specPath, base))
assert(res.ok, 'Feature map is unavailable')
const { behavior } = await res.json()
const ttl = behavior.overlayMs
const report = { url: base.href, overlayMs: ttl, checks: [], runtimeErrors: [], evidence: {} }
let browser
try { browser = await chromium.launch({ headless: true }) }
catch { browser = await chromium.launch({ channel: 'chrome', headless: true }) }
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'no-preference' })
await useInitializedDevice(page)
// The pixel probes below are calibrated to the lime layout (Air, the default
// from 1.5, draws the same feedback in its watch layout), so pin lime here.
await page.addInitScript(() => { if (!localStorage.getItem('bartoo.lcd-theme.v1')) localStorage.setItem('bartoo.lcd-theme.v1', 'lime') })
page.setDefaultTimeout(4000)
page.on('pageerror', e => report.runtimeErrors.push(e.message))
let app, lcd, bothScreens, device, overlay, canvas
const row = i => lcd.locator('[data-action-row="' + i + '"]')
const caption = () => device.locator('.bt-lcd-caption').textContent()
const dial = kind => device.locator('[data-knob="' + kind + '"]')

async function check(name, run) {
  try {
    if (page.url() === 'about:blank') await page.goto(new URL('#device', base).href)
    else await page.reload()
    const embedded = await page.locator('iframe[title*="BarToo"]').elementHandles()
    app = embedded.length ? await embedded[0].contentFrame() : page.mainFrame()
    const drawer = page.locator('#drawer-toggle[aria-expanded=false]')
    if (embedded.length && await drawer.count()) await drawer.click()
    device = app.locator('[data-testid=device]')
    bothScreens = device.locator('[data-touch]')
    lcd = device.locator('[data-testid=device-screen]')
    overlay = lcd.locator('[data-feedback-overlay]')
    canvas = lcd.locator('canvas')
    await lcd.waitFor()
    await canvas.waitFor()
    assert(await canvas.evaluate(el => el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })), 'LCD canvas must be visible')
    await run()
    report.checks.push({ name, pass: true })
    console.log('PASS ' + name)
  } catch (error) {
    report.checks.push({ name, pass: false, error: error.message })
    console.error('FAIL ' + name + '\n' + error.message)
    process.exitCode = 1
  }
}

async function wheel(kind) {
  const before = Number(await device.getAttribute('data-' + kind))
  const sign = before === behavior.model.rangeMax ? -1 : 1
  const step = behavior.model[kind + 'Step']
  const after = Math.max(behavior.model.rangeMin, Math.min(behavior.model.rangeMax, before + sign * step))
  await dial(kind).hover()
  await page.mouse.wheel(0, -100 * sign)
  await app.waitForFunction(([key, want]) => document.querySelector('[data-testid=device]').dataset[key] === String(want), [kind, after])
  return after
}

async function swipe(direction) {
  await lcd.scrollIntoViewIfNeeded()
  const b = await lcd.boundingBox()
  const horizontal = direction === 'right'
  await page.mouse.move(b.x + b.width * (horizontal ? .2 : .5), b.y + b.height * (horizontal ? .5 : .8))
  await page.mouse.down()
  await page.mouse.move(b.x + b.width * (horizontal ? .8 : .5), b.y + b.height * (horizontal ? .5 : .2), { steps: 5 })
  await page.mouse.up()
}

async function holdUntilList() {
  await lcd.scrollIntoViewIfNeeded()
  const b = await lcd.boundingBox()
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
  await page.mouse.down()
  try { await lcd.locator('[data-action-row]').first().waitFor() } finally { await page.mouse.up() }
}

// Sample the composited output at the centers of points in the drawing's
// 160 × 128 viewBox. Canvas backing pixels vary with zoom and physical mode.
function rasterSamples(points, durationMs = 0) {
  return canvas.evaluate(async (el, { points, durationMs, screen }) => {
    const ctx = el.getContext('2d')
    const fit = Math.min(screen.width / 160, screen.height / 128)
    const left = (screen.width - 160 * fit) / 2
    const top = (screen.height - 128 * fit) / 2
    const start = performance.now(), samples = []
    do {
      const colors = points.map(([x, y]) => {
        const px = Math.floor((left + (x + .5) * fit) * el.width / screen.width)
        const py = Math.floor((top + (y + .5) * fit) * el.height / screen.height)
        return Array.from(ctx.getImageData(px, py, 1, 1).data)
      })
      samples.push(colors)
      if (performance.now() - start >= durationMs) break
      await new Promise(requestAnimationFrame)
    } while (true)
    return samples
  }, { points, durationMs, screen: behavior.screen })
}

async function waitForPixels(points, condition, message) {
  const start = performance.now()
  let colors
  do {
    colors = (await rasterSamples(points))[0]
    if (condition(colors)) return colors
    await page.waitForTimeout(15)
  } while (performance.now() - start < 2000)
  assert.fail(message + ' — ' + JSON.stringify(colors))
}

const accent = (behavior.appearance?.accent ?? '#ffbf63').slice(1).match(/../g).map(byte => parseInt(byte, 16))
const rgb = hex => hex.slice(1).match(/../g).map(byte => parseInt(byte, 16))
const glass = rgb(palette.bg) // behind the mute badge
const danger = rgb('#ff7b6b') // the mute badge draws its cross in the warning colour
function hasAccent(pixel, background, ink = accent) {
  const squaredDistance = color => color.reduce((sum, channel, i) => sum + (pixel[i] - channel) ** 2, 0)
  return pixel[3] === 255 && squaredDistance(ink) < squaredDistance(background)
}
const sameAccent = pixel => pixel[3] === 255 && accent.every((channel, i) => channel === pixel[i])
// Sliders and position marks are drawn in the white of the grey ramp, never the accent.
const white = rgb('#f4f1ea')
const sameWhite = pixel => pixel[3] === 255 && white.every((channel, i) => channel === pixel[i])
// Pixel icons are 12 × 12 single-pixel cells, drawn 2 px inside a 16 px box. Probe
// a spread of lit cells (any grey) and of unlit cells enclosed by lit ones.
function probesFor(kind, origin, background) {
  const rows = iconBitmaps[kind], lit = [], holes = []
  rows.forEach((row, y) => [...row].forEach((cell, x) => {
    if (cell !== '.') lit.push([x + 2, y + 2])
    else if (/[^.]/.test(row.slice(0, x)) && /[^.]/.test(row.slice(x + 1))) holes.push([x + 2, y + 2])
  }))
  const spread = (list, n) => Array.from({ length: Math.min(n, list.length) }, (_, i) => list[Math.floor(i * list.length / n)])
  return { origin, background, ink: spread(lit, 5), gaps: spread(holes, 3) }
}
// The readout draws dark glyphs on dedicated light wells. Sample the native
// screen, including holes inside the glyph, rather than the SVG alone.
const iconProbes = {
  volume: probesFor('volume', [15, 10], rgb(panelInk.paper)),
  light: probesFor('lamp', [15, 10], rgb(panelInk.warm)),
  mute: probesFor('mute', [142, 0], glass),
}
const sameColor = (a, b) => a[3] === 255 && b.every((channel, i) => Math.abs(channel - a[i]) <= 2)
function checkPaintedIcon(kind, at) {
  const { ink, gaps, background } = iconProbes[kind], origin = at ?? iconProbes[kind].origin
  const points = [...ink, ...gaps].map(([x, y]) => [x + origin[0], y + origin[1]])
  return waitForPixels(points, colors => colors.every((pixel, index) => !sameColor(pixel, background) === (index < ink.length)), kind + ' icon missing from visible LCD')
}

async function verifyMeter(kind) {
  const value = await wheel(kind)
  await checkPaintedIcon(kind)
  for (const surface of await bothScreens.all()) {
    const meter = surface.locator('[data-feedback-overlay]')
    const icon = meter.locator('[data-feedback-icon="' + kind + '"]')
    await icon.waitFor({ state: 'visible' })
    assert.equal(await icon.getAttribute('fill'), panelInk.base, 'Meter glyph has high contrast against its lit background')
    assert((await icon.getAttribute('d'))?.length > 0, 'Icon is missing painted geometry')
    assert.equal(Number(await meter.locator('[data-meter-value]').getAttribute('data-meter-value')), value)
    assert.equal(await meter.locator('[data-lcd-text]').count(), 0, 'Control feedback shows no text')
    const track = await meter.locator('[data-meter-track]').evaluate(el => ({ w: el.getBBox().width, h: el.getBBox().height }))
    const fill = await meter.locator('[data-meter-fill]').evaluate(el => el.getBBox().width)
    assert(track.h > 0 && track.w > 10 * track.h, 'Meter must have a thin horizontal track')
    const { rangeMin, rangeMax } = behavior.model
    assert(Math.abs(fill / track.w - (value - rangeMin) / (rangeMax - rangeMin)) < .03, 'Fill and value disagree '+fill+'/'+track.w+' '+value)
  }
}

async function muteIcon() {
  for (const surface of await bothScreens.all()) await surface.locator('[data-status-icon=mute]').waitFor({ state: 'visible' })
  // The badge sits at (142, 0) on content pages and 4 px lower under a header.
  const transform = await bothScreens.first().locator('[data-status-icon=mute]').getAttribute('transform')
  await checkPaintedIcon('mute', transform.match(/-?\d+/g).map(Number))
}

async function checkFade() {
  // This position in the meter track sits over a static, unlettered area
  // of the default watch face even when the displayed time changes.
  const probe = [[52, 18]]
  const [baseline] = await waitForPixels(probe, ([c]) => c[3] === 255, 'Initial watch face missing')
  const start = performance.now()
  await wheel('volume')
  await app.waitForFunction(() => {
    const el = document.querySelector('[data-testid=device-screen] [data-feedback-overlay]')
    const opacity = el && Number(getComputedStyle(el).opacity)
    return opacity > .02 && opacity < .9
  }, null, { timeout: ttl + 1500 })
  await wheel('volume')
  assert(Number(await overlay.evaluate(el => getComputedStyle(el).opacity)) > .9, 'Repeated input must restart the fade')
  await page.waitForTimeout(Math.max(0, start + ttl + 70 - performance.now()))
  assert.equal(await overlay.getAttribute('data-feedback-kind'), 'volume', 'Original timer removed refreshed feedback')
  await wheel('light')
  assert.equal(await overlay.count(), 1)
  assert.equal(await overlay.getAttribute('data-feedback-kind'), 'light')
  await waitForPixels(probe, ([c]) => sameWhite(c), 'Meter fill missing before fade')
  const [pixels, curve] = await Promise.all([rasterSamples(probe, ttl + 250), app.evaluate(ms => new Promise((done, fail) => {
    const t = performance.now(), samples = []
    const frame = () => {
      const e = document.querySelector('[data-testid=device-screen] [data-feedback-overlay]')
      const elapsed = performance.now() - t
      if (!e) return done({ ms: Math.round(elapsed), samples })
      const opacity = Number(getComputedStyle(e).opacity)
      if (samples.at(-1) !== opacity) samples.push(opacity)
      if (elapsed > ms + 1200) return fail(new Error('Feedback failed to clear'))
      requestAnimationFrame(frame)
    }
    frame()
  }), ttl)])
  assert(curve.samples[0] > .9, 'New control must start opaque')
  assert(curve.samples.filter(x => x > 0 && x < 1).length >= 2, 'Fade did not pass through multiple intermediate opacities')
  assert(curve.samples.every((x, i, a) => !i || x <= a[i - 1] + .01), 'Opacity increased during uninterrupted fade')
  assert(curve.ms >= ttl * .75 && curve.ms <= ttl + 500, 'Fade duration disagrees with the function map')
  const contrast = pixels.map(([color]) => Math.max(...white.map((_, i) => Math.abs(color[i] - baseline[i]))))
  const first = contrast[0], last = contrast.at(-1)
  assert(sameWhite(pixels[0][0]) && first > 0 && last === 0, 'Visible meter did not return to the watch face')
  assert.deepEqual(pixels.at(-1)[0], baseline)
  assert(contrast.every((value, i) => !i || value <= contrast[i - 1] + 1), 'Visible meter became more opaque during fade')
  const intermediate = new Set(contrast.filter(value => value > last && value < first))
  assert(intermediate.size >= 2, 'No intermediate fade frames on visible LCD')
  report.evidence.fade = { durationMs: curve.ms, distinctOpacities: curve.samples.length, rasterIntermediateColors: intermediate.size }
}

try {
  await check('01 · VOL 顶部横向滑条：喇叭图标与填充，无文字', () => verifyMeter('volume'))
  await check('02 · LIGHT 顶部横向滑条：灯光图标与填充，无文字', () => verifyMeter('light'))
  await check('03 · 静音标志跨页面，转动实体旋钮解除静音', async () => {
    // 1.5: on USB computer audio a VOL press mutes.
    const action = device.locator('.bt-dial-line [data-act=volumePress]')
    assert.equal(await action.innerText(), '静音')
    await dial('volume').click()
    assert.equal(await action.innerText(), '恢复声音')
    await muteIcon()
    await overlay.waitFor({ state: 'detached', timeout: ttl + 1500 })
    await muteIcon()
    await holdUntilList()
    await muteIcon()
    await device.locator('[data-module-key=settings]').click()
    await muteIcon()
    await wheel('volume')
    assert.equal(await device.getAttribute('data-muted'), 'false')
    assert.equal(await action.innerText(), '静音')
    assert.equal(await bothScreens.locator('[data-status-icon=mute]').count(), 0)
    assert((await caption()).includes('静态灯光'))
    await overlay.waitFor({ state: 'detached', timeout: ttl + 1500 })
    await waitForPixels([[151, 6], [153, 8]], colors => colors.every(c => !sameColor(c, danger)), 'Mute X remained painted after restoring volume')
  })
  await check('04 · 连续旋转重置淡出时间，切换旋钮只显示最新浮层', checkFade)
  await check('05 · 短按和长按的不同入口、逐级返回与内容选择', async () => {
    // Photo: the overlay's second icon opens the playing album list.
    {
      await device.locator('[data-module-key=photo]').click()
      await lcd.click()
      assert.equal(await device.getAttribute('data-page'),'photoMenu')
      await row(1).click()
      assert.equal(await device.getAttribute('data-page'),'albums')
      await swipe('right')
      assert.equal(await device.getAttribute('data-page'),'photoMenu')
      await row(1).click()
      // The playing-album list opens on the current album, All photos, at the end.
      await row(4).click()
      assert.equal(await lcd.locator('[data-action-row]').count(), 0)
      await holdUntilList()
      assert.equal(await device.getAttribute('data-page'),'albums')
      await swipe('right')
      assert.equal(await lcd.locator('[data-action-row]').count(), 0)
    }
    // Watch face and pixel: a tap or hold opens the manage sheet; no gear anywhere.
    for (const [key, sheet, list, toggle] of [['clock','clockMenu','faces',1],['pixel','pixelMenu','pixelDuration',0]]) {
      await device.locator('[data-module-key=' + key + ']').click()
      await lcd.click()
      assert.equal(await device.getAttribute('data-page'),sheet)
      assert.equal(await lcd.locator('[data-screen-command=settings]').count(), 0)
      await row(key==='clock'?0:1).click()
      assert.equal(await device.getAttribute('data-page'),list)
      await swipe('right')
      assert.equal(await device.getAttribute('data-page'),sheet)
      // The unit / source key switches in place and the sheet stays.
      await row(toggle).click()
      assert.equal(await device.getAttribute('data-page'),sheet)
      await swipe('right')
      assert.equal(await lcd.locator('[data-action-row]').count(), 0)
      await holdUntilList()
      assert.equal(await device.getAttribute('data-page'),sheet)
      await swipe('right')
      assert.equal(await device.getAttribute('data-module'), key)
    }
    // Lyrics: a tap or hold opens the effect list; Mixed is its last row.
    await device.locator('[data-module-key=lyrics]').click()
    await lcd.click()
    assert.equal(await device.getAttribute('data-page'),'themes')
    assert.equal(await lcd.locator('[data-screen-command=settings]').count(), 0)
    await row(1).click()
    assert.equal(await lcd.locator('[data-action-row]').count(), 0)
    await holdUntilList()
    assert.equal(await device.getAttribute('data-page'),'themes')
    await swipe('right')
  })
  await check('06 · 静态灯光：轻点切换键切到下一种颜色并同步机身灯带', async () => {
    await device.locator('[data-module-key=settings]').click()
    assert((await caption()).includes('静态灯光'))
    assert.equal(await lcd.locator('[data-slider]').count(), 0, 'no sliders left to fight the module swipe')
    assert.equal(await lcd.locator('[data-colour-mark]').count(), 0, 'no position marks: the preview and the key say it')
    assert.equal(await lcd.locator('[data-key-glyph]').count(), 2, 'a left and a right key, glyph only at rest')
    const rgb = hex => 'rgb(' + hex.slice(1).match(/../g).map(v => parseInt(v, 16)).join(', ') + ')'
    const colors = []
    for (const taps of [2, 3, 2]) {
      for (let i = 0; i < taps; i++) await row(0).click()
      const picked = await lcd.locator('[data-swatch-state="on"]').getAttribute('data-swatch')
      await app.waitForFunction(expected => {
        const lamp = getComputedStyle(document.querySelector('.bt-strip'), '::before')
        return lamp.backgroundColor === expected && Number(lamp.opacity) > 0
      }, rgb(picked), { timeout: 2000 })
      colors.push(picked)
    }
    assert.deepEqual(colors, ['#ffff00', '#0000ff', '#ffffff'])
    report.evidence.colors = colors
  })
  await check('07 · 长按 VOL 时顶部滑条增长，进入待机后清屏；再长按开机，开机动画与开机音效同步', async () => {
    const button = device.locator('.bt-dial-line [data-act=volumePress]')
    await button.hover()
    await page.mouse.down()
    try {
      const points = [[48, 15], [92, 15], [136, 15]]
      const samples = await rasterSamples(points, behavior.powerHoldMs + 150)
      const patterns = samples.map(colors => colors.map(color => Number(sameWhite(color))).join(''))
      const early = patterns.indexOf('100'), middle = patterns.indexOf('110'), late = patterns.indexOf('111')
      assert(early >= 0 && middle > early && late > middle, 'Visible standby progress bar failed to grow')
      await app.waitForFunction(() => document.querySelector('[data-testid=device]').dataset.standby === 'true')
      await waitForPixels(points, colors => colors.every(([r, g, b, a]) => r === 5 && g === 7 && b === 10 && a === 255), 'Standby progress bar remained visible')
    } finally { await page.mouse.up() }
    // Holding again boots the device: the boot animation plays with the boot sound file.
    await button.hover()
    await page.mouse.down()
    try { await app.waitForFunction(() => document.querySelector('[data-testid=device]').dataset.standby === 'false', null, { timeout: behavior.powerHoldMs + 2000 }) }
    finally { await page.mouse.up() }
    await app.waitForFunction(() => document.querySelector('[data-testid=device]').dataset.bootSound === 'file', null, { timeout: 2000 })
    assert.equal(await app.evaluate(() => !!document.querySelector('[data-boot-frame]')), true, 'boot animation shows')
  })
  await check('08 · 工作台旋钮和机身读数同步，点击与拖动互斥', async () => {
    for (const type of ['volume', 'light']) {
      const knob = device.locator('[data-console-knob=' + type + ']')
      const output = device.locator('[data-val=' + type + ']')
      const from = Number(await output.innerText())
      await knob.hover()
      const box = await knob.boundingBox()
      await page.mouse.down()
      try { await page.mouse.move(box.x + box.width / 2 - 27, box.y + box.height / 2, {steps: 3}) }
      finally { await page.mouse.up() }
      const reduced = Number(await output.innerText())
      assert(reduced < from)
      assert.equal(await device.getAttribute('data-muted'), 'false')
      assert.equal(await device.getAttribute('data-knob-target'), 'strip')
      await knob.press('ArrowRight')
      assert(Number(await output.innerText()) > reduced)
      const angle = el => el.style.getPropertyValue('--bt-angle')
      assert.equal(await knob.evaluate(angle), await dial(type).evaluate(angle))
    }
    await device.locator('[data-console-knob=light]').click()
    assert.equal(await device.getAttribute('data-knob-target'), 'screen')
    await device.locator('[data-console-knob=volume]').click()
    assert.equal(await device.getAttribute('data-muted'), 'true')
  })
  if (report.runtimeErrors.length) process.exitCode = 1
} finally {
  await browser.close()
  report.status = process.exitCode ? 'fail' : 'pass'
  if (values.report) {
    const target = resolve(values.report)
    await mkdir(dirname(target), { recursive: true })
    await writeFile(target, JSON.stringify(report, null, 2) + '\n')
  }
}
