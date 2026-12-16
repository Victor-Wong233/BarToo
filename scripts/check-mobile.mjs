import { useChineseUi } from './initialized-device.mjs'
import { localUrl } from './dev-port.mjs'
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium, devices, webkit } from 'playwright'

const address = new URL(process.argv[2] ?? localUrl('/mobile/'))
address.searchParams.delete('auto')
address.searchParams.delete('model')
const spec = JSON.parse(await readFile(new URL('../public/spec/features.json', import.meta.url), 'utf8'))
const screen = spec.behavior.screen
const geometry = spec.behavior.wireframeLayout
const phones = [
  {id:'iphone-16-plus', ppi:460, width:430, height:932},
  {id:'iphone-x', ppi:458, width:375, height:812},
  {id:'iphone-17-pro-max', ppi:460, width:440, height:956},
]
const defaultPhone = 'iphone-16-plus'
const settings = '[data-mobile-settings]'
const device = '[data-testid=device]'
const lcd = '[data-touch=zoom]'
const physicalWidth = screen.diagonalInches * 25.4 * screen.width / Math.hypot(screen.width, screen.height)
const outputWidth = ppi => physicalWidth * ppi / 25.4
const evidenceDir = new URL('../.bartoo/qa/mobile/', import.meta.url)
const errors = []
const fontBin = await readFile(new URL('../public/fonts/bartoo-lcd-12.bin', import.meta.url))
const hanWidth = fontBin[16 + '中'.charCodeAt(0)*33]
const hanColumns = Array.from({length:hanWidth}, (_,column) =>
  fontBin.readUInt16LE(16 + '中'.charCodeAt(0)*33 + 1 + column*2))

function closeTo(actual, expected, tolerance, reason) {
  assert.ok(Math.abs(actual - expected) <= tolerance, reason + '，实际 ' + actual + '，预期 ' + expected)
}

async function ready(page) {
  await page.locator(device).waitFor()
  await page.waitForFunction(selector => {
    const canvas = document.querySelector(selector + ' canvas')
    return canvas && canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some((value,i) => i%4 !== 3 && value > 60)
  }, lcd)
}

async function state(page, fields) {
  await page.waitForFunction(({device, fields}) => Object.entries(fields).every(([key, value]) =>
    document.querySelector(device)?.dataset[key] === String(value)), {device, fields}, {timeout:3500})
}

async function display(page, expectedPixels) {
  const metrics = await page.locator(lcd).evaluate(el => {
    const {width, height} = el.getBoundingClientRect()
    const canvas = el.querySelector('canvas')
    return {width,height,outputWidth:Number(canvas.dataset.activeWidth),outputHeight:Number(canvas.dataset.activeHeight),dpr:devicePixelRatio}
  })
  closeTo(metrics.outputWidth, expectedPixels, 1, 'LCD 输出像素宽度')
  closeTo(metrics.outputHeight, expectedPixels * screen.height / screen.width, 1, 'LCD 输出像素高度')
  closeTo(metrics.width * metrics.dpr, metrics.outputWidth, 0.25, '竖向工作区中 LCD 的宽度与横向位图对应')
  closeTo(metrics.height * metrics.dpr, metrics.outputHeight, 0.25, 'LCD 纵向物理像素与位图对应')
}

async function checkPixels(page, factor) {
  await display(page, screen.width * factor)
  const uniform = await page.locator(lcd + ' canvas').evaluate((canvas, factor) => {
    const {width,height} = canvas
    const {data} = canvas.getContext('2d').getImageData(0,0,width,height)
    const rgba = new Uint32Array(data.buffer,data.byteOffset,data.byteLength / 4)
    for (let y=0; y<Number(canvas.dataset.activeHeight); y++) {
      for (let x=0; x<Number(canvas.dataset.activeWidth); x++) {
        const topLeft = width * (y - y % factor) + x - x % factor
        if (rgba[width*y + x] !== rgba[topLeft]) return false
      }
    }
    return true
  }, factor)
  assert.ok(uniform, '每个原生像素应填满 ' + factor + ' × ' + factor + ' 色块')
}

