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
  async function touchDown(...points) {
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
  }
  const release = cancel => cdp.send('Input.dispatchTouchEvent', { type: cancel ? 'touchCancel' : 'touchEnd', touchPoints: [] })
  async function stroke(...points) {
    await touchDown(...points)
    await release(false)
  }
  // Touch the icon centre. Check the opposite key and the LCD's frame to
  // catch an accidental movement of either on pointer down.
  async function pressKey(key, cancel = false) {
    const x = key === 'less' || key === 'prev' ? 15 : 145
    const held = '[data-deck-key="' + key + '"][data-key-pressed="1"]'
    const state = () => host.evaluate(el => {
      const { x, y, width, height } = el.querySelector('[data-touch=zoom]').getBoundingClientRect()
      return [x, y, width, height, el.dataset.knobTarget, el.dataset.light, el.dataset.lightMode, el.dataset.preset,
        el.style.getPropertyValue('--bt-lcd-intensity'), el.style.getPropertyValue('--bt-lamp-color')]
    })
    const before = await state()
    await touchDown([x, 64])
    try {
      await lcd.locator(held + '[transform="translate(' + x + ' 65)"]').waitFor()
      await page.waitForTimeout(110)
      assert.equal(await lcd.locator('[data-key-pressed="1"]').count(), 1)
      assert.ok(await lcd.locator(held + ' path[fill="#fffaf3"]').count(), key + ' did not light up')
      assert.equal(await lcd.locator('[data-deck-key][transform="translate(' + (160-x) + ' 64)"]').count(), 1)
      assert.deepEqual(await state(), before, key + ' changes neither the LCD nor its setting on touch-down')
    } finally {
      await release(cancel)
    }
    await lcd.locator('[data-key-pressed="1"]').waitFor({state:'detached'})
    await lcd.locator('[data-deck-key="' + key + '"][transform="translate(' + x + ' 64)"]').waitFor()
    if (cancel) assert.deepEqual(await state(), before, key + ' cancellation must not commit')
  }

  const press = async () => {
    await host.locator(mobile ? '[data-knob=light]' : '.bt-dial-line [data-act=lightPress]').tap()
    await lcd.scrollIntoViewIfNeeded()
  }
  const targets = ['strip', 'screen', 'static', 'dynamic']
  const jump = target => stroke([62 + 12 * targets.indexOf(target), 89])
  async function expectPage(target, kind) {
    assert.equal(await host.getAttribute('data-page'), 'lightMenu')
    assert.equal(await host.getAttribute('data-knob-target'), target)
    const art = lcd.locator('[data-deck-page="' + target + '"][data-page-x="80"] [data-menu-art="' + kind + '"]')
    await art.waitFor()
    await lcd.locator('[data-deck-page]').nth(1).waitFor({ state: 'detached' })
    assert.equal(await lcd.locator('[data-deck-page]').count(), 1)
    const title = ['灯带亮度', '屏幕亮度', '静态灯光', '动态灯效'][targets.indexOf(target)]
    assert.deepEqual(await lcd.locator('[data-control-deck=light] [data-lcd-text] desc').allTextContents(), [title])
    const keys = kind === 'brightness' ? ['less','more'] : ['prev','next']
    for (const [i,key] of keys.entries()) {
      await lcd.locator('[data-deck-key="' + key + '"][transform="translate(' + (i ? 145 : 15) + ' 64)"]').waitFor()
    }
    assert.equal(await lcd.locator('[data-screen-back],[data-deck-card],[data-type-position],[data-menu-art=lightSide]').count(), 0)
    assert.equal(await lcd.locator('[data-deck-position]').getAttribute('data-deck-position'), (targets.indexOf(target) + 1) + '/4')
    assert.deepEqual(await lcd.locator('[data-screen-command^="page:"]').evaluateAll(items => items.map(el => el.dataset.screenCommand)),
      ['page:0', 'page:1', 'page:2', 'page:3'])
    return art
  }
  // Browsing between the two previews must not silently activate either.
  async function expectLight(screen, mode) {
    const dynamic = screen === 'dynamic'
    const art = await expectPage(screen, dynamic ? 'effect' : 'globe')
    assert.equal(await host.getAttribute('data-light-mode'), String(mode))
    assert.equal(await host.getAttribute('data-light-on'), 'true')
    assert.equal(await host.evaluate(el => el.style.getPropertyValue('--bt-lamp-color').toLowerCase()), '#ffd93d')
    assert.equal(await art.getAttribute('data-art-index'), dynamic ? '0' : '2')
    assert.equal(await lcd.locator('[data-screen-command=middle]').count(), 1)
    assert.equal(await host.locator('[data-val=light]').innerText(), dynamic ? '呼吸' : '黄色')
  }

  const centre = [80, 64]
  await press()
  await expectPage('strip', 'brightness')
  await pressKey('more')
  assert.equal(await host.getAttribute('data-light'), '100', 'Maximum still gives press feedback')
  await pressKey('less', true)
  await pressKey('less')
  assert.equal(await host.getAttribute('data-light'), '90')
  await pressKey('more')
  assert.equal(await host.getAttribute('data-light'), '100')
  // The lower ends of the side keys sit beside the pager, outside the slider.
  await stroke([15, 80])
  assert.equal(await host.getAttribute('data-light'), '90')
  await stroke([145, 80])
  assert.equal(await host.getAttribute('data-light'), '100')
  await stroke([120, 64], [80, 64], [40, 64])
  assert.equal(await host.getAttribute('data-light-on'), 'false')
  assert.equal(await host.getAttribute('data-light'), '0')
  await pressKey('less')
  assert.equal(await host.getAttribute('data-light'), '0', 'Minimum still gives press feedback')
  await stroke([40, 64], [80, 64], [120, 64])
  assert.equal(await host.getAttribute('data-light'), '100')
  assert.equal(await host.getAttribute('data-light-on'), 'true')
  await stroke([14, 13])
  await expectPage('strip', 'brightness')
  const lowered = Number(await host.getAttribute('data-light'))
  assert.ok(lowered > 0 && lowered < 100, 'The former back corner now lowers brightness')
  await stroke([146, 13])
  assert.equal(await host.getAttribute('data-light'), '100')
  await jump('screen')
  await expectPage('screen', 'brightness')
  const screenLevel = () => host.evaluate(el => Number(el.style.getPropertyValue('--bt-lcd-intensity')))
  await pressKey('less')
  assert.equal(await screenLevel(), .9)
  await pressKey('more')
  assert.equal(await screenLevel(), 1)
  await stroke([40, 64])
  assert.equal(await screenLevel(), .1)
  assert.equal(await host.getAttribute('data-light'), '100')
  await stroke([120, 64])
  assert.equal(await screenLevel(), 1)
  await jump('static')
  await expectPage('static', 'globe')
  await press()
  await expectPage('dynamic', 'effect')
  await press()
  await expectPage('strip', 'brightness')
  await jump('static')
  await expectPage('static', 'globe')
  await host.locator('[data-knob=light]').hover()
  await page.mouse.wheel(0, -100)
  await host.locator('[data-val=light]').filter({ hasText: '黄色' }).waitFor()
  await lcd.scrollIntoViewIfNeeded()
  await expectLight('static', 0)
  await jump('dynamic')
  await expectLight('dynamic', 0)
  await jump('static')
  await expectLight('static', 0)
  await jump('dynamic')
  await stroke(centre)
  await expectLight('dynamic', 1)
  await stroke(centre)
  await expectLight('dynamic', 1)
  await jump('static')
  await expectLight('static', 1)
  await lcd.press('Escape')
  assert.equal(await host.getAttribute('data-page'), 'clock')
  assert.equal(await host.getAttribute('data-light-mode'), '1')
  await press()
  await jump('static')
  await expectLight('static', 1)
  await stroke(centre)
  await expectLight('static', 0)
  await stroke(centre)
  await expectLight('static', 0)
  // Within a page the arrows and horizontal swipes change and apply the type.
  for (const [target, kind, start] of [['static', 'globe', 2], ['dynamic', 'effect', 0]]) {
    await jump(target)
    const art = await expectPage(target, kind)
    const checkType = async index => {
      assert.equal(await host.getAttribute('data-knob-target'), target)
      assert.equal(await art.getAttribute('data-art-index'), String(index))
      assert.equal(await host.getAttribute('data-light-mode'), String(target === 'dynamic' ? index + 1 : 0))
      if (target === 'static') assert.equal(await host.evaluate(el => el.style.getPropertyValue('--bt-lamp-color').toLowerCase()),
        index === 2 ? '#ffd93d' : '#20e878')
    }
    await pressKey('next', true)
    await pressKey('next')
    await checkType(start + 1)
    await pressKey('prev')
    await checkType(start)
    await stroke([145, 80])
    await checkType(start + 1)
    await stroke([15, 80])
    await checkType(start)
    await stroke([135, 64], centre, [25, 64])
    await checkType(start + 1)
    await stroke([25, 64], centre, [135, 64])
    await checkType(start)
    await expectPage(target, kind)
  }
  await jump('strip')
  await expectPage('strip', 'brightness')
  await host.locator('[data-act=eq]:visible').first().tap()
  await lcd.scrollIntoViewIfNeeded()
  await lcd.locator('[data-deck-page=eq-0]').waitFor()
  await pressKey('prev', true)
  await pressKey('next')
  assert.equal(await host.getAttribute('data-preset'), '1')
  await pressKey('prev')
  assert.equal(await host.getAttribute('data-preset'), '0')
  await stroke([145, 80])
  assert.equal(await host.getAttribute('data-preset'), '1')
  await stroke([15, 80])
  assert.equal(await host.getAttribute('data-preset'), '0')
  // One physical detent on the small mobile rim is shorter than the
  // normal 7 px drag threshold. It must never be mistaken for a tap.
  for(const type of ['volume','light']){
    const dial=host.locator(mobile?'[data-knob='+type+']':'[data-console-knob='+type+']')
    await dial.scrollIntoViewIfNeeded()
    const rim=mobile?dial.locator('.mobile-metal'):dial
    const {x,y,width,height}=await rim.boundingBox()
    const angle=()=>dial.evaluate(el=>parseFloat(el.style.getPropertyValue('--bt-angle')))
    const start=await angle()
    for(const [event,a] of [['touchStart',0],['touchMove',-Math.PI/10]]){
      await cdp.send('Input.dispatchTouchEvent',{type:event,touchPoints:[
        {id:1,x:x+width*(.5+.45*Math.sin(a)),y:y+height*(.5-.45*Math.cos(a))}
      ]})
    }
    await release(false)
    assert.equal(await angle(),start-18)
    assert.equal(await host.getAttribute('data-muted'),'false')
    if(type==='volume')assert.equal(await host.getAttribute('data-volume'),'15')
  }
  await page.close()
  console.log('PASS LIGHT / EQ · ' + (mobile ? 'mobile' : 'desktop') + ' · aligned side keys, press, cancel, end stops and direct light choices')
}

const browser = await chromium.launch({ headless: true })
try {
  await Promise.all([check(browser, false), check(browser, true)])
} finally {
  await browser.close()
}
