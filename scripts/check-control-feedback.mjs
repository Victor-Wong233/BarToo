import { useInitializedDevice } from './initialized-device.mjs'
import { localUrl } from './dev-port.mjs'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright'
import { panelInk } from '../src/device/lcd-theme.js'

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
  const min = kind === 'volume' ? 0 : behavior.model.rangeMin
  const max = kind === 'volume' ? behavior.model.volumeMax : behavior.model.rangeMax
  const sign = before === max ? -1 : 1
  const step = behavior.model[kind + 'Step']
  const after = Math.max(min, Math.min(max, before + sign * step))
  await dial(kind).hover()
  await page.mouse.wheel(0, -100 * sign)
  await app.waitForFunction(([key, want]) => document.querySelector('[data-testid=device]').dataset[key] === String(want), [kind, after])
  return after
}

// Animated artwork replaces the SVG during a pointer sequence. Click the
// stable LCD at the native point so a frame change cannot detach the target.
async function tapLcd(x, y) {
  const position = await lcd.evaluate((el, [x, y]) => {
    const box = el.getBoundingClientRect()
    const point = new DOMPoint(x, y).matrixTransform(el.querySelector('svg').getScreenCTM())
    return { x: point.x - box.left, y: point.y - box.top }
  }, [x, y])
  await lcd.click({ position })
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
const muteRed = rgb('#ff514f')
function hasAccent(pixel, background, ink = accent) {
  const squaredDistance = color => color.reduce((sum, channel, i) => sum + (pixel[i] - channel) ** 2, 0)
  return pixel[3] === 255 && squaredDistance(ink) < squaredDistance(background)
}
const sameAccent = pixel => pixel[3] === 255 && accent.every((channel, i) => channel === pixel[i])
// The power hold indicator stays white. Only the volume fill is warm.
const volumeInk = rgb(panelInk.warm)
const white = rgb('#f4f1ea')
const sameWhite = pixel => pixel[3] === 255 && white.every((channel, i) => channel === pixel[i])
const sameColor = (a, b) => a[3] === 255 && b.every((channel, i) => Math.abs(channel - a[i]) <= 2)
async function verifyMeter() {
  const kind = 'volume'
  const value = await wheel(kind)
  await waitForPixels([[19,18],[25,18],[22,18]], ([cone,wave,gap]) =>
    sameColor(cone,rgb('#fffaf3')) && sameColor(wave,volumeInk) && sameColor(gap,rgb(panelInk.base)), 'Volume speaker missing')
  for (const surface of await bothScreens.all()) {
    const meter = surface.locator('[data-feedback-overlay]')
    const icon = meter.locator('[data-feedback-icon="' + kind + '"]')
    await icon.waitFor({ state: 'visible' })
    assert(await icon.locator('[data-menu-art="speaker"] path').count() >= 2, 'Speaker and arcs are painted')
    assert.equal(await meter.locator('[data-meter-fill]').getAttribute('fill'),panelInk.warm)
    assert.equal(await meter.locator('[data-menu-art="thumb"]').count(),1)
    assert.equal(Number(await meter.locator('[data-meter-value]').getAttribute('data-meter-value')), value)
    assert.equal(await meter.locator('[data-lcd-text]').count(), 0, 'Control feedback shows no text')
    // Sample one attached SVG tree even if the clock repaints during this check.
    const { track, fill } = await meter.evaluate(root => {
      const rail = root.querySelector('[data-meter-track]')
      const level = root.querySelector('[data-meter-fill]')
      return { track: { w: rail.width.baseVal.value, h: rail.height.baseVal.value }, fill: level?.width.baseVal.value ?? 0 }
    })
    assert(track.h > 0 && track.w > 10 * track.h, 'Meter must have a thin horizontal track')
    assert.equal(fill, Math.round(track.w * value / behavior.model.volumeMax), 'Fill and value disagree '+fill+'/'+track.w+' '+value)
  }
}

async function verifyPager(deck, index, count) {
  await deck.locator('[data-deck-page]').nth(1).waitFor({ state: 'detached' })
  assert.equal(await deck.locator('[data-deck-page]').count(), 1)
  assert.equal(await deck.locator('[data-screen-back],[data-deck-card],[data-menu-art=lightSide],[data-menu-art=eqSide],[data-type-position]').count(), 0)
  assert.equal(await deck.locator('[data-deck-position]').getAttribute('data-deck-position'), (index + 1) + '/' + count)
  const hits = await deck.locator('[data-screen-command^="page:"]').evaluateAll(items => items.map(el => {
    const { x, y, width, height } = el.getBBox()
    return [el.dataset.screenCommand, x, y, width, height]
  }))
  // Split halfway between adjacent marks. The two ends extend 22 px past their centres.
  const edges = count === 4 ? [40, 68, 80, 92, 120] : [34, 62, 74, 86, 98, 126]
  assert.deepEqual(hits, Array.from({ length: count }, (_, i) => ['page:' + i, edges[i], 74, edges[i + 1] - edges[i], 34]))
}

async function verifyLightPage() {
  const value = await wheel('light')
  const percent = Math.round(100 * (value - behavior.model.rangeMin) / (behavior.model.rangeMax - behavior.model.rangeMin))
  const thumb = 40 + Math.round(80 * percent / 100)
  assert.equal(await caption(), '灯带亮度')
  for (const surface of await bothScreens.all()) {
    const deck = surface.locator('[data-control-deck=light][data-knob-target=strip]')
    const art = deck.locator('[data-deck-page=strip][data-page-x="80"] [data-menu-art=brightness]')
    await art.waitFor()
    assert.equal(await art.getAttribute('transform'), 'translate(28 0)')
    const title = deck.locator('[data-lcd-text=title]')
    assert.equal(await title.getAttribute('fill'), '#bec8d4')
    assert.equal(await title.locator('desc').textContent(), '灯带亮度')
    assert.equal(await deck.locator('[data-menu-art=thumb]').getAttribute('transform'), 'translate(' + thumb + ' 64)')
    assert.equal(await deck.locator('[data-screen-command="slider:0"]').getAttribute('data-slider-track'), '40 81')
    assert.equal(await surface.locator('[data-feedback-overlay]').count(), 0)
    await verifyPager(deck, 0, 4)
  }
  // Native LED pixels, gap, filled track and thumb at the expected level.
  const points = [[70,14],[73,16],[69,14],[49,64],[thumb,64]]
  const expected = ['#cf863e','#ffd68c','#06070a','#ffaf4a','#ffffff'].map(rgb)
  await waitForPixels(points, colors => colors.every((c, i) => sameColor(c, expected[i])), 'Strip artwork or level disagrees with LIGHT')
  report.evidence.strip = { percent, thumb }
}

async function muteIcon() {
  for (const surface of await bothScreens.all()) await surface.locator('[data-status-icon=mute]').waitFor({ state: 'visible' })
  // Probe the red speaker, cross and the one-pixel contour on the composited LCD.
  const transform = await bothScreens.first().locator('[data-status-icon=mute]').getAttribute('transform')
  const [x,y] = transform.match(/-?\d+/g).map(Number)
  const points=[[-5,0],[-1,-4],[-1,4],[1,-2],[3,0],[5,2],[0,0],[3,1]].map(([dx,dy])=>[x+dx,y+dy])
  await waitForPixels(points, colors => colors.every((pixel,i)=>sameColor(pixel,i<6?muteRed:rgb('#100b0d'))), 'Mute symbol missing from LCD')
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
  await lcd.locator('[data-control-deck=light]').waitFor()
  assert.equal(await overlay.count(), 0)
  await wheel('volume')
  assert.equal(await lcd.locator('[data-control-deck]').count(), 0)
  assert.equal(await overlay.count(), 1)
  assert.equal(await overlay.getAttribute('data-feedback-kind'), 'volume')
  await waitForPixels(probe, ([c]) => sameColor(c,volumeInk), 'Meter fill missing before fade')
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
  assert(sameColor(pixels[0][0],volumeInk) && first > 0 && last === 0, 'Visible meter did not return to the watch face')
  assert.deepEqual(pixels.at(-1)[0], baseline)
  assert(contrast.every((value, i) => !i || value <= contrast[i - 1] + 1), 'Visible meter became more opaque during fade')
  const intermediate = new Set(contrast.filter(value => value > last && value < first))
  assert(intermediate.size >= 2, 'No intermediate fade frames on visible LCD')
  report.evidence.fade = { durationMs: curve.ms, distinctOpacities: curve.samples.length, rasterIntermediateColors: intermediate.size }
}

try {
  await check('01 · VOL 顶部横向滑条：喇叭图标与填充，无文字', verifyMeter)
  await check('02 · LIGHT 亮度页：灯带图标、轨道、当前亮度和四个直达触区', verifyLightPage)
  await check('03 · 静音标志跨页面，转动实体旋钮解除静音', async () => {
    // 1.5: on USB computer audio a VOL press mutes.
    const action = device.locator('.bt-dial-line [data-act=volumePress]')
    assert.equal(await action.innerText(), '静音')
    await dial('volume').click()
    assert.equal(await action.innerText(), '恢复声音')
    assert.equal(await bothScreens.locator('[data-status-icon=mute]').count(), 0)
    await overlay.waitFor({ state: 'detached', timeout: ttl + 1500 })
    await muteIcon()
    await holdUntilList()
    await muteIcon()
    await device.locator('[data-module-key=settings]').click()
    assert.equal(await device.getAttribute('data-muted'), 'true')
    assert.equal(await caption(), '设置')
    await muteIcon()
    const readoutFrame = async () => {
      await dial('volume').click()
      await overlay.locator('[data-readout=mute]').waitFor()
      return overlay.locator('[data-readout=mute] > rect').evaluate(el => ['x','y','width','height','rx'].map(k=>Number(el.getAttribute(k))))
    }
    assert.deepEqual(await readoutFrame(),[6,3,148,30,9])
    assert.equal(await device.getAttribute('data-muted'),'false')
    assert.deepEqual(await readoutFrame(),[6,3,148,30,9])
    await overlay.waitFor({state:'detached',timeout:ttl+1500})
    await muteIcon()
    await row(0).click()
    await muteIcon()
    await wheel('volume')
    assert.equal(await device.getAttribute('data-muted'), 'false')
    assert.equal(await action.innerText(), '静音')
    assert.equal(await bothScreens.locator('[data-status-icon=mute]').count(), 0)
    assert.equal(await caption(), '蓝牙')
    await overlay.waitFor({ state: 'detached', timeout: ttl + 1500 })
    await waitForPixels([[148, 8], [152, 12]], colors => colors.every(c => !sameColor(c, muteRed)), 'Mute X remained painted after restoring volume')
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
    // The clock gear is the fourth sheet key. Neither page has a separate header gear.
    for (const [key, sheet, list, toggle] of [['clock','clockMenu','faces',1],['pixel','pixelMenu','pixelDuration',0]]) {
      await device.locator('[data-module-key=' + key + ']').click()
      await lcd.click()
      assert.equal(await device.getAttribute('data-page'),sheet)
      assert.equal(await lcd.locator('[data-screen-command=settings]').count(), 0)
      if (key==='clock') assert.equal(await row(3).locator('[data-sheet-key=settings]').count(), 1)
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
  await check('06 · 静态灯光：旋钮换色，居中轻点沿用当前颜色并同步机身灯带', async () => {
    const press = device.locator('.bt-dial-line [data-act=lightPress]')
    for (const target of ['strip','screen','static']) {
      await press.click()
      assert.equal(await device.getAttribute('data-knob-target'), target)
    }
    assert.equal(await caption(), '静态灯光')
    assert.equal(await lcd.locator('[data-slider-track]').count(), 0)
    const globe = lcd.locator('[data-deck-page=static][data-page-x="80"] [data-menu-art=globe]')
    await globe.waitFor()
    const colors = []
    let index = 1
    assert.equal(await globe.getAttribute('data-art-index'), String(index))
    for (const turns of [1, 3, 4, 1]) {
      await dial('light').hover()
      for (let i = 0; i < turns; i++) {
        await page.mouse.wheel(0, -100)
        index = (index + 1) % 10
        await lcd.locator('[data-menu-art=globe][data-art-index="' + index + '"]').waitFor()
      }
      await lcd.locator('[data-screen-command=middle]').click()
      assert.equal(await globe.getAttribute('data-art-index'), String(index))
      assert.equal(await lcd.locator('[data-deck-position]').getAttribute('data-deck-position'), '3/4')
      assert.equal(await lcd.locator('[data-type-position]').count(), 0)
      const picked = await device.evaluate(el => el.style.getPropertyValue('--bt-lamp-color').toLowerCase())
      await app.waitForFunction(expected => {
        const lamp = getComputedStyle(document.querySelector('.bt-strip'), '::before')
        return lamp.backgroundColor === expected && Number(lamp.opacity) > 0
      }, 'rgb(' + rgb(picked).join(', ') + ')', { timeout: 2000 })
      colors.push(picked)
    }
    assert.deepEqual(colors, ['#ffd93d', '#2080ff', '#ffffff', '#ff3838'])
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
      const readDial = async () => {
        const label = await output.innerText()
        const level = Number(await device.getAttribute('data-' + type))
        assert.equal(label, String(level) + (type === 'light' ? '%' : ''))
        return level
      }
      const from = await readDial()
      await knob.hover()
      const box = await knob.boundingBox()
      await page.mouse.down()
      try { await page.mouse.move(box.x + box.width / 2 - 27, box.y + box.height / 2, {steps: 3}) }
      finally { await page.mouse.up() }
      const reduced = await readDial()
      assert(reduced < from)
      assert.equal(await device.getAttribute('data-muted'), 'false')
      assert.equal(await device.getAttribute('data-knob-target'), 'strip')
      const angle = el => el.style.getPropertyValue('--bt-angle')
      const before = parseFloat(await knob.evaluate(angle))
      await knob.press('ArrowRight')
      assert.equal(await readDial(), reduced + behavior.model[type + 'Step'])
      assert.equal(parseFloat(await knob.evaluate(angle)) - before, 360 / behavior.model.detentsPerTurn)
      assert.equal(await knob.evaluate(angle), await dial(type).evaluate(angle))
    }
    await device.locator('[data-console-knob=light]').click()
    assert.equal(await device.getAttribute('data-knob-target'), 'screen')
    await device.locator('[data-console-knob=volume]').click()
    assert.equal(await device.getAttribute('data-muted'), 'true')
  })
  await check('09 · EQ 由 LIGHT 代调，SRC 点选音源，返回后恢复默认调灯', async () => {
    const eq = device.locator('.bt-buttons [data-act=eq]')
    const source = device.locator('.bt-buttons [data-act=source]')
    const light = await device.getAttribute('data-light')
    await eq.click()
    assert.equal(await device.getAttribute('data-knob-target'), 'eq')
    assert.equal(await device.getAttribute('data-preset'), '0')
    await eq.click()
    assert.equal(await device.getAttribute('data-preset'), '1')
    await dial('light').hover()
    await page.mouse.wheel(0, -100)
    await lcd.locator('[data-deck-page=eq-2][data-page-x="80"] [data-menu-art=eq]').waitFor()
    await verifyPager(lcd, 2, 5)
    assert.equal(await lcd.locator('[data-deck-key=prev][transform="translate(15 64)"]').count(), 1)
    assert.equal(await lcd.locator('[data-deck-key=next][transform="translate(145 64)"]').count(), 1)
    const name = await lcd.locator('[data-screen-command="page:2"]').getAttribute('aria-label')
    assert.deepEqual(await lcd.locator('[data-control-deck=eq] [data-lcd-text] desc').allTextContents(), [name])
    assert.equal(await device.getAttribute('data-preset'), '2')
    await tapLcd(104, 89)
    assert.equal(await device.getAttribute('data-preset'), '4')
    await swipe('right')
    assert.equal(await device.getAttribute('data-preset'), '3')
    await tapLcd(15, 64)
    assert.equal(await device.getAttribute('data-preset'), '2')
    assert.equal(await device.getAttribute('data-light'), light)
    await source.click()
    assert.equal(await device.getAttribute('data-page'), 'sourceMenu')
    assert.equal(await device.getAttribute('data-source'), 'USB')
    assert.equal(await lcd.locator('[data-source-item=BT]').getAttribute('data-connected'), 'false')
    await source.click()
    assert.equal(await device.getAttribute('data-source'), 'BT')
    await tapLcd(40, 55)
    assert.equal(await device.getAttribute('data-source'), 'USB')
    assert.equal(await lcd.locator('[data-screen-back]').count(), 0)
    await lcd.press('Escape')
    assert.equal(await device.getAttribute('data-page'), 'clock')
    assert.equal(await device.getAttribute('data-knob-target'), 'strip')
    assert.equal(await device.getAttribute('data-preset'), '2')
  })
  await check('10 · 上下首只反馈操作，曲名不会二次弹出', async () => {
    await device.locator('[data-module-key=settings]').click()
    for(const [key,label] of [['previous','上一首'],['next','下一首']]){
      await device.locator('.bt-keys [data-act='+key+']').click()
      await overlay.locator('[data-key-toast=track]').waitFor()
      const seen=await lcd.evaluate(async(el,ms)=>{
        const changes=new Set()
        const read=()=>{
          const notice=el.querySelector('[data-feedback-overlay]')
          if(notice)changes.add(notice.dataset.feedbackKind+'/'+notice.querySelector('desc')?.textContent)
        }
        const observer=new MutationObserver(read)
        observer.observe(el,{childList:true,subtree:true})
        read()
        await new Promise(done=>setTimeout(done,ms+550))
        observer.disconnect()
        return [...changes]
      },ttl)
      assert.deepEqual(seen,['track/'+label])
      assert.equal(await overlay.count(),0)
    }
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
