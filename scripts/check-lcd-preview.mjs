import { useInitializedDevice } from './initialized-device.mjs'
import { localUrl } from './dev-port.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { checkLcdFonts, checkLcdTheme } from './check-lcd-fonts.mjs'

const base = new URL(process.argv[2] ?? localUrl('/'))
assert(['http:', 'https:'].includes(base.protocol) && ['localhost', '127.0.0.1', '[::1]'].includes(base.hostname))
const url = new URL('#device', base).href
const deskUrl = new URL('reference/index.html', base).href
const response = await fetch(new URL('spec/features.json', base))
assert(response.ok, '本地模拟器的功能规范无法读取')
const { behavior: { screen, appearance } } = await response.json()
const { width, height, diagonalInches } = screen
assert.deepEqual([width, height], [160, 128], 'BarToo 验收图按横屏 160 × 128 制作')
const screenCanvas = '[data-touch=zoom] canvas'

const fixture = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="128" viewBox="0 0 160 128">
  <defs><pattern id="checker" width="2" height="2" patternUnits="userSpaceOnUse">
    <rect width="2" height="2" fill="black"/><path d="M0 0h1v1H0zM1 1h1v1H1z" fill="white"/>
  </pattern></defs>
  <rect width="160" height="128" fill="url(#checker)"/>
  <rect x="10" width="1" height="128" fill="red"/><rect y="12" width="160" height="1" fill="lime"/>
  <rect width="1" height="1" fill="blue"/><rect x="159" width="1" height="1" fill="magenta"/>
  <rect y="127" width="1" height="1" fill="cyan"/><rect x="159" y="127" width="1" height="1" fill="yellow"/>
