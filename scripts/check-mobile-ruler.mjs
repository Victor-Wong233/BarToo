import { useChineseUi } from './initialized-device.mjs'
import { localUrl } from './dev-port.mjs'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium, devices, webkit } from 'playwright'

const address = new URL(process.argv[2] ?? localUrl('/mobile/'))
address.searchParams.set('auto', '1')
const spec = JSON.parse(await readFile(new URL('../public/spec/features.json', import.meta.url), 'utf8'))
const {width, height, diagonalInches} = spec.behavior.screen
const widthMm = diagonalInches * 25.4 * width / Math.hypot(width,height)
const phones = [
  {id:'iphone-16-plus', width:430, height:932, ppi:460},
  {id:'iphone-x', width:375, height:812, ppi:458},
  {id:'iphone-17-pro-max', width:440, height:956, ppi:460}
]
const entry = '[data-mobile-calibration-entry]'
const ruler = '[data-lcd-ruler]'
const settings = '[data-mobile-settings]'
const lengthInput = '[data-lcd-length]'
const mode = '[data-lcd-mode]'
const expectedRuler = phone => Math.round(50 * phone.ppi / 25.4)
const viewport = (phone, portrait) => portrait
  ? {width:phone.width, height:phone.height-54} : {width:phone.height, height:phone.width-54}

async function settingsOpen(page, open) {
  if (await page.locator(settings).evaluate(el=>el.open) !== open) {
    await page.locator(settings+' > summary').tap()
  }
}

async function checkLcd(page, pixels) {
  const rect = await page.locator('[data-touch=zoom]').boundingBox()
  const actual = 3 * rect.width
  assert.ok(Math.abs(actual - pixels) < 1, 'LCD 可见宽度 '+actual+'，预期 '+pixels+' 手机像素')
}

async function ticks(page, length, reference = 50) {
  await page.evaluate(async ()=>{
    await document.fonts.ready
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  })
  const observed = await page.locator(ruler).evaluate(el => {
    const r = el.getBoundingClientRect()
    const tick = getComputedStyle(el,'::before')
    return {x:r.x,y:r.y,width:r.width,height:r.height,color:tick.backgroundColor,
      reference:Number(el.dataset.referenceMm),
      rightEdge:el.parentElement.getBoundingClientRect().right,
      scrolled:el.parentElement.scrollLeft,
      halfTick:parseFloat(tick.height)/2, dpr:devicePixelRatio,
      viewportWidth:innerWidth,viewportHeight:innerHeight}
  })
  const {x,y,width,height,halfTick,dpr} = observed
  const start = x
  const end = x+width
  const cross = y+height-halfTick
  assert.equal(observed.reference,reference)
  assert.equal(await page.locator('[data-ruler-reference-text]').textContent(),reference+' 毫米')
  assert.equal(await page.locator('[data-ruler-end]').textContent(),reference+' mm')
  assert.equal(observed.scrolled,0)
  assert.ok(start >= 0 && end+1 <= Math.min(observed.viewportWidth,observed.rightEdge) &&
    cross >= 0 && cross < observed.viewportHeight, '两端刻线应同时在当前视口')
  const rgb = observed.color.match(/\d+/g).slice(0,3).map(Number)
  const png = await page.screenshot({scale:'device'})
  const [first,last] = await page.evaluate(async ({png,origins,perpendicular,rgb}) => {
    const image = new Image()
    image.src = 'data:image/png;base64,'+png
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width=image.width
    canvas.height=image.height
    const context=canvas.getContext('2d',{willReadFrequently:true})
    context.drawImage(image,0,0)
    return origins.map(origin=>{
      const start=origin-3
      const stripe=context.getImageData(start,perpendicular,10,1)
      const samples=[]
      for(let i=0;i<10;i++) {
        if(rgb.every((c,k)=>Math.abs(c-stripe.data[4*i+k])<=2)) samples.push(start+i)
      }
      if (!samples.length) throw Error('截图中缺少端点刻线 '+origin)
      return (samples[0]+samples.at(-1))/2
    })
  }, {png:png.toString('base64'),origins:[start,end].map(v=>Math.round(v*dpr)),perpendicular:Math.round(cross*dpr),rgb})
  const span = last-first
  const projectedPixels = length*reference/50
  assert.ok(Math.abs(width*dpr-projectedPixels)<0.1,'标尺几何长度应等于参照换算值')
  assert.ok(Math.abs(span-Math.round(projectedPixels))<=1, '截图实测两刻线间距 '+span+'，'+reference+' mm 参照下的 50 mm 读数 '+length)
}

