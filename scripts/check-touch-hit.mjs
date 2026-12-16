import { useChineseUi } from './initialized-device.mjs'
import { localUrl } from './dev-port.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = new URL(process.argv[2] ?? localUrl('/'))
assert(['http:', 'https:'].includes(url.protocol) && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname))
let browser
try { browser = await chromium.launch({ headless: true }) }
catch { browser = await chromium.launch({ headless: true, channel: 'chrome' }) }

try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await useChineseUi(page)

  page.setDefaultTimeout(4000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(url.href)
  const iframe = page.locator('iframe[title*="BarToo"]')
  const root = (await iframe.count() ? iframe.contentFrame() : page).locator('[data-testid=device]')
  const caption = root.locator('.bt-lcd-caption')
  const pageTitle = async () => (await caption.textContent()).split(' · ')[0]
  const notice=root.locator('.bt-module-notice')
  const shortcuts=root.locator('[data-module-key]:visible:enabled')

  await root.locator('[data-lcd-mode]').selectOption('1')
  await notice.waitFor()
  assert.match(await notice.innerText(),/首次开机.*点选语言/)
  assert.equal(await root.locator('[data-module-key]:visible').count(),0)
  assert(await notice.evaluate(el=>el.scrollWidth<=el.clientWidth && el.getBoundingClientRect().height<=40),'窄屏首启提示应完整显示在一行')
  await root.locator('[data-touch=zoom] [data-action-row="1"]').click()
  // 1.5: the app page (QR code) comes after the language; skip goes on.
  assert.equal(await root.getAttribute('data-page'),'appPrompt')
  await root.locator('[data-touch=zoom] [data-app-skip]').click()
  assert.equal(await root.getAttribute('data-page'),'clock')
  assert.equal(await shortcuts.count(),5)
  await page.reload()
  await root.locator('[data-module-key=clock]').waitFor()
  assert.equal(await root.getAttribute('data-locale'),'zh-Hans')
  assert.equal(await notice.isHidden(),true)
  await root.locator('[data-region]').selectOption('basic')
  assert.equal(await shortcuts.count(),4)
  await root.locator('[data-region]').selectOption('lyrics-enabled')
  await page.setViewportSize({width:1440,height:1000})
  console.log('PASS · 390px 首启提示、触屏点选语言、刷新记住设置、含歌词五个与基础四个直达入口')

  for (const kind of ['zoom', 'mini']) {
    const touch = root.locator('[data-touch=' + kind + ']')
    const svg = touch.locator('svg')
    const row = i => touch.locator('[data-action-row="' + i + '"]')
    async function point(x, y) {
      await touch.scrollIntoViewIfNeeded()
      // The drawing can be replaced between calls, so map the point in one step.
      return svg.evaluate((el, xy) => {
        const p = new DOMPoint(...xy).matrixTransform(el.getScreenCTM())
        return { x: p.x, y: p.y }
      }, [x, y])
    }
    async function tap(x, y) {
      const p = await point(x, y)
      await page.mouse.click(p.x, p.y)
    }
    await root.locator('[data-scenario]').selectOption('night')
    assert.match(await notice.innerText(),/轻点屏幕唤醒/)
    await tap(80, 126)
    assert.equal(await root.getAttribute('data-screen-off'), 'false')
    assert.equal(await touch.locator('[data-action-row]').count(), 0)
    // A tap on the watch face opens its manage sheet; the first key is the face list.
    await tap(80, 126)
    assert.equal(await root.getAttribute('data-page'), 'clockMenu')
    await tap(26, 28)
    assert.equal(await pageTitle(), '表盘列表')
    // The face list uses the shared header: back on the left, delete on the
    // right. The title band between them is blank and does nothing.
    assert.equal(await touch.locator('[data-screen-back]').count(), 1)
    assert.equal(await touch.locator('[data-screen-command=delete]').count(), 1)
    assert.equal(await touch.locator('[data-screen-command=settings]').count(), 0)
    await tap(80, 14)
    assert.equal(await pageTitle(), '表盘列表')
    await tap(16, 14)
    assert.equal(await root.getAttribute('data-page'), 'clockMenu')
    // A tap outside the sheet closes it.
    await tap(80, 126)
    assert.equal(await root.getAttribute('data-page'), 'clock')
    await tap(80, 126)
    await tap(26, 28)
    assert.equal(await pageTitle(), '表盘列表')
    await touch.press('ArrowUp')
    await touch.press('Enter')
    assert.equal(await root.getAttribute('data-page'), 'clock')
    await root.locator('[data-touch=zoom]').press('Enter')
    await row(0).click()
    assert.equal(await row(1).locator('[data-checked]').count(), 1)
    await tap(80, 8)
    assert.equal(await pageTitle(), '表盘列表')
    await tap(16, 14)
    await tap(80, 100)
    assert.equal(await root.getAttribute('data-page'), 'clock')

    await root.locator('[data-module-key=settings]').click()
    // The three fixed rows open Bluetooth, languages and device information.
    assert.equal(await pageTitle(), '设置')
    assert.equal(await touch.locator('[data-action-row]').count(), 3)
    await tap(80, 14)
    assert.equal(await pageTitle(), '蓝牙')
    const initial = await root.getAttribute('data-bt-auto-connect')
    await tap(130, 42)
    assert.equal(await root.getAttribute('data-bt-auto-connect'), String(initial !== 'true'))
    await tap(16, 14)
    await tap(80, 64)
    assert.equal(await pageTitle(), '语言')
    await tap(16, 14)
    assert.equal(await pageTitle(), '设置')
    // Mute: a VOL press on USB computer audio.
    await root.locator('.bt-labs [data-act=volumePress]').click()
    await touch.press('ArrowDown')
    assert.equal(await pageTitle(), '设置')
    await tap(80, 126)
    assert.equal(await pageTitle(), '关于')
    await tap(80, 42)
    await tap(80, 76)
    assert.equal(await pageTitle(), '关于', 'Firmware and storage are read-only')
    // Factory reset (the last row of About) asks twice, in the shared popup: message on top, Cancel
    // left, the action right. A tap outside the sheet cancels.
    await row(2).click()
    assert.equal(await pageTitle(), '将清除本机模拟设置')
    await tap(80, 8)
    assert.equal(await pageTitle(), '关于')
    await row(2).click()
    await row(1).click()
    assert.equal(await pageTitle(), '再次确认恢复出厂？')
    // A tap on the sheet between its buttons does nothing.
    await tap(80, 30)
    assert.equal(await pageTitle(), '再次确认恢复出厂？')
    // Move only a few pixels from a button onto the sheet below it.
    const button = await row(1).boundingBox()
    const x = button.x + button.width / 2, edge = button.y + button.height
    await page.mouse.move(x, edge - 2)
    await page.mouse.down()
    await page.mouse.move(x, edge + 2)
    await page.mouse.up()
    assert.equal(await pageTitle(), '再次确认恢复出厂？')
    assert.equal(await root.getAttribute('data-muted'), 'true')
    await row(0).click()
    assert.equal(await pageTitle(), '关于')
    assert.equal(await root.getAttribute('data-muted'), 'true')
    await row(2).click()
    await row(1).click()
    await row(1).click()
    assert.equal(await root.getAttribute('data-page'), 'setupLanguage')
    assert.equal(await shortcuts.count(),0)
    assert.equal(await notice.isVisible(),true)
    await row(1).click()
    assert.equal(await root.getAttribute('data-page'), 'appPrompt')
    await row(0).click()
    assert.equal(await pageTitle(), '表盘')
    assert.equal(await root.getAttribute('data-muted'), 'false')
    assert.equal(await root.getAttribute('data-locale'),'zh-Hans')
    console.log('PASS ' + kind + ' · 首触唤醒、顶栏返回与标题空白、键盘确认、确认弹窗点外取消与面板空白、出厂重选语言及滑出按钮取消')
  }
  assert.deepEqual(errors, [])
} finally { await browser.close() }