</svg>`

function near(actual, expected, label, tolerance = .04) {
  assert(Math.abs(actual - expected) <= tolerance, `${label} 应为 ${expected}，实际为 ${actual}`)
}

async function frameSettled(locator) {
  await locator.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))
}

// Decode the browser's device-resolution screenshot, independently of the app's drawing buffers.
async function compareTile(page, canvas, scale, dpr, watchface = null) {
  const box = await canvas.boundingBox()
  const work = await canvas.evaluate(el => {
    const scroller = el.closest('[data-lcd-scroll]')
    const b = scroller.getBoundingClientRect()
    return { x: b.x + scroller.clientLeft, y: b.y + scroller.clientTop, w: scroller.clientWidth, h: scroller.clientHeight }
  })
  near(box.width * dpr, width * scale, '有效区宽度')
  near(box.height * dpr, height * scale, '有效区高度')
  near(box.x * dpr, Math.round(box.x * dpr), '像素网格横向起点')
  near(box.y * dpr, Math.round(box.y * dpr), '像素网格纵向起点')
  const screenX = Math.round(box.x * dpr), screenY = Math.round(box.y * dpr)
  const viewportLeft = Math.max(Math.ceil(work.x * dpr), 0), viewportTop = Math.max(Math.ceil(work.y * dpr), 0)
  const viewportRight = Math.min(Math.floor((work.x + work.w) * dpr), page.viewportSize().width * dpr)
  const viewportBottom = Math.min(Math.floor((work.y + work.h) * dpr), page.viewportSize().height * dpr)
  const png = await page.screenshot({ scale: 'device' })
  const bright = await canvas.evaluate(el => Math.round(255 * Number(getComputedStyle(el).getPropertyValue('--bt-lcd-intensity'))))
  const result = await page.evaluate(async ({ png, viewportLeft, viewportTop, viewportRight, viewportBottom, screenX, screenY, scale, bright, watchface }) => {
    const bytes = Uint8Array.from(atob(png), c => c.charCodeAt(0))
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')
    context.drawImage(bitmap, 0, 0)
    const stride = bitmap.width
    const { data } = context.getImageData(0, 0, stride, bitmap.height)
    bitmap.close()
    const reference = watchface && atob(watchface.indices)
    const colours = watchface
      ? watchface.palette.map(rgb => rgb.map(channel => Math.round(channel * bright / 255)))
      : Array.from({length:8}, (_, rgb) => [rgb & 4 ? bright : 0, rgb & 2 ? bright : 0, rgb & 1 ? bright : 0])
    function expectedColour(sx, sy) {
      if (reference) return colours[reference.charCodeAt(sy * 160 + sx)]
      let rgb = (sx + sy) % 2 === 0 ? 7 : 0
      if (sx === 10) rgb = 4
      if (sy === 12) rgb = 2
      if (sy === 0 && sx === 0) rgb = 1
      if (sy === 0 && sx === 159) rgb = 5
      if (sy === 127 && sx === 0) rgb = 3
      if (sy === 127 && sx === 159) rgb = 6
      return colours[rgb]
    }
    function check(originX, originY) {
      const left = Math.max(originX, viewportLeft), right = Math.min(originX + 160 * scale, viewportRight)
      const top = Math.max(originY, viewportTop), bottom = Math.min(originY + 128 * scale, viewportBottom)
      if (right <= left || bottom <= top) return { error: '有效显示区不可见' }
      for (let py = top; py < bottom; py++) for (let px = left; px < right; px++) {
        const sx = Math.floor((px - originX) / scale), sy = Math.floor((py - originY) / scale)
        const i = (py * stride + px) * 4
        const [r, g, b] = expectedColour(sx, sy)
        if (r !== data[i] || g !== data[i + 1] || b !== data[i + 2]) {
          return { error: { px, py, sx, sy, expected: [r,g,b], actual: [...data.slice(i,i+3)] } }
        }
      }
      return { left: left - originX, right: right - originX, top: top - originY, bottom: bottom - originY }
    }
    const first = check(screenX, screenY)
    if (!first.error) return first
    // Composited scroll layers can snap their origin one device pixel away from DOM geometry.
    // Accept that translation only if every visible pixel, including the four coloured corners, still matches.
    for (const dx of [0, -1, 1]) for (const dy of [0, -1, 1]) {
      const tile = check(screenX + dx, screenY + dy)
      if (!tile.error) return tile
    }
    return first
  }, { png: png.toString('base64'), viewportLeft, viewportTop, viewportRight, viewportBottom, screenX, screenY, scale, bright, watchface })
  assert(!result.error, `DPR ${dpr} · ${scale}× 像素不一致 ${JSON.stringify(result.error)}`)
  return result
}

// Read the production face before enlarging it. Size alone cannot detect
// antialiasing that was baked into the 160 × 128 frame in the first place.
async function readWatchface(canvas, themeColors, second) {
  // All pixels outside the measured captions, 7 × 12 lamps, blink dots and
  // second ticks must remain solid screen black. Don't infer inks from the SVG.
  const palette = ['bg', 'muted', 'accent', 'track', 'text', 'dim', 'hour']
    .map(key => parseInt(themeColors[key].slice(1), 16))
  return canvas.evaluate((el, {palette, second}) => {
    if (el.width !== 160 || el.height !== 128) throw Error('需要读取原生 1× 表盘')
    const {data} = el.getContext('2d').getImageData(0, 0, 160, 128)
    const indices = new Uint8Array(160 * 128)
    const rgb = pos => (data[pos * 4] << 16) | (data[pos * 4 + 1] << 8) | data[pos * 4 + 2]
    const paint = (x, y, w, h, ink) => {
      for (let i = y; i < y + h; i++) indices.fill(ink, i * 160 + x, i * 160 + x + w)
    }

    // Both dates use a 12 px strike. Their final numeral differs in width.
    for (const [name, x, y, w, h, ink] of [['日期', 9, 18, 59, 9, 4], ['星期', 126, 17, 24, 11, 1]]) {
      let left = 160, right = -1, top = 128, bottom = -1
      for (let row = y; row < y + h; row++) for (let col = x; col < x + w; col++) {
        const pos = row * 160 + col
        if (rgb(pos) !== palette[ink]) continue
        indices[pos] = ink
        left = Math.min(left, col); right = Math.max(right, col)
        top = Math.min(top, row); bottom = Math.max(bottom, row)
      }
      if (left !== x || top !== y || right < x + w - (name === '日期' ? 2 : 1) || bottom !== y + h - 1)
        throw Error(name + '点阵位置或笔画不完整')
    }

    // Every lamp must occupy exactly three solid pixels per axis, with a
    // one-pixel gutter. Require visible strokes and dark lamps in each digit.
    for (const x of [9, 42, 91, 124]) {
      const ink = x < 80 ? 6 : 2
      let lit = 0
      for (let row = 0; row < 12; row++) for (let col = 0; col < 7; col++) {
        const u = x + col * 4, v = 44 + row * 4
        const on = rgb(v * 160 + u) === palette[ink]
        if (on) lit++
        paint(u, v, 3, 3, on ? ink : 5)
      }
      if (lit < 30 || lit > 65) throw Error('时分数字缺少笔画或暗格 x=' + x)
    }
    for (const y of [54, 75]) {
      const ink = second % 2 ? 3 : 6
      paint(78, y, 4, 6, ink)
      paint(77, y + 1, 6, 4, ink)
    }
    for (let group = 0; group < 12; group++) for (let i = 0; i < 5; i++) {
      paint(9 + group * 12 + i * 2, i ? 108 : 107, 1, i ? 2 : 5, group * 5 + i <= second ? 2 : 3)
    }
    for (const [pos, ink] of indices.entries()) {
      if (data[pos * 4 + 3] !== 255 || rgb(pos) !== palette[ink]) {
        throw Error(`原生表盘像素 (${pos % 160}, ${Math.floor(pos / 160)}) 应为 #${palette[ink].toString(16)}，实际 #${rgb(pos).toString(16)}`)
      }
    }
    return {
      indices: btoa(String.fromCharCode(...indices)),
      palette: palette.map(n => [n >> 16, (n >> 8) & 255, n & 255])
    }
  }, {palette, second})
}

