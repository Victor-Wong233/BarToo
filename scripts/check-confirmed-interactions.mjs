import { useChineseUi } from './initialized-device.mjs'
import { localUrl } from './dev-port.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = new URL(process.argv[2] ?? localUrl('/'))
assert(['http:', 'https:'].includes(url.protocol) && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
const response = await fetch(new URL('/spec/features.json', url))
assert(response.ok)
const spec = await response.json()
const interval = spec.behavior.model.photoIntervalMs

let browser
try { browser = await chromium.launch({headless:true}) }
catch { browser = await chromium.launch({headless:true, channel:'chrome'}) }
try {
  const page = await browser.newPage({viewport:{width:1050,height:900},timezoneId:'UTC'})
  await useChineseUi(page)

  page.setDefaultTimeout(6000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.clock.install({time:new Date('2026-11-30T12:43:00Z')})
  await page.goto(new URL('#device',url).href)
  const main = page.locator('#device-host .bt-device')
  const wf = page.locator('#wireframe-panel')
  const bench = wf.locator('.bt-device')
  const screen = main.locator('[data-touch=zoom]')
  const row = i => screen.locator('[data-action-row="'+i+'"]')
  const tap = () => main.locator('[data-touch=zoom]').press('Enter')
  // The touch pad beside the LCD is gone (1.5): drive gestures with the screen's keys.
  const gesture = direction => screen.press({up:'ArrowUp',down:'ArrowDown',left:'ArrowLeft',right:'ArrowRight',tap:'Enter',back:'Escape'}[direction])
  const module = key => main.locator('[data-module-key="'+key+'"]').click()
  const at = (device,name) => device.locator('[data-touch=zoom] svg[data-device-page="'+name+'"]').waitFor()
  const navigate = key => page.locator('nav a[href="#'+key+'"]').click()
  const profile = () => page.evaluate(()=>localStorage.getItem('bartoo.device.profile.v1'))
  const tryPhoto = async () => {
    await wf.locator('[data-wf-start]').selectOption('page/photo')
    await wf.locator('[data-wf-go]').click()
    await at(bench,'photo')
  }
  const external = main.locator('button[data-external-playback]')
  await at(main,'setupLanguage')
  const fresh = await profile()
  assert(await external.isDisabled(),'首次设置时没有可操作的外部播放会话')
  await navigate('wireframe')
  await tryPhoto()
  assert.equal(await profile(),fresh,'草图走查起点不能给正式设备代选语言')
  await navigate('device')
  await at(main,'setupLanguage')
  await row(1).click() // 简体中文
  await at(main,'appPrompt')
  await row(0).click() // 跳过
  await at(main,'clock')
  await gesture('up')
  const configured = await profile()
  assert.equal(JSON.parse(configured).faceId,spec.behavior.watchfaces[1].id)
  await navigate('wireframe')
  await wf.locator('[data-wf-restart]').click()
  await at(bench,'setupLanguage')
  await tryPhoto()
  await navigate('device')
  await page.reload()
  await at(main,'clock')
  assert.equal(await profile(),configured)
  assert.equal(await main.getAttribute('data-locale'),'zh-Hans')
  assert.equal(await main.getAttribute('data-face-id'),spec.behavior.watchfaces[1].id)
  console.log('PASS D01 · 草图起点及重走首启同时保护未初始化设备和已有正式档案')

  await module('photo')
  await tap()
  await row(0).click() // 选择相簿
  await at(main,'browseAlbums')
  // All photos is the last album, on the second screen of four.
  await main.locator('[data-touch=zoom]').press('ArrowUp')
  await tap()
  await at(main,'photoGrid')
  await row(1).click()
  await at(main,'photoView')
  // The single photo shows the icon sheet: back, play from this photo, delete.
  await row(0).click()
  await at(main,'photoGrid')
  await row(1).click()
  await at(main,'photoView')
  await row(1).click()
  await at(main,'photo')
  // The photo shows no caption while it plays; its position is kept as data.
  const photoLabel = () => screen.locator('[data-photo-position]').getAttribute('data-photo-position')
  const blank = async () => {
    // The slideshow theme animates, so the drawing is replaced every frame: aim at the screen box.
    const box = await screen.boundingBox()
    await page.mouse.click(box.x + box.width / 2, box.y + box.height * .8)
  }
  assert.match(await photoLabel(),/2\/15$/)
  await page.clock.fastForward(interval+250)
  assert.match(await photoLabel(),/3\/15$/,'从此张播放后按间隔播放下一张')
  await tap()
  assert.match(await row(2).textContent(),/循环播放/)
  await row(2).click()
  await row(2).click()
  // The toggle keeps the overlay open; a tap on blank space below it closes it.
  await at(main,'photoMenu')
  await blank()
  await at(main,'photo')
  const selected = await photoLabel()
  for(let i=0;i<2;i++){
    await page.clock.fastForward(interval+250)
    assert.equal(await photoLabel(),selected,'单张播放跨播放间隔停留在同一张')
  }
  console.log('PASS D02 · 相簿内点第二张进入单张，从此张播放后按间隔续播，切到单张播放后停留')

  assert.deepEqual(await main.locator('.bt-keys button').evaluateAll(nodes=>nodes.map(n=>n.dataset.act)),
    ['previous','next','eq','source'])
  assert.deepEqual(await main.locator('.bt-knobs button').evaluateAll(nodes=>nodes.map(n=>n.dataset.knob)),['volume','light'])
  assert.equal(await main.locator('.bt-labs [data-external-playback],.bt-product [data-external-playback]').count(),0)
  await module('settings')
  await at(main,'settings')
  // D25: the root is a fixed list. Check actual hit rows so an empty
  // description list cannot accidentally satisfy the exclusions below.
  const settingsRows = () => screen.locator('[data-settings-page=settings] [data-action-row]').evaluateAll(rows =>
    rows.map(item=>item.getAttribute('aria-label')))
  const entries = ['蓝牙','语言','关于']
  assert.deepEqual(await settingsRows(),entries)
  for(const swipe of ['up','down']){
    await gesture(swipe)
    assert.deepEqual(await settingsRows(),entries)
  }
  const soundRows = new Set(await screen.locator('[data-sketch-region=content] desc').allTextContents())
  assert.ok(![...soundRows].some(s=>/音效|Original|Gaming/.test(s)),'音效只在 EQ 键')
  assert.ok(![...soundRows].some(s=>/静音|音量/.test(s)),'实体旋钮能做的音量与静音不再列入设置')
  assert.ok(![...soundRows].some(s=>/播放音乐|暂停音乐/.test(s)),'设置里没有播放控件')

  // D26: the three-second full-screen menu restores the actual entry.
  await row(2).click()
  await at(main,'about')
  await main.locator('[data-knob=light]').click()
  await at(main,'lightMenu')
  assert.equal(await main.getAttribute('data-knob-target'),'strip')
  await page.clock.fastForward(1800)
  await screen.locator('[data-screen-command="page:1"]').click()
  assert.equal(await main.getAttribute('data-knob-target'),'screen')
  await page.clock.fastForward(1600)
  await at(main,'lightMenu')
  await page.clock.fastForward(1600)
  await at(main,'about')
  assert.equal(await main.getAttribute('data-knob-target'),'strip')
  await gesture('back')
  await at(main,'settings')
  console.log('PASS D25 / D26 · 设置固定三行，LIGHT 重置计时后返回原关于页')

  // The selected source sends the transport state.
  await main.locator('[data-scenario]').selectOption('desk')
  const playing = () => main.getAttribute('data-playing')
  assert(await external.isEnabled())
  assert.equal(await playing(),'true')
  await external.click()
  assert.equal(await playing(),'false')
  await external.click()
  assert.equal(await playing(),'true')
  // 1.5: on USB computer audio (games, any system sound) a VOL press mutes.
  const vol = main.locator('[data-knob=volume]')
  await vol.click()
  assert.equal(await main.getAttribute('data-muted'),'true')
  assert.equal(await playing(),'true','静音时主机仍在播放')
  await vol.click()
  assert.equal(await main.getAttribute('data-muted'),'false')

  // D27: previewing EQ or M must preserve playback. Tapping the active
  // input is a no-op. Only the subsequent source change may interrupt audio.
  const key = name => main.locator('.bt-keys [data-act='+name+']')
  const preset = await main.getAttribute('data-preset')
  await key('eq').click()
  await at(main,'eqMenu')
  assert.equal(await main.getAttribute('data-preset'),preset)
  assert.equal(await screen.locator('[data-screen-back],[data-deck-card],[data-type-position]').count(),0)
  assert.equal(await screen.locator('[data-screen-command^="page:"]').count(),spec.behavior.soundPresets.length)
  await key('eq').click()
  assert.equal(Number(await main.getAttribute('data-preset')),(Number(preset)+1)%spec.behavior.soundPresets.length)
  assert.equal(await playing(),'true')
  await key('source').click()
  await at(main,'sourceMenu')
  assert.equal(await main.getAttribute('data-source'),'USB')
  assert.equal(await playing(),'true')
  assert.deepEqual(await screen.locator('[data-source-item]').evaluateAll(items=>
    items.map(item=>[item.dataset.sourceItem,item.dataset.connected])),[['USB','true'],['BT','false']])
  assert.equal(await screen.locator('[data-screen-back],[data-deck-card],[data-deck-position]').count(),0)
  assert.deepEqual(await screen.locator('[data-screen-command]').evaluateAll(items=>items.map(item=>{
    const {x,y,width,height}=item.getBBox()
    return [item.dataset.screenCommand,x,y,width,height]
  })),[['USB',0,0,80,128],['BT',80,0,80,128]])
  await screen.locator('[data-screen-command=USB]').click()
  assert.equal(await main.getAttribute('data-source'),'USB')
  assert.equal(await playing(),'true')
  await key('source').click()
  assert.equal(await main.getAttribute('data-source'),'BT')
  assert.equal(await playing(),'false')
  assert(await external.isDisabled(),'未连接的手机不能播放')
  console.log('PASS D27 · EQ 与音源首按预览，重复点 USB 不中断，再按 M 才切源并暂停')
  // Pairing happens on the phone; the test bench stands in for it.
  await main.locator('[data-pair-phone]').click()
  assert(await external.isEnabled())
  assert.equal(await playing(),'false')
  await external.click()
  assert.equal(await playing(),'true')
  // On Bluetooth a VOL press plays / pauses.
  await vol.click()
  assert.equal(await playing(),'false')
  assert.equal(await main.getAttribute('data-muted'),'false')
  await vol.click()
  assert.equal(await playing(),'true')
  await external.click()
  assert.equal(await playing(),'false')
  // Test events in the page heading: Bluetooth and UAC connect / disconnect with centred toasts.
  const events = page.locator('#bench-events')
  const toast = () => main.locator('[data-touch=zoom] [data-feedback-kind]').getAttribute('data-feedback-kind')
  // The phone is paired: the first press disconnects it and falls back to USB audio.
  await events.locator('[data-bench=bt]').click()
  assert.equal(await main.getAttribute('data-source'),'USB')
  assert.equal(await toast(),'link')
  assert.equal(await playing(),'false','断开蓝牙后暂停')
  await events.locator('[data-bench=bt]').click()
  assert.equal(await main.getAttribute('data-source'),'BT','新连接接管音箱')
  await events.locator('[data-bench=uac]').click()
  assert.equal(await events.locator('[data-bench=uac]').getAttribute('data-connected'),'false')
  await events.locator('[data-bench=uac]').click()
  assert.equal(await main.getAttribute('data-source'),'USB')
  await events.locator('[data-bench=newUser]').click()
  assert.equal(await main.getAttribute('data-setup-complete'),'false')
  assert.deepEqual(errors,[])
  console.log('PASS D03 · 四键双旋钮、无机内播放入口；模拟电脑与已连接的手机可播停，静音保持播放；测试按键连接、断开蓝牙与 UAC 及新用户初次使用')
} finally { await browser.close() }
