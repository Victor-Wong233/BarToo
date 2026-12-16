import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { localUrl } from './dev-port.mjs'
import { useInitializedDevice } from './initialized-device.mjs'
import { localizeDevice } from '../src/device/device-words.js'

const response = await fetch(localUrl('/spec/features.json'))
assert.ok(response.ok, 'Feature map unavailable')
const { behavior: { model: { lightStep, rangeMax, volumeMax } } } = await response.json()

async function check(browser, mobile) {
  const page = await browser.newPage(mobile
    ? { viewport: { width: 430, height: 842 }, isMobile: true, hasTouch: true }
    : { viewport: { width: 1440, height: 1000 } })
  page.setDefaultTimeout(5000)
  await useInitializedDevice(page)
  await page.goto(localUrl(mobile ? '/mobile/?auto=1' : '/#device'))
  const host = page.locator((mobile ? '#mobile-device' : '#device-host') + ' [data-testid=device]')
  const knob = host.locator('[data-knob=light]')
  const label = host.locator('[data-dial-label=light]')
  const value = host.locator('[data-val=light]')
  const icon = host.locator(mobile ? '.mobile-dial[data-knob=light] svg' : '.bt-dial-line:has([data-val=light]) .bt-control-icon svg')
  const symbols = new Map()
  const press = () => mobile ? knob.tap() : host.locator('.bt-dial-line [data-act=lightPress]').click()
  await label.waitFor()
  await value.waitFor()

  // Check the rendered outputs independently of the value printed by the dial.
  const state = () => host.evaluate(el => ({
    target: el.dataset.knobTarget,
    strip: Number(el.dataset.light),
    screen: Math.round(Number(el.style.getPropertyValue('--bt-lcd-intensity')) * 100),
    effect: Number(el.dataset.lightMode),
  }))
  async function expectDial(target, title, expected, locale = 'zh-Hans') {
    const name = localizeDevice(title, locale)
    assert.equal((await state()).target, target)
    assert.equal(await label.innerText(), name)
    assert.equal(await value.getAttribute('aria-label'), name)
    const symbol = await icon.innerHTML()
    if (symbols.has(target)) assert.equal(symbol, symbols.get(target))
    else {
      assert.ok(![...symbols.values()].includes(symbol), 'Each target needs a distinct icon')
      symbols.set(target, symbol)
    }
    if (!mobile) {
      const controls = await host.locator('[data-dial=light]').evaluateAll(keys => keys.map(key => key.ariaLabel))
      assert.deepEqual(controls, ['− ' + name, '+ ' + name])
    }
    assert.equal(await value.innerText(), typeof expected === 'number' ? expected + '%' : localizeDevice(expected, locale))
  }
  async function turn(expected, direction=1) {
    await knob.hover()
    await page.mouse.wheel(0, -100 * direction)
    await value.filter({ hasText: String(expected) }).waitFor()
  }

  const initial = await state()
  assert.equal(initial.strip, rangeMax)
  assert.equal(initial.screen, 100)
  assert.equal(Number(await host.locator('[data-val=volume]').innerText()), volumeMax)
  const strip = initial.strip - lightStep, screen = initial.screen - lightStep
  await expectDial('strip', '灯带亮度', initial.strip)
  await turn(strip, -1)
  assert.deepEqual(await state(), { ...initial, strip })
  await expectDial('strip', '灯带亮度', strip)

  await press()
  await expectDial('screen', '屏幕亮度', initial.screen)
  await turn(screen, -1)
  assert.deepEqual(await state(), { target: 'screen', strip, screen, effect: initial.effect })
  await expectDial('screen', '屏幕亮度', screen)

  await press()
  await expectDial('static', '静态灯光', '橙色')
  await turn('黄色')
  await expectDial('static', '静态灯光', '黄色')
  assert.deepEqual(await state(), { target: 'static', strip, screen, effect: 0 })
  assert.equal(await host.evaluate(el => el.style.getPropertyValue('--bt-lamp-color').toLowerCase()), '#ffd93d')

  await press()
  await expectDial('dynamic', '动态灯效', '呼吸')
  assert.equal((await state()).effect, 0, 'Opening a preview must not replace the current light')
  const start = performance.now()
  await turn('渐变')
  assert.deepEqual(await state(), { target: 'dynamic', strip, screen, effect: 2 })
  await expectDial('dynamic', '动态灯效', '渐变')
  await page.locator('select[data-ui-language]').first().selectOption('en')
  await expectDial('dynamic', '动态灯效', '渐变', 'en')

  await host.and(page.locator('[data-knob-target=strip]')).waitFor({ timeout: 4200 })
  assert.ok(performance.now() - start >= 2900, 'LIGHT reset before three seconds of inactivity')
  assert.equal(await host.getAttribute('data-page'), 'clock')
  await expectDial('strip', '灯带亮度', strip, 'en')
  await turn(strip + lightStep)
  assert.deepEqual(await state(), { target: 'strip', strip: strip + lightStep, screen, effect: 2 })
  await expectDial('strip', '灯带亮度', strip + lightStep, 'en')
  await page.close()
  console.log('PASS LIGHT · ' + (mobile ? 'mobile' : 'desktop') + ' · strip → screen → static → dynamic → strip')
}

const browser = await chromium.launch({ headless: true })
try {
  await Promise.all([check(browser, false), check(browser, true)])
} finally {
  await browser.close()
}