async function checkWatchface(browser, dpr, theme, referenceDesk = false) {
  const viewport = referenceDesk ? {width:760,height:850} : {width:1440,height:1100}
  const page = await browser.newPage({viewport, deviceScaleFactor:dpr, timezoneId:'UTC'})
  await useInitializedDevice(page)
  try {
    await page.clock.setFixedTime(new Date('2026-11-26T15:33:00Z'))
    await page.goto(referenceDesk ? deskUrl : url)
    if (referenceDesk) await page.locator('#drawer-toggle').click()
    const frame = referenceDesk ? await (await page.locator('iframe').elementHandle()).contentFrame() : page
    const colors = await checkLcdTheme(frame, theme, appearance)
    const canvas = frame.locator(screenCanvas), mode = frame.locator('[data-lcd-mode]')
    await mode.selectOption('1')
    const description = await frame.locator('[data-touch=zoom] svg').textContent()
    for (const text of ['周四', '15:33', '2026-11-26']) assert(description.includes(text), text)
    await canvas.scrollIntoViewIfNeeded()
    await frame.waitForFunction(selector => {
      const canvas = document.querySelector(selector)
      return canvas.getContext('2d').getImageData(0, 0, 1, 1).data[3] === 255
    }, screenCanvas)
    const reference = await readWatchface(canvas, colors, 0)
    for (const scale of [1, 2]) {
      await mode.selectOption(String(scale))
      await frameSettled(canvas)
      const tile = await compareTile(page, canvas, scale, dpr, reference)
      assert.deepEqual(tile, {left:0, top:0, right:160 * scale, bottom:128 * scale}, '对比整个真实表盘')
    }
    if (dpr === 1.25 && !referenceDesk) {
      await mode.selectOption('1')
      const before = await canvas.evaluate(el => el.toDataURL())
      await page.clock.setFixedTime(new Date('2026-12-01T07:08:37Z'))
      await page.waitForFunction(before => {
        const lcd = document.querySelector('[data-touch=zoom]')
        const text = lcd.querySelector('svg').textContent
        return text.includes('07:08') && text.includes('周二') && text.includes('2026-12-01')
          && lcd.querySelector('canvas').toDataURL() !== before
      }, before, {timeout:5000})
      const december = await readWatchface(canvas, colors, 37)
      const novemberFrame = Buffer.from(reference.indices, 'base64'), decemberFrame = Buffer.from(december.indices, 'base64')
      for (const [name,x0,x1,y0,y1] of [
        ['日期',9,69,17,28], ['星期',126,151,17,28], ['小时',9,69,44,91],
        ['冒号',77,83,54,81], ['分钟',91,151,44,91], ['秒刻度',9,151,107,112]
      ]) {
        const region = frame => frame.subarray(y0 * 160, y1 * 160).filter((_, i) => i % 160 >= x0 && i % 160 < x1)
        assert(!region(novemberFrame).equals(region(decemberFrame)), name + '应随时刻更新')
      }
      await mode.selectOption('2')
      await frameSettled(canvas)
      await compareTile(page, canvas, 2, dpr, december)
    }
    console.log(`PASS · ${theme} ${referenceDesk ? '原图展开对照页' : '模拟器'}真实点阵表盘 DPR ${dpr}，日期、星期、双色时分与秒刻度原生纯色，2× 截图逐像素匹配`)
  } finally { await page.close() }
}

