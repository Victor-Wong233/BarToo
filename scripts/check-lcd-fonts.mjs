import { useInitializedDevice } from './initialized-device.mjs'
import assert from 'node:assert/strict'
import { air, lcdThemes, palette } from '../src/device/lcd-theme.js'

const screen = '[data-touch=zoom]'
const family = 'BarToo Pixel'

// Each case opens a fresh device. Check the shipped default before switching
// to the editable Lime palette, without sampling the expected inks from the LCD.
export async function checkLcdTheme(frame, theme, appearance) {
  const selector = frame.locator('select[data-lcd-theme]')
  assert.equal(await selector.inputValue(), 'air', '首次打开使用留白主题')
  const colors = {...palette, ...appearance}
  if (theme === 'lime') {
    const canvas = frame.locator(screen + ' canvas')
    const before = await canvas.evaluate(el => el.toDataURL())
    await selector.selectOption(theme)
    // The SVG updates before the canvas has finished crossfading the two themes.
    await frame.waitForFunction(({screen, before}) => {
      const el = document.querySelector(screen + ' canvas')
      return !el.dataset.moving && el.toDataURL() !== before
    }, {screen, before})
  } else {
    assert.equal(theme, 'air')
    Object.assign(colors, lcdThemes.air, air)
  }
  await frame.locator(screen + ' svg[data-lcd-theme="' + theme + '"]').waitFor({state:'attached'})
  // The Air face uses warm white LEDs independently of its white date ink.
  return {...colors, hour: theme === 'air' ? palette.text : colors.text}
}

function trimInk(rows) {
  const ink = rows.filter(row => row.includes('#'))
  const left = Math.min(...ink.map(row => row.indexOf('#')))
  const right = Math.max(...ink.map(row => row.lastIndexOf('#')))
  return rows.slice(rows.indexOf(ink[0]), rows.lastIndexOf(ink.at(-1)) + 1).map(row => row.slice(left, right + 1))
}

// Read a label from the composited LCD. SVG bounds only identify its location;
// colour and glyph comparisons use the pixels that the user actually sees.
async function sampleLabel(page, label, background, foreground) {
  const sample = await page.locator(screen).evaluate((lcd, {label, background, foreground}) => {
    const svg = lcd.querySelector('svg')
    const group = [...svg.querySelectorAll('[data-lcd-text]')].find(g => g.querySelector('desc')?.textContent === label)
    if (!group) throw Error('屏幕缺少点阵文字 ' + label)
    const transform = svg.getScreenCTM().inverse().multiply(group.getScreenCTM())
    const bounds = group.getBBox()
    const start = new DOMPoint(bounds.x, bounds.y).matrixTransform(transform)
    const end = new DOMPoint(bounds.x + bounds.width, bounds.y + bounds.height).matrixTransform(transform)
    const canvas = lcd.querySelector('canvas')
    const factor = canvas.width / 160
    const x = Math.round(start.x * factor), y = Math.round(start.y * factor)
    const width = Math.round(end.x * factor) - x, height = Math.round(end.y * factor) - y
    if (!(width > 0 && height > 0 && x >= 0 && y >= 0 && x + width <= canvas.width && y + height <= canvas.height)) {
      throw Error(label + ' 字形为空或超出屏幕 ' + JSON.stringify({x,y,width,height}))
    }
    const {data} = canvas.getContext('2d').getImageData(x, y, width, height)
    const rows = []
    let ink = 0
    for (let row = 0; row < height; row++) {
      let line = ''
      for (let col = 0; col < width; col++) {
        const i = (row * width + col) * 4
        const rgb = data[i] << 16 | data[i + 1] << 8 | data[i + 2]
        if (data[i+3] !== 255 || (rgb !== background && rgb !== foreground)) {
          throw Error(label + ' 实际位图包含过渡色 #' + rgb.toString(16) + ' @ ' + (x+col) + ',' + (y+row))
        }
        if (rgb === foreground) ink++
        line += rgb === foreground ? '#' : '.'
      }
      rows.push(line)
    }
    return {ink, rows}
  }, {label, background, foreground})
  assert(sample.ink >= 3, label + ' 没有可见笔画')
  return sample.rows
}