async function insets(cdp, landscape, side) {
  if (!cdp) return
  // Simulate the notch and home indicator; desktop WebKit does not provide physical safe-area insets.
  const safe = landscape ? {top:0,bottom:21,left:side,right:side} : {top:side,bottom:34,left:0,right:0}
  await cdp.send('Emulation.setSafeAreaInsetsOverride', {insets:safe})
}

async function layout(page, width, side = 0) {
  const bounds = await page.evaluate(() => {
    const viewport = document.querySelector('meta[name=viewport]')?.content || ''
    const selectors = ['[data-mobile-display]', '[data-lcd-mode]', '[data-touch=zoom]', '[data-knob]', '[data-act=eq]']
    const controls = [...document.querySelectorAll(selectors.join(','))].filter(el => el.getClientRects().length)
    return {outer:document.documentElement.scrollWidth, inside:innerWidth, viewport,
      controls:controls.map(el=>{const r=el.getBoundingClientRect();return {tag:el.getAttribute('aria-label') || el.tagName,left:r.left,right:r.right}})}
  })
  assert.match(bounds.viewport, /viewport-fit\s*=\s*cover/i)
  assert.doesNotMatch(bounds.viewport, /user-scalable\s*=\s*(0|no)|maximum-scale\s*=\s*1(?:[,\s]|$)/i)
  assert.equal(bounds.inside, width)
  assert.equal(bounds.outer, width, '无页面横向溢出')
  for (const control of bounds.controls) {
    assert.ok(control.left >= side-1 && control.right <= width-side+1,
      control.tag + ' 超出安全区 '+JSON.stringify({left:control.left,right:control.right,width,side}))
  }
}

async function showSettings(page, open) {
  const details = page.locator(settings)
  if (await details.evaluate(el=>el.open) !== open) await details.locator('summary').tap()
  if (!open) await page.evaluate(()=>window.scrollTo(0,0))
}

async function singleColumnControls(page, width, side = 0) {
  await layout(page, width, side)
  assert.equal(await page.locator('[data-mobile-rotate], [data-mobile-orientation]').count(),0,'手机页移除横向提示与旧方向开关')
  const screenBox = await page.locator('.mobile-screen-panel').boundingBox()
  const hardwareBox = await page.locator('.mobile-hardware').boundingBox()
  assert.ok(hardwareBox.y >= screenBox.y + screenBox.height-1, '机身控件位于触屏下方')
  closeTo(hardwareBox.x,screenBox.x,1,'机身与屏幕共用单列左边距')
  closeTo(hardwareBox.width,screenBox.width,1,'机身与屏幕共用单列宽度')
  for (const selector of [lcd,'[data-knob=volume]','[data-knob=light]',...['previous','next','eq','source'].map(key=>'.mobile-buttons [data-act='+key+']')]) {
    const control = page.locator(selector)
    await control.scrollIntoViewIfNeeded()
    const usable = await control.evaluate(el => {
      const {left,top,width,height} = el.getBoundingClientRect()
      return width>=44 && height>=44 && el.contains(document.elementFromPoint(left+width/2,top+height/2))
    })
    assert.ok(usable, selector+' 滚动后具备 44px 触区且中心可命中')
  }
  await page.evaluate(()=>window.scrollTo(0,0))
}

async function calibrate(page, length) {
  await page.locator('[data-lcd-calibrate]').tap()
  const input = page.locator('[data-lcd-length]')
  await input.fill(String(length))
  const ruler = await page.locator('[data-lcd-ruler]').boundingBox()
  closeTo(ruler.width * await page.evaluate(()=>devicePixelRatio), length, 1, '50 mm 校准标线')
  await page.locator('[data-lcd-save]').tap()
  await display(page, physicalWidth * length / 50)
}

