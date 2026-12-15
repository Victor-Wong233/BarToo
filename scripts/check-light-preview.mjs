import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { localUrl } from './dev-port.mjs'
import { useInitializedDevice } from './initialized-device.mjs'

async function check(browser, mobile) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 430, height: 842 } : { width: 1440, height: 1000 },
    deviceScaleFactor: mobile ? 3 : 1, isMobile: mobile, hasTouch: true,
  })
  page.setDefaultTimeout(5000)
  await useInitializedDevice(page)
  await page.goto(localUrl(mobile ? '/mobile/?auto=1' : '/#device'))
  const host = page.locator((mobile ? '#mobile-device' : '#device-host') + ' [data-testid=device]')
  const lcd = host.locator('[data-touch=zoom]')
  const cdp = await page.context().newCDPSession(page)
  await lcd.scrollIntoViewIfNeeded()

  // Send real touch sequences through the simulator's hit layer in native LCD coordinates.
  async function stroke(...points) {
    const touches = await lcd.evaluate((el, points) => {
      const matrix = el.querySelector('svg').getScreenCTM()
      return points.map(([u, v]) => {
        const { x, y } = new DOMPoint(u, v).matrixTransform(matrix)
        if (!el.contains(document.elementFromPoint(x, y))) throw Error('LCD touch point obscured')
        return { x, y, id: 1 }
      })
    }, points)
    for (const [i, point] of touches.entries()) {
      await cdp.send('Input.dispatchTouchEvent', { type: i ? 'touchMove' : 'touchStart', touchPoints: [point] })
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }

  // Verify both the preview and the simulated strip, including the inactive preview.
  async function expectLight(screen, mode) {
    const dynamic = screen === 'dynamic'
    const apply = lcd.locator('[data-screen-command="part:0:2"]')
    assert.equal(await host.getAttribute('data-page'), 'settings')
    assert.equal(await host.getAttribute('data-light-mode'), String(mode))
    assert.equal(await host.getAttribute('data-light-on'), 'true')
    assert.equal(await host.evaluate(el => el.style.getPropertyValue('--bt-lamp-color')), '#ff8000')
    assert.equal(await apply.getAttribute('data-light-apply'), screen)
    const item = lcd.locator(dynamic ? '[data-effect]' : '[data-colour-block]')
    assert.equal(await item.getAttribute(dynamic ? 'data-effect' : 'data-swatch'), dynamic ? '1' : '#ff8000')
    const state = await item.getAttribute(dynamic ? 'data-effect-state' : 'data-swatch-state')
    assert.equal(state, dynamic === Boolean(mode) ? 'on' : 'off')
    assert.equal(await lcd.locator('[data-position-dots]').getAttribute('data-position-dots'), dynamic ? '1/8' : '2/8')
  }

  const centre = [80, 59]
  const up = () => stroke(centre, [80, 35], [80, 10])
  const down = () => stroke(centre, [80, 85], [80, 111])
  await stroke([35, 59], centre, [130, 59]) // Clock → Settings
  await stroke([135, 59]) // Red → orange via the right arrow
  await expectLight('static', 0)
  await up()
  await expectLight('dynamic', 0)
  await down() // Start on the inactive effect. Swiping must not apply it.
  await expectLight('static', 0)
  await up()
  await stroke(centre)
  await expectLight('dynamic', 1)
  await stroke(centre)
  await expectLight('dynamic', 1)
  await down()
  await expectLight('static', 1)
  await stroke(centre, [55, 59], [20, 59]) // Horizontal swipe on the inactive colour → Clock
  assert.equal(await host.getAttribute('data-module'), 'clock')
  assert.equal(await host.getAttribute('data-light-mode'), '1')
  await stroke([35, 59], centre, [130, 59])
  await expectLight('static', 1)
  await stroke(centre)
  await expectLight('static', 0)
  await stroke(centre)
  await expectLight('static', 0)
  await page.close()
  console.log('PASS light preview · ' + (mobile ? 'mobile' : 'desktop') + ' · orange → breathing → orange')
}

const browser = await chromium.launch({ headless: true })
try {
  await Promise.all([check(browser, false), check(browser, true)])
} finally {
  await browser.close()
}