async function openRuler(page, phone, expectedLength, trigger=entry, reference=50) {
  await page.locator(trigger).tap()
  await page.locator(ruler).waitFor()
  assert.equal(await page.locator(entry).getAttribute('aria-expanded'), 'true')
  assert.equal(Number(await page.locator(lengthInput).inputValue()), expectedLength, phone.id+' 标尺初始读数')
  await ticks(page,expectedLength,reference)
}

async function dragRange(page, cdp, destination, reference) {
  const range = page.locator('[data-lcd-adjust]')
  const {x,y,width,height} = await range.boundingBox()
  const {min,max,value,thumb} = await range.evaluate(el=>({min:+el.min,max:+el.max,value:el.valueAsNumber,
    thumb:parseFloat(getComputedStyle(el).getPropertyValue('--ruler-thumb-size'))}))
  const travel = width-thumb
  const pos = fraction => ({x:x+thumb/2+travel*fraction,y:y+height/2})
  const start = pos((value-min)/(max-min))
  const end = pos(destination)
  const observed = await range.evaluateHandle(el=>{
    const values=[]
    const controller=new AbortController()
    el.addEventListener('input',()=>values.push(el.valueAsNumber),{signal:controller.signal})
    return {values,controller}
  })
  if (cdp) {
    const touch = (type,p) => cdp.send('Input.dispatchTouchEvent', {
      type,touchPoints:p?[{...p,id:1,radiusX:2,radiusY:2}]:[]
    })
    await touch('touchStart',start)
    for(let i=1;i<=10;i++) await touch('touchMove',{x:start.x+(end.x-start.x)*i/10,y:start.y+(end.y-start.y)*i/10})
    await touch('touchEnd')
  } else {
    // Playwright WebKit supports native taps and mouse drags. Chromium also
    // exercises this exact path with a native moving touch contact.
    await page.mouse.move(start.x,start.y)
    await page.mouse.down()
    await page.mouse.move(end.x,end.y,{steps:6})
    await page.mouse.up()
  }
  const next = Number(await page.locator(lengthInput).inputValue())
  const values=await observed.evaluate(({values,controller})=>{controller.abort();return values})
  await observed.dispose()
  const direction = Math.sign(end.x-start.x)
  assert.ok(new Set(values).size>=3 && values.every((v,i)=>i===0||direction*(v-values[i-1])>=-1),
    '一次手势中滑块需连续单向调节，采样 '+values.join(','))
  assert.ok(Math.abs(next-value)>35, '滑块应实际调整标尺，读数 '+value+' → '+next)
  assert.ok(Math.abs(next-(min+destination*(max-min))) <= 1.5*(max-min)/travel+1,
    '松手后的标尺值应与滑块落点一致，实际 '+next)
  await ticks(page,next,reference)
  return next
}