async function pointsOnLcd(page, points) {
  // The clock redraws its SVG while WebKit waits for a stable scroll target.
  // Scroll the persistent LCD box, then read its current hit layer in one frame.
  const screen = page.locator(lcd)
  await screen.scrollIntoViewIfNeeded()
  return screen.evaluate((surface, points) => {
    const svg = surface.querySelector('svg')
    const matrix = svg.getScreenCTM()
    return points.map(([x,y]) => {
      const p = new DOMPoint(x,y).matrixTransform(matrix)
      if (!svg.contains(document.elementFromPoint(p.x,p.y))) throw Error('触屏命中层被遮挡')
      return {x:p.x,y:p.y}
    })
  }, points)
}

async function press(page, cdp, points, hold = 0) {
  if (!cdp) {
    // WebKit exposes native touch taps in Playwright. Use its native mouse pointer
    // for held/moving strokes; Chromium below also exercises native touch capture.
    const [start, ...moves] = points
    if (!moves.length && !hold) return page.touchscreen.tap(start.x,start.y)
    await page.mouse.move(start.x,start.y)
    await page.mouse.down()
    for (const point of moves) await page.mouse.move(point.x,point.y)
    if (hold) await new Promise(resolve=>setTimeout(resolve,hold))
    return page.mouse.up()
  }
  const send = (type, points) => cdp.send('Input.dispatchTouchEvent', {type,
    touchPoints:points.map(({x,y})=>({x,y,id:1,radiusX:2,radiusY:2,force:0.6}))})
  await send('touchStart', [points[0]])
  for (const point of points.slice(1)) await send('touchMove', [point])
  if (hold) await new Promise(resolve=>setTimeout(resolve,hold))
  await send('touchEnd', [])
}

async function sliderGesture(page, cdp, type) {
  const knob = page.locator('[data-knob=' + type + ']:visible').first()
  await knob.scrollIntoViewIfNeeded()
  const box = await knob.boundingBox()
  const x = box.x + box.width / 2, y = box.y + box.height / 2
  const before = Number(await page.locator(device).getAttribute('data-'+type))
  assert.equal(before, type === 'volume' ? spec.behavior.model.volumeMax : spec.behavior.model.rangeMax)
  const stroke = sign => [0,12,24].map(step => type === 'volume' ? {x:x+sign*step,y} : {x,y:y-sign*step})
  await press(page, cdp, stroke(-1))
  const after = Number(await page.locator(device).getAttribute('data-'+type))
  assert.ok(after < before, type + ' 从最高值反向拖动应降低数值')
  await press(page, cdp, stroke(1))
  assert.equal(Number(await page.locator(device).getAttribute('data-'+type)),before,type + ' 正向拖动应恢复满值')
  const feedback = type === 'light' ? '[data-control-deck="light"]' : '[data-feedback-overlay]'
  assert.ok(await page.locator(lcd + ' ' + feedback).count(), type + ' 调节后 LCD 反馈')
  // Turning LIGHT opens strip brightness. The following press advances to the screen.
  if (type === 'light') await state(page, {page:'lightMenu',knobTarget:'strip'})
  const playing = await page.locator(device).getAttribute('data-playing')
  await knob.tap()
  if (type === 'volume') {
    await page.waitForFunction(({device, playing}) => {
      const d = document.querySelector(device)?.dataset
      return d && (d.playing !== playing || d.muted === 'true')
    }, {device, playing}, {timeout:3500})
  } else await state(page, {page:'lightMenu',knobTarget:'screen'})
}

