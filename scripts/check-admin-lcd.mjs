import { useInitializedDevice } from './initialized-device.mjs'
import assert from 'node:assert/strict'
import { lcdThemes } from '../src/device/lcd-theme.js'
import { localizeDevice } from '../src/device/device-words.js'

const adminCanvas = '.adm-preview canvas'
const deviceCanvas = '[data-touch=zoom] canvas'

// Use a private browser context to stage a deliberately non-gold theme in the
// editor. Only the simulator tab's read response receives the matching fixture.
export async function checkAdminLcd(page, base, spec) {
  const context = await page.context().browser().newContext({
    deviceScaleFactor:1.25, viewport:{width:1280, height:900}, timezoneId:'UTC'
  })
  try {
    const appearance = {accent:'#35cfff', text:'#ffd6e8', muted:'#b296ff', selection:'#4c3868'}
    const candidate = structuredClone(spec)
    candidate.behavior.appearance = appearance
    await useInitializedDevice(context)
    const studio = await context.newPage()
    const admin = await context.newPage()
    const start = new Date('2026-11-26T15:33:00Z')
    await Promise.all([studio.clock.setFixedTime(start), admin.clock.setFixedTime(start)])
    await studio.route('**/spec/features.json', route => route.fulfill({json:candidate}))
    await Promise.all([studio.goto(base + '/#device'), admin.goto(base + '/specs/#foundations')])
    for (const [role, color] of Object.entries(appearance)) {
      await admin.locator('[data-param="appearance.' + role + '"]').fill(color)
    }
    await admin.getByRole('button', {name:'暂存参数'}).click()
    await studio.locator('[data-lcd-mode]').selectOption('2')
    const device = studio.locator(deviceCanvas)
    const preview = admin.locator(adminCanvas)
    let previous = ''
    async function matchingFrame(label, expectedColors = []) {
      await studio.waitForFunction(({selector, previous})=>{
        const canvas = document.querySelector(selector)
        return canvas && !canvas.dataset.moving && canvas.getContext('2d').getImageData(0, 0, 1, 1).data[3] === 255 && canvas.toDataURL() !== previous
      }, {selector:deviceCanvas, previous})
      const expected = await device.evaluate(c=>c.toDataURL())
      await admin.waitForFunction(({selector, expected})=>document.querySelector(selector)?.toDataURL() === expected,
        {selector:adminCanvas, expected}, {timeout:5000})
      const painted = await preview.evaluate((c, colors)=>{
        const {data} = c.getContext('2d').getImageData(0, 0, c.width, c.height)
        const found = new Set()
        const value = i=>(data[i] << 16) | (data[i+1] << 8) | data[i+2]
        for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) {
          const i = (y*c.width+x)*4, px = value(i)
          if ([i+4, i+c.width*4, i+c.width*4+4].some(neighbor=>value(neighbor)!==px)) throw Error('2× 点阵色块不一致')
          found.add(px)
        }
        return colors.every(color=>found.has(parseInt(color.slice(1), 16)))
      }, expectedColors)
      assert(painted, label + ' 应绘出指定的候选颜色')
      previous = expected
    }
    // Air overrides the candidate. Lime reads the staged roles, which must also
    // survive preview reconstruction when switching standards pages.
    const studioTheme = studio.locator('select[data-lcd-theme]')
    const adminTheme = admin.locator('select[data-preview-theme]')
    assert.equal(await studioTheme.inputValue(), 'air')
    assert.equal(await adminTheme.inputValue(), 'air')
    await matchingFrame('默认留白表盘', [lcdThemes.air.accent, lcdThemes.air.text, lcdThemes.air.muted])
    await studioTheme.selectOption('lime')
    await adminTheme.selectOption('lime')
    await matchingFrame('暂存参数后的候选表盘', [appearance.accent, appearance.text, appearance.muted])
    // The digital clock was checked in the editor. Continue with the other four modules.
    // Settings uses editable text and muted inks for labels and chevrons.
    const roles = {photo:[], pixel:[], lyrics:['accent','muted'], settings:['text','muted']}
    for (const [key, colors] of Object.entries(roles)) {
      await studio.locator('[data-module-key=' + key + ']').click()
      await admin.goto(base + '/specs/#pages/' + key)
      assert.equal(await adminTheme.inputValue(), 'lime')
      await matchingFrame(key, colors.map(role=>appearance[role]))
    }
    // Settings is a single, non-scrolling list. Tap its second row on both LCDs.
    await studio.locator('[data-touch=zoom] [data-action-row="1"]').click()
    await admin.locator('.adm-lcd-hit [data-action-row="1"]').click()
    await matchingFrame('系统语言焦点', [appearance.selection, appearance.accent])
    const bounds = await preview.evaluate(c=>{
      const r = c.getBoundingClientRect()
      return {width:c.width, height:c.height, displayWidth:r.width * devicePixelRatio, displayHeight:r.height * devicePixelRatio,
        left:r.left * devicePixelRatio, top:r.top * devicePixelRatio}
    })
    const {width, height} = candidate.behavior.screen
    assert.deepEqual([bounds.width,bounds.height], [2 * width,2 * height])
    assert(Math.abs(bounds.displayWidth-bounds.width) < .04 && Math.abs(bounds.displayHeight-bounds.height) < .04, '后台 LCD 显示器像素尺寸')
    assert(Math.abs(bounds.left-Math.round(bounds.left)) < .04 && Math.abs(bounds.top-Math.round(bounds.top)) < .04, '后台 LCD 像素原点')

    await studio.locator('[data-module-key=clock]').click()
    await admin.goto(base + '/specs/#pages/clock')
    await matchingFrame('操作前表盘')
    const idle = previous
    await studio.locator('[data-dial=volume][data-step="1"]').click()
    await admin.getByRole('button', {name:'VOL ＋', exact:true}).click()
    // Knob feedback is drawn in the grey ramp, not the editable roles.
    await matchingFrame('旋钮浮层')
    const until = start.getTime() + candidate.behavior.overlayMs
    const setTime = ms=>Promise.all([studio.clock.setFixedTime(new Date(ms)), admin.clock.setFixedTime(new Date(ms))])
    // The clock colon blinks with the seconds: compare on the next even second.
    const settled = Math.ceil((until + 1) / 2000) * 2000
    await setTime(settled)
    await matchingFrame('浮层自动清除')
    // The seconds scale advances even though the colon is in the same phase.
    // Check both full canvases above, then compare all but the changing tick row.
    assert.ok(await device.evaluate(async (canvas, before) => {
      const original = new Image()
      original.src = before
      await original.decode()
      const {width, height} = canvas
      const copy = document.createElement('canvas')
      copy.width = width
      copy.height = height
      const ctx = copy.getContext('2d')
      ctx.drawImage(original,0,0)
      const old = ctx.getImageData(0,0,width,height).data
      const now = canvas.getContext('2d').getImageData(0,0,width,height).data
      return now.every((value,index) => {
        if (value === old[index]) return true
        const y = Math.floor(index/(width*4))
        return y>=216 && y<220
      })
    },idle), '浮层到期后，除秒刻度外应逐像素恢复原表盘')
    const restored = previous
    await studio.locator('[data-knob=volume]').click()
    const pressVolume = admin.getByRole('button', {name:'VOL 短按', exact:true})
    await pressVolume.click()
    await matchingFrame('静音提示')
    await setTime(settled + candidate.behavior.overlayMs + 2)
    await matchingFrame('静音常驻图标')
    assert.notEqual(previous, restored, '静音标记在提示消退后仍可见')
    const scenePanel = admin.locator('.adm-scene-controls')
    const region = scenePanel.getByLabel('模块配置')
    const scene = scenePanel.getByLabel('场景', {exact:true})
    const picker = admin.getByRole('combobox', {name:'预览页面'})
    const status = scenePanel.locator('[data-preview-media]')
    const caption = admin.locator('.adm-preview output').first()
    assert.equal(await scenePanel.getAttribute('open'), null)
    await scenePanel.locator('summary').click()
    await picker.selectOption('lyrics')
    await region.selectOption('basic')
    assert.equal(await picker.locator('option[value=lyrics]').count(), 0)
    assert.equal(await picker.inputValue(), 'settings')
    await scene.selectOption('bluetooth')
    assert.match(await status.textContent(), /蓝牙 · 等待连接 · 已暂停/)
    assert.equal(await picker.inputValue(), 'photo')
    await scene.selectOption('empty')
    assert.equal(await picker.inputValue(), 'pixel')
    await scenePanel.getByRole('button', {name:'下一首'}).click()
    assert.match(await caption.textContent(), /无可用媒体会话/)
    await scene.selectOption('no-metadata')
    assert.equal(await picker.inputValue(), 'clock')
    await region.selectOption('lyrics-enabled')
    await scene.selectOption('night')
    assert.match(await caption.textContent(), /息屏/)
    assert(await picker.isDisabled())
    await admin.getByRole('button', {name:'轻点',exact:true}).click()
    assert(!await picker.isDisabled())
    await scene.selectOption('no-metadata')
    assert.equal(await picker.inputValue(), 'lyrics')
    await scene.selectOption('desk')
    await scenePanel.getByRole('button', {name:'下一首'}).click()
    assert.match(await status.textContent(), /窗边/)
    await scenePanel.getByRole('button', {name:'上一首'}).click()
    assert.match(await status.textContent(), /夜航/)
    await scenePanel.getByRole('button', {name:'EQ', exact:true}).click()
    assert((await caption.textContent()).includes(localizeDevice(candidate.behavior.soundPresets[0], 'zh-Hans')), 'EQ 首按显示当前预设')
    await scenePanel.getByRole('button', {name:'EQ', exact:true}).click()
    assert((await caption.textContent()).includes(localizeDevice(candidate.behavior.soundPresets[1], 'zh-Hans')), 'EQ 再按显示第二档预设')
    const src = scenePanel.getByRole('button', {name:'音源', exact:true})
    await src.click()
    assert.match(await status.textContent(), /USB/)
    await src.click()
    assert.match(await status.textContent(), /蓝牙 · 等待连接/)
    await scenePanel.getByRole('button', {name:/VOL 长按/}).click()
    await admin.waitForFunction(()=>document.querySelector('.adm-preview output').textContent==='待机',
      null, {timeout:candidate.behavior.powerHoldMs + 2000})
    // In standby a short press does nothing; a second hold starts the device.
    await pressVolume.click()
    assert.equal(await admin.locator('.adm-preview output').textContent(), '待机')
    await scenePanel.getByRole('button', {name:/VOL 长按/}).click()
    await admin.waitForFunction(()=>document.querySelector('.adm-preview output').textContent!=='待机',
      null, {timeout:candidate.behavior.powerHoldMs + 2000})
    assert(!await picker.isDisabled())
    assert(!((await caption.textContent()).includes('待机')))
    assert.equal(await studio.locator('select[data-region]').inputValue(), 'lyrics-enabled')
    assert.equal(await studio.locator('select[data-scenario]').inputValue(), 'desk')
    assert.equal(await studio.locator('[data-testid=device]').getAttribute('data-muted'), 'true')
    assert.equal(await device.evaluate(c=>c.toDataURL()), previous, '后台场景与实体键操作仅作用于后台预览实例')
    console.log('通过 · 默认留白、四个候选色及五模块 2× 点阵、静音和 VOL 浮层，模块配置与五种场景、四个实体键和主模拟器状态隔离。')
  } finally { await context.close() }
}
