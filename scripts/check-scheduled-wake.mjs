import { useInitializedDevice } from './initialized-device.mjs'
import { localUrl } from './dev-port.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = new URL(process.argv[2] ?? localUrl('/reference/index.html'))
assert(['http:', 'https:'].includes(url.protocol) && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname))
const start = new Date('2026-01-05T08:00:05Z')
const due = new Date('2026-01-05T08:01:00Z').getTime()
let browser
try { browser = await chromium.launch({ headless: true }) }
catch { browser = await chromium.launch({ channel: 'chrome', headless: true }) }

try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 }, timezoneId: 'UTC', reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(6000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.clock.install({ time: start })
  await useInitializedDevice(page)
  await page.goto(url.href)
  const iframe = page.locator('iframe[title*="BarToo"]')
  const root = (await iframe.count() ? iframe.contentFrame() : page).locator('[data-testid=device]')
  const lcd = root.locator('[data-touch=zoom]')
  const row = index => lcd.locator('[data-action-row="' + index + '"]')
  const power = root.locator('[data-knob=volume]') // 1.5: hold VOL for power
  const media = root.locator('[data-status-media]')
  const stripOpacity = () => root.locator('.bt-strip').evaluate(strip => Number(getComputedStyle(strip, '::before').opacity))

  async function checkDisplays(lit) {
    const states = await root.locator('[data-touch] svg').evaluateAll(screens => screens.map(svg => svg.childElementCount > 1))
    assert.deepEqual(states, [lit, lit], '机身小屏与放大触屏应同时亮起或进入黑屏')
  }

  async function holdForStandby() {
    await power.hover()
    await page.mouse.down()
    try { await root.locator('.bt-device-state').filter({ hasText: /^待机$/ }).waitFor() }
    finally { await page.mouse.up() }
    await checkDisplays(false)
    assert.equal(await stripOpacity(), 0)
    assert.equal(await media.textContent(), '音频关闭')
  }

  // Start with an audible session and a non-default brightness; enable the alarm from the app bench.
  await root.locator('[data-dial=light][data-step="-1"]').click()
  assert.equal(await media.textContent(), '播放中')
  const originalOpacity = await stripOpacity()
  const savedLight = await root.locator('[data-val=light]').textContent()
  assert(originalOpacity > 0)
  // Scheduled power on is an app setting, not an LCD screen: the test bench
  // stands in for the app and sets it to the next minute (08:01).
  const appWake = root.locator('[data-app-wake]')
  assert.equal(await appWake.textContent(), 'App：下一分钟定时开机')
  await appWake.click()
  assert.equal(await appWake.textContent(), 'App：关闭定时开机')
  await holdForStandby()

  const remaining = due - await page.evaluate(() => Date.now())
  assert(remaining > 1500, '操作应在计划分钟之前完成')
  await page.clock.fastForward(remaining - 1000)
  assert.equal(await root.getAttribute('data-standby'), 'true')
  await page.clock.runFor(1500)
  assert.equal(await root.getAttribute('data-standby'), 'false')
  await checkDisplays(true)
  assert.equal(await stripOpacity(), 0, '定时开机后灯带应保持熄灭')
  assert.equal(await root.locator('[data-status-lamp]').textContent(), '灯带关闭')
  assert.equal(await media.textContent(), '已暂停')

  // 1.5: the strip comes back by turning LIGHT (0 = off, any step relights it).
  await root.locator('[data-dial=light][data-step="-1"]').click()
  await root.locator('[data-dial=light][data-step="1"]').click()
  assert.equal(await root.locator('[data-val=light]').textContent(), savedLight)
  assert.equal(await stripOpacity(), originalOpacity)
  assert.equal(await media.textContent(), '已暂停')
  await holdForStandby()
  // A short VOL press in standby does nothing; holding VOL starts the device.
  await power.click()
  assert.equal(await root.getAttribute('data-standby'), 'true')
  await power.hover()
  await page.mouse.down()
  try { await page.clock.runFor(1500); assert.equal(await root.getAttribute('data-standby'), 'false') }
  finally { await page.mouse.up() }
  await checkDisplays(true)
  assert.equal(await stripOpacity(), originalOpacity, '手动唤醒应恢复之前开启的灯带')
  assert.equal(await media.textContent(), '已暂停')
  assert.deepEqual(errors, [])
  console.log('PASS · 到点双屏亮、灯带熄灭、音乐暂停；转动 LIGHT 恢复原亮度，长按 VOL 开机仍恢复灯带')
} finally { await browser.close() }