async function gestures(page, cdp) {
  const stroke = async (points, hold=0) => press(page, cdp, await pointsOnLcd(page,points), hold)
  await stroke([[110,65],[85,65],[50,65]])
  await state(page, {module:'photo'})
  await stroke([[50,65],[85,65],[110,65]])
  await state(page, {module:'clock'})
  await stroke([[80,90],[80,62],[80,30]])
  await state(page,{faceId:spec.behavior.watchfaces[1].id})
  await stroke([[80,30],[80,62],[80,90]])
  await state(page,{faceId:spec.behavior.watchfaces[0].id})
  await stroke([[70,65]], 760)
  await state(page, {page:'clockMenu'})
  await stroke([[80,90]])
  await state(page, {page:'clock'})
  await stroke([[80,65]])
  await state(page, {page:'clockMenu'})
  await stroke([[26,28]])
  await state(page, {page:'faces'})
  const second = geometry.contentY + geometry.rowHeight + geometry.rowGap + geometry.rowHeight/2
  await stroke([[65,second]])
  await state(page, {page:'clock',faceId:spec.behavior.watchfaces[1].id})
  for (const [action,feedback] of [['next','下一首'],['previous','上一首']]) {
    await page.locator('[data-act='+action+']:visible').first().tap()
    assert.ok((await page.locator(lcd+' [data-feedback-overlay]').textContent()).includes(feedback))
  }
  const source = page.locator('[data-act=source]:visible').first()
  await source.tap()
  await state(page,{page:'sourceMenu',source:'USB'})
  await source.tap()
  await state(page,{page:'sourceMenu',source:'BT'})
  await source.tap()
  await state(page,{page:'sourceMenu',source:'USB'})
  await sliderGesture(page, cdp, 'volume')
  await sliderGesture(page, cdp, 'light')
  const power = page.locator('[data-knob=volume]:visible').first() // 1.5: hold VOL for power
  await power.scrollIntoViewIfNeeded()
  const box = await power.boundingBox()
  await press(page, cdp, [{x:box.x+box.width/2,y:box.y+box.height/2}], spec.behavior.powerHoldMs + 220)
  await state(page, {standby:true})
  // In standby a VOL tap does nothing; holding VOL again starts the device.
  await power.tap()
  await state(page, {standby:true})
  await press(page, cdp, [{x:box.x+box.width/2,y:box.y+box.height/2}], spec.behavior.powerHoldMs + 220)
  await state(page, {standby:false})
  await page.waitForTimeout(8200) // the boot animation redraws the LCD every frame
}

async function migration(page) {
  const key = 'bartoo.mobile.lcd.v1'
  const model=page.locator('[data-mobile-display]'), mode=page.locator('[data-lcd-mode]')
  async function load(oldPreferences) {
    await page.evaluate(({key,value})=>localStorage.setItem(key,JSON.stringify(value)),{key,value:oldPreferences})
    await page.reload()
    await ready(page)
    await showSettings(page,true)
  }
  await load({displayId:'iphone-x',mode:'3',calibrations:{'iphone-17-pro-max':828}})
  assert.equal(await model.inputValue(),defaultPhone,'旧版本缺少手动选机记录，未校准的默认 X 迁移到 16 Plus')
  assert.equal(await mode.inputValue(),'3','迁移保留旧的预览倍率')
  await model.selectOption('iphone-17-pro-max')
  await display(page,physicalWidth*828/50)
  await load({displayId:'iphone-x',mode:'physical',calibrations:{'iphone-x':832}})
  assert.equal(await model.inputValue(),'iphone-x','校准过的旧 X 保留')
  await display(page,physicalWidth*832/50)
  await load({displayId:'iphone-17-pro-max',mode:'physical',calibrations:{}})
  assert.equal(await model.inputValue(),'iphone-17-pro-max','旧版主动选择 17 Pro Max 应恢复')
  await model.selectOption('iphone-x')
  await page.reload()
  await ready(page)
  assert.equal(await model.inputValue(),'iphone-x','新版明确选中的 X 即使未校准也应恢复')
  await state(page,{locale:'zh-Hans',setupComplete:true})

  const savedX={displayId:'iphone-x',mode:'physical',calibrations:{'iphone-x':830,'iphone-16-plus':850}}
  await page.evaluate(({key,value})=>localStorage.setItem(key,JSON.stringify(value)),{key,value:savedX})
  const link=new URL(address)
  link.searchParams.set('model',defaultPhone)
  link.searchParams.set('review','touch')
  link.hash='screen'
  await page.goto(link.href)
  await ready(page)
  assert.equal(await model.inputValue(),defaultPhone,'带机型的链接优先于已校准的旧机型')
  await display(page,physicalWidth*850/50)
  const cleaned = new URL(page.url())
  assert.equal(cleaned.searchParams.has('model'),false,'完成本次选机后移除启动参数')
  assert.equal(cleaned.searchParams.get('review'),'touch')
  assert.equal(cleaned.hash,'#screen')
  await showSettings(page,true)
  await model.selectOption('iphone-x')
  await display(page,physicalWidth*830/50)
  await page.reload()
  await ready(page)
  assert.equal(await model.inputValue(),'iphone-x','通过机型链接进入后仍可重新选机并刷新')
  link.searchParams.set('model','unknown-phone')
  await page.goto(link.href)
  await ready(page)
  assert.equal(await model.inputValue(),'iphone-x','未知链接机型沿用当前选择')
  await display(page,physicalWidth*830/50)
}