async function checkStudioFont(page) {
  const session = await page.context().newCDPSession(page)
  await session.send('DOM.enable')
  await session.send('CSS.enable')
  try {
    for (const [route, selectors, painted] of [
      ['device', ['#page-title', '#section-name', '[data-module-key=clock]', '[data-lcd-mode]', '#change-input'], ['#page-title', '#section-name']],
      ['map', ['.opmap-label', '#map-search'], ['.opmap-label']],
      ['checks', ['#page-title', '[data-feature-picker]'], ['#page-title']]
    ]) {
      await page.locator('nav a[href="#' + route + '"]').click()
      await page.locator('#' + route + '-panel').waitFor()
      for (const selector of selectors) await page.locator(selector).first().waitFor({state:'attached'})
      const fonts = await page.evaluate(async ({family, selectors}) => {
        const faces = await document.fonts.load('16px "' + family + '"', 'BarToo设置')
        await document.fonts.ready
        return {loaded:faces.length, names:selectors.map(s => getComputedStyle(document.querySelector(s)).fontFamily.split(',')[0].replaceAll('"', '').trim())}
      }, {family, selectors})
      assert(fonts.loaded, route + ' 没有可用的项目点阵字体')
      for (const [i, name] of fonts.names.entries()) assert.equal(name, family, selectors[i])
      const {root} = await session.send('DOM.getDocument')
      for (const selector of painted) {
        const {nodeId} = await session.send('DOM.querySelector', {nodeId:root.nodeId, selector})
        const {fonts} = await session.send('CSS.getPlatformFontsForNode', {nodeId})
        assert(fonts.some(font => font.glyphCount > 0) && fonts.every(font => font.isCustomFont), selector + ' 必须以项目字库绘制文字 ' + JSON.stringify(fonts))
      }
    }
  } finally { await session.detach() }
}