async function exercise(page, cdp, phone, portrait) {
  const defaultLength = expectedRuler(phone)
  if (portrait) {
    // A long imported or manually entered calibration must still offer two
    // measurable endpoints in one viewport, with the original scale on save.
    await openRuler(page,phone,defaultLength)
    await page.locator(lengthInput).fill('4096')
    await ticks(page,4096,10)
    await dragRange(page,cdp,0.74,10)
    assert.equal(await page.locator('[data-lcd-adjust]').getAttribute('max'),'4096','拖动中保持当前滑块量程')
    await page.locator(lengthInput).fill('4096')
    await page.locator('[data-lcd-save]').tap()
    await checkLcd(page, widthMm*4096/50)
    await page.reload()
    await openRuler(page,phone,4096,entry,10)
    await page.locator('[data-lcd-reset]').tap()
    await checkLcd(page,widthMm*phone.ppi/25.4)
  }
  await settingsOpen(page,true)
  await page.locator(mode).selectOption('4')
  await settingsOpen(page,false)
  await openRuler(page,phone,defaultLength)
  await page.locator('[data-ruler-step="1"]').tap()
  await ticks(page,defaultLength+1)
  await page.locator('[data-ruler-step="-1"]').tap()
  assert.equal(Number(await page.locator(lengthInput).inputValue()),defaultLength)
  await page.locator('[data-lcd-cancel]').tap()
  await page.locator(ruler).waitFor({state:'hidden'})
  assert.equal(await page.locator(mode).inputValue(),'4')
  await checkLcd(page,width*4)

  await openRuler(page,phone,defaultLength)
  if (cdp) {
    await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:1.5})
    await page.waitForFunction(()=>document.querySelector('[data-lcd-save]').disabled &&
      !document.querySelector('[data-calibration-zoom]').hidden)
    await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:1})
    await page.waitForFunction(()=>!document.querySelector('[data-lcd-save]').disabled)
  }
  if (portrait) await dragRange(page,cdp,0.96,25)
  const saved = await dragRange(page,cdp,0.25,50)
  await page.locator('[data-lcd-save]').tap()
  await page.locator(ruler).waitFor({state:'hidden'})
  assert.equal(await page.locator(entry).getAttribute('aria-expanded'),'false')
  assert.equal(await page.locator(mode).inputValue(),'physical')
  await checkLcd(page, widthMm*saved/50)
  await page.reload()
  await page.locator(entry).waitFor()
  await checkLcd(page, widthMm*saved/50)

  await page.setViewportSize(viewport(phone,!portrait))
  await openRuler(page,phone,saved)
  await page.locator('[data-lcd-cancel]').tap()
  await settingsOpen(page,true)
  const model=page.locator('[data-mobile-display]')
  const other=phones.find(item=>item.id!==phone.id)
  await model.selectOption(other.id)
  await openRuler(page,other,expectedRuler(other),'[data-lcd-calibrate]')
  await page.locator('[data-lcd-cancel]').tap()
  await model.selectOption(phone.id)
  await openRuler(page,phone,saved,'[data-lcd-calibrate]')
  await page.locator('[data-lcd-reset]').tap()
  assert.match(await page.locator('[data-lcd-size]').textContent(),/机型估算/)
  await checkLcd(page,widthMm*phone.ppi/25.4)
}

for (const engine of [webkit,chromium]) {
  const browser = await engine.launch({headless:true})
  try {
    for(const phone of phones) for(const portrait of (phone===phones[0]?[false,true]:[true])) {
      const context = await browser.newContext({...devices['iPhone 15 Plus'], screen:{width:phone.width,height:phone.height},
        viewport:viewport(phone,portrait),locale:'zh-CN',reducedMotion:'reduce'})
      try {
        const page = await context.newPage()
        await useChineseUi(page)

        page.setDefaultTimeout(5000)
        const cdp = engine===chromium ? await context.newCDPSession(page) : null
        await page.goto(address.href)
        await page.locator(entry).waitFor()
        assert.equal(await page.locator('[data-mobile-display]').inputValue(),phone.id)
        await exercise(page,cdp,phone,portrait)
        console.log('PASS',engine.name(),phone.id,portrait?'竖持':'横持单列','· 实物标尺刻线截图、连续调节、按机型保存与恢复')
      } finally {await context.close()}
    }
  } finally {await browser.close()}
}