async function scan(page, expectedPhone, extra = {}) {
  const link=new URL(address)
  link.searchParams.set('auto','1')
  link.searchParams.set('review','scan')
  link.hash='screen'
  if(extra.model) link.searchParams.set('model',extra.model)
  await page.goto(link.href)
  await ready(page)
  assert.equal(await page.locator('[data-mobile-display]').inputValue(),expectedPhone, '扫码选择的尺寸档')
  const url=new URL(page.url())
  assert.equal(url.searchParams.has('auto'),false)
  assert.equal(url.searchParams.has('model'),false)
  assert.equal(url.searchParams.get('review'),'scan')
  assert.equal(url.hash,'#screen')
  if(extra.match) assert.equal(await page.locator(device).getAttribute('data-display-match'),extra.match)
}

async function scanFallback(browser, handset, storageState) {
  // The desktop uses the X's exact dimensions and DPR. Geometry alone must not identify an iPhone.
  const viewport=handset ? {width:393,height:852} : {width:375,height:812}
  const persona=handset ? devices['iPhone 15 Plus'] : devices['Desktop Chrome']
  const ctx=await browser.newContext({...persona,viewport,screen:viewport,deviceScaleFactor:3,storageState})
  try {
    const page=await ctx.newPage()

    await useChineseUi(page)

    await scan(page,storageState?'iphone-17-pro-max':defaultPhone,{match:'fallback'})
    await page.locator(settings+' > summary').click()
    await page.locator('[data-mobile-display]').selectOption('iphone-x')
    await scan(page,'iphone-x',{match:'fallback'})
  } finally { await ctx.close() }
}