export async function checkLcdFonts(browser, url, appearance, theme) {
  const page = await browser.newPage({viewport:{width:1440,height:1050}, deviceScaleFactor:1.25, timezoneId:'UTC'})
  await useInitializedDevice(page)
  page.setDefaultTimeout(6000)
  const rgb = hex => parseInt(hex.slice(1), 16)
  try {
    // Editable presets provide a full-size Han glyph, Latin/numerals, and an
    // out-of-range codepoint via the same entry point as a real edited spec.
    await page.route('**/spec/features.json', async route => {
      const response = await route.fetch(), spec = await response.json()
      spec.behavior.soundPresets = ['中', 'A0', '🪩']
      await route.fulfill({json:spec})
    })
    await page.clock.setFixedTime(new Date('2026-11-26T15:33:00Z'))
    await page.goto(url)
    const colors = await checkLcdTheme(page, theme, appearance)
    const text = rgb(colors.text), muted = rgb(colors.muted), bg = rgb(colors.bg), raised = rgb(colors.raised)
    const canvas = page.locator(screen + ' canvas')
    const mode = page.locator('[data-lcd-mode]')
    await mode.selectOption('1')
    const module = key => page.locator('[data-module-key=' + key + ']')
    async function show(control) {
      const before = await canvas.evaluate(el => el.toDataURL())
      await control.click()
      await page.waitForFunction(({before, screen}) => document.querySelector(screen + ' canvas').toDataURL() !== before, {before, screen})
      // Page transitions blend two frames; sample only the settled frame.
      await page.waitForFunction(screen => !document.querySelector(screen + ' canvas').dataset.moving, screen)
    }
    // The horizontal face has two full-size captions above the LED numerals.
    await page.waitForFunction(screen => !document.querySelector(screen + ' canvas').dataset.moving, screen)
    const date = trimInk(await sampleLabel(page, '2026-11-26', bg, text))
    const weekday = trimInk(await sampleLabel(page, '周四', bg, muted))
    assert.deepEqual([date[0].length, date.length], [59, 9], '大字横排日期使用 12 px 数字字形')
    assert.deepEqual([weekday[0].length, weekday.length], [24, 11], '大字横排星期使用 12 px 中文字形')
    const nextFace = {click: () => page.locator('[data-touch=zoom]').first().press('ArrowUp')}
    await show(nextFace)
    await page.clock.setFixedTime(new Date('2026-11-26T15:33:02Z'))
    await page.locator(screen+' [data-feedback-overlay]').waitFor({state:'detached'})
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
    // The stacked face draws its numerals as a dot matrix; its weekday is pixel text.
    await sampleLabel(page, '周四', bg, muted)
    await show(nextFace)
    await page.clock.setFixedTime(new Date('2026-11-26T15:33:04Z'))
    await page.locator(screen+' [data-feedback-overlay]').waitFor({state:'detached'})
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
    await sampleLabel(page, '15:33', bg, text)
    // Photos and pixel art play without captions.
    await show(module('photo'))
    assert.equal(await page.locator(screen + ' [data-lcd-text]').count(), 0, '照片播放时不显示文字')
    await show(module('pixel'))
    assert.equal(await page.locator(screen + ' [data-lcd-text]').count(), 0, '像素播放时不显示文字')
    await show(module('lyrics'))
    // The current line is the large animated line; the next line is 1× pixel text.
    await sampleLabel(page, '晚风经过窗边', bg, muted)
    // 1.5: presets live on the EQ key; each press shows the preset name on
    // the EQ sheet (text on the raised sheet). Frozen time keeps it up.
    const eq = page.locator('.bt-buttons [data-act=eq]')
    await show(eq)
    const latin = await sampleLabel(page, 'A0', raised, text)
    assert.deepEqual(trimInk(latin), [
      '...#.....###.', '...#....#...#', '..#.#...#...#', '..#.#...#..##', '.#...#..#.#.#',
      '.#####..##..#', '.#...#..#...#', '#.....#.#...#', '#.....#..###.'
    ], '英文字母与数字须匹配 12 px 点阵')
    await show(eq)
    const replacement = await sampleLabel(page, '🪩', raised, text)
    assert.deepEqual(trimInk(replacement), [
      '###########', '###....####', '##.####.###', '##.####.###', '#######.###', '######.####', '#####.#####',
      '#####.#####', '###########', '#####.#####', '###########'
    ], '超出 BMP 的符号使用项目字库的替代字形')
    await show(eq)
    const native = await sampleLabel(page, '中', raised, text)
    // Golden masks from the 12 px LCD strike (Fusion Pixel 12 px with Unifont
    // fallback) distinguish the actual Latin, Han and replacement shapes.
    assert.deepEqual(trimInk(native), [
      '.....#.....', '.....#.....', '###########', '#....#....#', '#....#....#', '#....#....#', '###########',
      '.....#.....', '.....#.....', '.....#.....', '.....#.....'
    ], '实际 LCD 的「中」须匹配字库')
    await mode.selectOption('2')
    const twice = await sampleLabel(page, '中', raised, text)
    assert.deepEqual(twice, native.flatMap(line => Array(2).fill([...line].map(pixel => pixel + pixel).join(''))), '2× 中文每点覆盖同色的 2×2 块')
    await mode.selectOption('1')
    // Knob feedback is an icon and a slider: no number on the LCD.
    await show(page.locator('[data-dial=volume][data-step="1"]'))
    assert.equal(await page.locator(screen + ' [data-feedback-overlay] [data-lcd-text]').count(), 0, '旋钮反馈不显示文字')
    await checkStudioFont(page)
    console.log('PASS · ' + theme + ' 真实 LCD 表盘、歌词与混排音效预设使用点阵字形，照片、像素与旋钮反馈无文字，2× 汉字逐点一致；模拟器、导图和验证台加载项目字体')
  } finally { await page.close() }
}