async function checkRaster(browser, dpr, reference = false) {
  const viewport = reference ? { width: 760, height: 550 } : { width: 1440, height: 1100 }
  const page = await browser.newPage({ viewport, deviceScaleFactor: dpr })
  await useInitializedDevice(page)
  page.setDefaultTimeout(8000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  try {
    // Substitute only the native LCD artwork at the SVG serialization boundary.
    // The released app still owns image decoding, compositing, scaling and scrolling.
    await page.addInitScript(artwork => {
      const serialize = XMLSerializer.prototype.serializeToString
      XMLSerializer.prototype.serializeToString = function (node) {
        return node instanceof SVGSVGElement && node.hasAttribute('data-device-page')
          ? artwork
          : serialize.call(this, node)
      }
    }, fixture)
    await page.goto(reference ? deskUrl : url)
    if (reference) await page.locator('#drawer-toggle').click()
    const frame = reference ? await (await page.locator('iframe').elementHandle()).contentFrame() : page
    const canvas = frame.locator(screenCanvas)
    const mode = frame.locator('[data-lcd-mode]')
    const scroller = frame.locator('[data-lcd-scroll]')
    assert.equal(await mode.inputValue(), '2')
    for (const scale of [1, 2, 3, 4]) {
      await mode.selectOption(String(scale))
      await scroller.scrollIntoViewIfNeeded()
      await frame.waitForFunction(selector => {
        const canvas = document.querySelector(selector)
        if (!canvas) return false
        const rgba = canvas.getContext('2d').getImageData(0, 0, 1, 1).data
        return rgba[0] === 0 && rgba[1] === 0 && rgba[2] > 100
      }, screenCanvas)
      const { xs, ys } = await scroller.evaluate(el => {
        function offsets(client, scroll) {
          if (client <= 2) throw Error('触屏滚动区尺寸不足')
          const result = [0]
          for (let offset = client - 2; offset < scroll - client; offset += client - 2) result.push(offset)
          if (scroll > client) result.push(scroll - client)
          return result
        }
        return { xs: offsets(el.clientWidth, el.scrollWidth), ys: offsets(el.clientHeight, el.scrollHeight) }
      })
      const outWidth = width * scale, outHeight = height * scale
      const checked = new Uint8Array(outWidth * outHeight)
      for (const y of ys) for (const x of xs) {
        await scroller.evaluate((el, { x, y }) => el.scrollTo(x, y), { x, y })
        await frameSettled(canvas)
        const tile = await compareTile(page, canvas, scale, dpr)
        for (let row = tile.top; row < tile.bottom; row++) checked.fill(1, row * outWidth + tile.left, row * outWidth + tile.right)
      }
      assert(!checked.includes(0), `DPR ${dpr} · ${scale}× 有未校验的显示器像素`)
    }
    assert.deepEqual(errors, [])
    console.log(`PASS · ${reference ? '原图展开对照页' : '模拟器'} DPR ${dpr}，1–4× 全屏棋盘、单像素线和四角逐像素一致`)
  } finally { await page.close() }
}

async function checkDisplay(browser, reference) {
  const context = await browser.newContext({ viewport: { width: reference ? 760 : 1440, height: 1000 }, deviceScaleFactor: 1.25 })
  const page = await context.newPage()
  await useInitializedDevice(page)
  page.setDefaultTimeout(8000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  try {
    await page.goto(reference ? deskUrl : url)
    if (reference) await page.locator('#drawer-toggle').click()
    const surface = reference ? page.locator('iframe').contentFrame() : page
    const within = selector => surface.locator(selector)
    const canvas = within(screenCanvas)
    const lcd = within('[data-touch=zoom]')
    const mode = within('[data-lcd-mode]')
    const caption = within('.bt-lcd-caption')
    const media = within('[data-status-media]')
    const calibration = within('[data-lcd-calibration]')
    const ruler = within('[data-lcd-ruler]')
    const length = within('[data-lcd-length]')
    const row = n => lcd.locator(`[data-action-row="${n}"]`)
    assert.equal(await mode.inputValue(), '2')
    await within('[data-module-key=settings]').click()
    const before = await caption.textContent(), playing = await media.textContent()
    assert.equal(before, '设置')
    const settingsRows = () => lcd.locator('[data-action-row]').evaluateAll(rows => rows.map(row => row.getAttribute('aria-label')))
    assert.deepEqual(await settingsRows(), ['蓝牙','语言','关于'])
    const miniWidth = (await within('[data-touch=mini] svg').boundingBox()).width
    await mode.selectOption('4')
    await frameSettled(canvas)
    near((await canvas.boundingBox()).width * 1.25, 640, '4× 宽度')
    near((await within('[data-touch=mini] svg').boundingBox()).width, miniWidth, '机身小屏宽度')
    assert.equal(await caption.textContent(), before)
    assert.equal(await media.textContent(), playing)
    if (reference) {
      const scrollable = await within('[data-lcd-scroll]').evaluate(el => {
        el.scrollLeft = el.scrollWidth
        return el.scrollWidth > el.clientWidth && el.scrollLeft > 0
      })
      assert(scrollable, '对照页拉开原图后，高倍率画面应能在预览区内滚动')
    }
    // All three settings are always visible. Vertical swipes leave them in place.
    await lcd.press('ArrowUp')
    assert.deepEqual(await settingsRows(), ['蓝牙','语言','关于'])
    await lcd.press('ArrowDown')
    assert.equal(await caption.textContent(), before)
    await row(1).click()
    assert.match(await caption.textContent(), /语言/)
    await lcd.locator('[data-screen-back]').click()
    assert.equal(await caption.textContent(), before)
    assert.deepEqual(await settingsRows(), ['蓝牙','语言','关于'])
    await page.reload()
    assert.equal(await mode.inputValue(), '4', '像素倍率应记住上次选择')

    await mode.selectOption('physical')
    await calibration.waitFor({ state: 'visible' })
    await length.fill('300')
    await frameSettled(ruler)
    near((await ruler.boundingBox()).width * 1.25, 300, '50 mm 标尺在设备像素中的长度')
    await within('[data-lcd-save]').click()
    await calibration.waitFor({ state: 'hidden' })
    const pitch = diagonalInches * 25.4 / Math.hypot(width, height)
    async function checkMillimetres(dpr) {
      await frameSettled(canvas)
      const box = await canvas.boundingBox()
      near(box.width * dpr, width * pitch * 300 / 50, '校准的实物宽度', 1)
      near(box.height * dpr, height * pitch * 300 / 50, '校准的实物高度', 1)
    }
    await checkMillimetres(1.25)
    await page.reload()
    assert.equal(await mode.inputValue(), 'physical')
    await checkMillimetres(1.25)
    assert(await calibration.isHidden())
    if (!reference) {
      const cdp = await context.newCDPSession(page)
      await cdp.send('Emulation.setDeviceMetricsOverride', { ...page.viewportSize(), mobile: false, deviceScaleFactor: 2 })
      await page.waitForFunction(() => devicePixelRatio === 2)
      await checkMillimetres(2)
      await mode.selectOption('2')
      await frameSettled(canvas)
      near((await canvas.boundingBox()).width * 2, 320, 'DPR 变化后的像素倍率')
    }
    assert.deepEqual(errors, [])
    console.log(`PASS · ${reference ? '展开原图的对照页' : '独立模拟器'}：倍率、触屏行与返回、机身比例、校准、刷新记忆`)
  } finally { await context.close() }
}

let browser
try { browser = await chromium.launch({ headless: true }) }
catch { browser = await chromium.launch({ headless: true, channel: 'chrome' }) }
try {
  for (const theme of ['air', 'lime']) {
    await checkLcdFonts(browser, url, appearance, theme)
    for (const dpr of [1, 1.25, 1.5, 2]) await checkWatchface(browser, dpr, theme)
    await checkWatchface(browser, 1.25, theme, true)
  }
  for (const dpr of [1, 1.25, 1.5, 2]) await checkRaster(browser, dpr)
  for (const dpr of [1, 1.25]) await checkRaster(browser, dpr, true)
  await checkDisplay(browser, false)
  await checkDisplay(browser, true)
} finally { await browser.close() }