async function checkMobileLabels(page, cdp, uiFont) {
  const selectors = ['[data-knob=volume] .mobile-dial-label>span:last-child',
    '[data-knob=light] .mobile-dial-label>span:last-child', '.mobile-help', '.mobile-buttons [data-act=eq]',
    '.mobile-header h1 span', 'select[data-mobile-ui-font]', '[data-mobile-display]', '.mobile-ruler-panel p', '[data-lcd-save]']
  const labels = await page.evaluate(async selectors => {
    await document.fonts.ready
    return selectors.map(selector => {
      const element = document.querySelector(selector), style = getComputedStyle(element)
      const bounds=(element.closest('button,header') ?? element).getBoundingClientRect()
      let clipped=false
      if (bounds.width && !element.matches('select')) {
        const text=document.createTreeWalker(element,NodeFilter.SHOW_TEXT)
        let part
        while ((part=text.nextNode())) {
          if (!part.textContent.trim()) continue
          const range=document.createRange()
          range.selectNodeContents(part)
          for (const r of range.getClientRects()) {
            if (r.left<bounds.left-1 || r.right>bounds.right+1 || r.top<bounds.top-1 || r.bottom>bounds.bottom+1) clipped=true
          }
        }
      }
      return {text:element.textContent.trim(),size:parseFloat(style.fontSize),font:style.fontFamily,clipped}
    })
  },selectors)
  const texts = [/音量/, /灯带/, /旋钮/, /EQ/, /手机模拟器/, /BarToo Pixel/, /iPhone/, /直尺/, /保存校准/]
  for (const [index,label] of labels.entries()) {
    assert.match(label.text,texts[index])
    assert.equal(label.clipped,false,label.text+' 排版完整')
    const firstFamily=label.font.split(',')[0]
    if (uiFont==='pixel') assert.match(firstFamily,/BarToo Pixel/,selectors[index])
    else assert.match(firstFamily,/system-ui|-apple-system|BlinkMacSystemFont|PingFang/i,selectors[index])
    assert.ok(label.size >= 16, label.text + ' 使用可读字号')
  }
  if (cdp) {
    await cdp.send('DOM.enable')
    await cdp.send('CSS.enable')
    const {root}=await cdp.send('DOM.getDocument')
    for (const selector of selectors.slice(0,3)) {
      const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:root.nodeId,selector})
      const {fonts}=await cdp.send('CSS.getPlatformFontsForNode',{nodeId})
      const drawn=fonts.filter(face=>face.glyphCount>0)
      assert.ok(drawn.length && drawn.every(face=>face.isCustomFont===(uiFont==='pixel')),
        selector+' 实际绘制字形使用选定的网页字体 '+uiFont)
    }
  }
}

async function checkShellFontPreference(page, cdp) {
  const choice=page.locator('select[data-mobile-ui-font]')
  assert.equal(await choice.inputValue(),'system','首次使用手机系统字体')
  const bitmap=()=>page.locator(lcd+' canvas').evaluate(canvas=>canvas.toDataURL())
  const original = await bitmap()
  for (const next of ['pixel','system']) {
    await choice.selectOption(next)
    await page.waitForFunction(font=>document.documentElement.dataset.mobileUiFont===font,next)
    await page.locator('[data-lcd-calibrate]').tap()
    assert.equal(await page.locator('[data-lcd-length]').inputValue(),'850','字体切换保留实物标尺读数')
    await checkMobileLabels(page,cdp,next)
    await page.locator('[data-lcd-cancel]').tap()
    await page.reload()
    await ready(page)
    assert.equal(await choice.inputValue(),next,'刷新保留字体设置')
    assert.equal(await page.locator('html').getAttribute('data-mobile-ui-font'),next)
    await display(page,physicalWidth*850/50)
    assert.ok(await bitmap()===original,'操作界面字体切换前后的首启 LCD 位图完全一致')
    await showSettings(page,true)
  }
}

// Check the actual screen capture. A correctly populated canvas can still blur
// when Safari composites fractionally positioned layers.
async function checkChineseScreenshot(page, kind, phone) {
  const label = page.locator(lcd+' [data-action-row="1"] [data-lcd-text]')
  assert.equal(await label.locator('desc').textContent(),'简体中文')
  const ink = label.locator('path').nth(2)
  await page.locator(lcd).scrollIntoViewIfNeeded()
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
  const glyph = await ink.evaluate(el => {
    const m = el.getScreenCTM(), dpr = devicePixelRatio
    return {x:m.e*dpr,y:m.f*dpr,a:m.a*dpr,b:m.b*dpr,c:m.c*dpr,d:m.d*dpr}
  })
  for (const [key,value] of Object.entries({a:4,b:0,c:0,d:4})) {
    closeTo(glyph[key],value,0.05,'字形实际方向与物理像素步距 '+key)
  }
  await mkdir(evidenceDir,{recursive:true})
  const png = await page.screenshot({scale:'device',
    path:fileURLToPath(new URL(phone.id+'-portrait-'+kind.name()+'.png',evidenceDir))})
  const result = await page.evaluate(async ({png,glyph,columns}) => {
    const image = new Image()
    image.src='data:image/png;base64,'+png
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width=canvas.height=68
    const ctx=canvas.getContext('2d')
    const x=Math.round(glyph.x), y=Math.round(glyph.y)
    ctx.drawImage(image,x-2,y-2,68,68,0,0,68,68)
    const rgba=ctx.getImageData(0,0,68,68).data
    const rgb=(x,y)=>{const n=(y*68+x)*4;return rgba[n]*65536+rgba[n+1]*256+rgba[n+2]}
    let best=Infinity
    for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++){
      const colour=[null,null]
      let mismatch=0
      for(let py=0;py<64;py++) for(let px=0;px<columns.length*4;px++){
        const col=Math.floor(px/4), row=Math.floor(py/4)
        const bit=(columns[col] >> row) & 1
        const pixel=rgb(px+2+dx,py+2+dy)
        if(colour[bit]===null) colour[bit]=pixel
        else if(colour[bit]!==pixel) mismatch++
      }
      if(colour[1]-colour[0]>0x303030) best=Math.min(mismatch,best)
    }
    return best
  },{png:png.toString('base64'),glyph,columns:hanColumns})
  assert.equal(result,0,'手机截屏「中」的每个物理像素应与 LCD 字库的 4× 实色点阵一致')
}

async function runEngine(kind, phone, full) {
  const browser = await kind.launch({headless:true})
  const viewport = {width:phone.width,height:phone.height-90}
  const context = await browser.newContext({...devices['iPhone 15 Plus'],viewport,
    screen:{width:phone.width,height:phone.height},locale:'zh-CN',reducedMotion:'reduce'})
  try {
    const page = await context.newPage()

    await useChineseUi(page)

    page.setDefaultTimeout(6000)
    page.on('pageerror',error=>errors.push(error.message))
    page.on('console',msg=>{if(msg.type()==='error') errors.push(msg.text())})
    const cdp = kind === chromium ? await context.newCDPSession(page) : null
    const notch = phone.id === 'iphone-x' ? 44 : 62
    await insets(cdp,false,notch)
    await page.goto(address.href)
    await ready(page)
    const model=page.locator('[data-mobile-display]'), mode=page.locator('[data-lcd-mode]')
    assert.equal(await model.inputValue(),defaultPhone)
    assert.equal(await mode.inputValue(),'physical')
    assert.deepEqual(await page.evaluate(()=>[window.screen.width,window.screen.height,devicePixelRatio]),
      [phone.width,phone.height,3],'竖屏扫码使用完整手机屏幕规格，Safari 工具栏仅占用视口高度')
    await scan(page,phone.id,{match:'matched'})
    await singleColumnControls(page,phone.width)
    await display(page,outputWidth(phone.ppi))
    if (full) {
      for (const oldMode of ['auto','system']) {
        await page.evaluate(value=>localStorage.setItem('bartoo.mobile.orientation.v1',value),oldMode)
        await page.reload()
        await ready(page)
        await singleColumnControls(page,phone.width)
        await display(page,outputWidth(phone.ppi))
      }
      await scan(page,'iphone-x',{model:'iphone-x'})
      await showSettings(page,true)
      await model.selectOption('iphone-17-pro-max')
      await page.reload()
      await ready(page)
      assert.equal(await model.inputValue(),'iphone-17-pro-max','扫码或显式机型链接仅在打开时选机')
      await scan(page,phone.id,{match:'matched'})
      if (cdp) {
        await scanFallback(browser,true)
        await scanFallback(browser,false,await context.storageState())
      }
    }
    await state(page,{setupComplete:false,page:'setupLanguage'})
    await showSettings(page,true)
    await calibrate(page,850)
    await checkShellFontPreference(page,cdp)
    await mode.selectOption('4')
    await showSettings(page,false)
    await checkPixels(page,4)
    await checkChineseScreenshot(page,kind,phone)
    const secondRow=32+16 // 1.5 first-run list: no title, four 32 px rows from the top
    const [zh]=await pointsOnLcd(page,[[65,secondRow]])
    await page.touchscreen.tap(zh.x,zh.y)
    // 1.5: the app page (QR code) follows; the skip key sits at the bottom centre.
    await state(page,{locale:'zh-Hans',setupComplete:true,page:'appPrompt'})
    const [skip]=await pointsOnLcd(page,[[80,110]])
    await page.touchscreen.tap(skip.x,skip.y)
    await state(page,{locale:'zh-Hans',setupComplete:true,page:'clock'})
    if (cdp) {
      assert.equal(await page.locator(lcd).evaluate(el=>getComputedStyle(el).webkitTapHighlightColor),
        'rgba(0, 0, 0, 0)','触屏按下不会将整面 LCD 染成浏览器高亮色')
    }
    await gestures(page,cdp)
    const selected={locale:'zh-Hans',faceId:spec.behavior.watchfaces[1].id}
    await state(page,selected)
    await showSettings(page,true)
    await mode.selectOption('physical')
    await showSettings(page,false)
    // A short landscape viewport should still allow access to every control by vertical scrolling.
    await insets(cdp,true,notch)
    await page.setViewportSize({width:phone.height,height:Math.min(340,phone.width-54)})
    await singleColumnControls(page,phone.height,cdp?notch:0)
    await display(page,physicalWidth*850/50)
    await state(page,selected)
    await insets(cdp,false,notch)
    await page.setViewportSize({width:phone.width,height:phone.height})
    await singleColumnControls(page,phone.width)
    await display(page,physicalWidth*850/50)
    await state(page,selected)
    const [point]=await pointsOnLcd(page,[[78,65]])
    await page.touchscreen.tap(point.x,point.y)
    await state(page,{page:'clockMenu'}) // since 1.4 a clock tap opens the manage sheet
    await scan(page,phone.id,{match:'matched'})
    await display(page,physicalWidth*850/50)
    if (full) {
      await showSettings(page,true)
      for (const value of [1,2,3,4,5,6]) {
        await mode.selectOption(String(value))
        await checkPixels(page,value)
      }
      await page.reload()
      await ready(page)
      assert.equal(await mode.inputValue(),'6')
      await state(page,{locale:'zh-Hans'})
      await showSettings(page,true)
      await mode.selectOption('physical')
      await calibrate(page,780)
      await page.reload()
      await ready(page)
      await display(page,physicalWidth*780/50)
      await showSettings(page,true)
      await model.selectOption('iphone-x')
      await display(page,outputWidth(458))
      await calibrate(page,820)
      await model.selectOption('iphone-17-pro-max')
      await display(page,outputWidth(460))
      await calibrate(page,850)
      await page.reload()
      await ready(page)
      assert.equal(await model.inputValue(),'iphone-17-pro-max')
      await display(page,physicalWidth*850/50)
      await showSettings(page,true)
      await model.selectOption(defaultPhone)
      await display(page,physicalWidth*780/50)
      await model.selectOption('iphone-x')
      await display(page,physicalWidth*820/50)
      await page.locator('[data-lcd-calibrate]').tap()
      await page.locator('[data-lcd-reset]').tap()
      await display(page,outputWidth(458))
      await model.selectOption(defaultPhone)
      await page.locator('[data-lcd-calibrate]').tap()
      await page.locator('[data-lcd-reset]').tap()
      await display(page,outputWidth(phone.ppi))
      await migration(page)
    }
    console.log('PASS',kind.name(),browser.version(),phone.id,phone.width+'×'+phone.height,'DPR 3 · 竖向扫码、双字体、LCD 点阵、转屏校准、真实触点')
  } finally {
    await context.close()
    await browser.close()
  }
}

for (const engine of [chromium,webkit]) {
  for (const phone of phones) await runEngine(engine,phone,phone === phones[0])
}
assert.deepEqual(errors,[],'移动页面脚本与资源错误')
console.log('PASS · 三款手机双引擎竖向操作，覆盖字体切换与刷新、旧设置迁移、标尺与整数点阵、两个方向的单列触点。实际尺寸另用真机直尺核准。')
