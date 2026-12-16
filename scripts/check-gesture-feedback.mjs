import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { localUrl } from './dev-port.mjs'
import { useInitializedDevice } from './initialized-device.mjs'

async function check(browser, mobile, reducedMotion) {
  const page=await browser.newPage({
    viewport:mobile?{width:390,height:844}:{width:1440,height:1000},
    hasTouch:true, isMobile:mobile, deviceScaleFactor:mobile?3:1, reducedMotion
  })
  page.setDefaultTimeout(5000)
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  await useInitializedDevice(page)
  await page.goto(localUrl(mobile?'/mobile/?auto=1':'/#device'))
  const device=page.locator((mobile?'#mobile-device':'#device-host')+' [data-testid=device]')
  const lcd=device.locator('[data-touch=zoom]')
  const cd=await page.context().newCDPSession(page)
  const state=async (name)=>assert.equal(await device.getAttribute('data-page'),name)
  const shown=async selector=>assert.equal(await lcd.locator(selector).count(),1,selector)
  const hint=async name=>assert.equal(await device.locator('[data-gesture='+name+']:visible').count(),1,name)
  const send=(type,point)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:point?[point]:[]})
  async function stroke(points,axis,cancel=false,hold=0,heldCheck) {
    await lcd.scrollIntoViewIfNeeded()
    const coords=await lcd.evaluate((node,points)=>{
      const matrix=node.querySelector('svg').getScreenCTM()
      return points.map(([u,v])=>{
        const {x,y}=new DOMPoint(u,v).matrixTransform(matrix)
        if(!node.contains(document.elementFromPoint(x,y)))throw Error('LCD obscured')
        return {x,y,id:1}
      })
    },points)
    for(const [i,point] of coords.entries())await send(i?'touchMove':'touchStart',point)
    if(axis)assert.equal(await device.locator('[data-gesture][data-active]').getAttribute('data-gesture'),axis)
    if(hold)await page.waitForTimeout(hold)
    if(heldCheck)await heldCheck()
    await send(cancel?'touchCancel':'touchEnd')
    assert.equal(await device.locator('[data-gesture][data-active]').count(),0)
  }
  const tap=(x,y)=>stroke([[x,y]])
  const up=()=>stroke([[80,105],[80,64],[80,22]],'vertical')
  const down=()=>stroke([[80,22],[80,64],[80,105]],'vertical')
  const back=()=>stroke([[23,69],[80,69],[137,69]],'back')
  const next=()=>stroke([[137,69],[80,69],[23,69]],'horizontal')
  await lcd.waitFor()
  await hint('horizontal')
  await next()
  await state('photo')
  await hint('hold')
  await tap(80,68)
  await state('photoMenu')
  await hint('back')
  await stroke([[23,26],[80,30],[130,30]],'back',true)
  await state('photoMenu')
  await tap(23,26)
  await state('browseAlbums')
  await up()
  await shown('[data-carousel-dots="2/2"]')
  await down()
  await shown('[data-carousel-dots="1/2"]')
  await tap(45,50)
  await state('photoGrid')
  await tap(29,42)
  await state('photoView')
  const position=()=>lcd.locator('[data-photo-position]').getAttribute('data-photo-position')
  const first=await position()
  await up()
  assert.notEqual(await position(),first)
  await down()
  assert.equal(await position(),first)
  for(const dest of ['photoGrid','browseAlbums','photoMenu','photo']){
    await back()
    await state(dest)
  }
  await next()
  await tap(80,68)
  await state('pixelMenu')
  await tap(118,26)
  await state('pixelBorder')
  await up()
  await shown('[data-carousel-dots="2/2"]')
  await down()
  await shown('[data-carousel-dots="1/2"]')
  await back()
  await back()
  await state('pixel')
  await next()
  await next()
  await state('settings')
  await hint('tap')
  assert.equal(await device.locator('[data-gesture=vertical]:visible').count(),0)
  await stroke([[80,64]],'tap',true)
  await state('settings')
  await tap(80,64)
  await state('language')
  await back()
  await state('settings')

  await device.locator(mobile?'[data-knob=light]':'.bt-dial-line [data-act=lightPress]').tap()
  await state('lightMenu')
  await tap(98,89)
  await hint('horizontal')
  await hint('tap')
  const art=lcd.locator('[data-deck-page=dynamic][data-page-x="80"] [data-menu-art=effect]')
  await art.waitFor()
  const mode=async n=>assert.equal(await device.getAttribute('data-light-mode'),String(n))
  await mode(0)
  await stroke([[80,58]],'tap',true)
  await mode(0)
  await tap(80,58)
  await mode(1)
  // A single pair of frames can coincide during either half of the breath.
  const frames=new Set([await art.innerHTML()])
  for(let i=0;i<5;i++){
    await page.waitForTimeout(160)
    frames.add(await art.innerHTML())
  }
  assert.equal(frames.size===1,reducedMotion==='reduce')
  await tap(80,58)
  await mode(1)
  await shown('[data-deck-position="4/4"]')
  assert.equal(await art.getAttribute('data-art-index'),'0')
  // A long touch lights only the selected arrow. Reduced motion keeps its
  // normal Y coordinate. Neither the action nor a second page starts on down.
  const checkHeld=async()=>{
    await mode(1)
    const pressedY=reducedMotion==='reduce'?64:65
    await shown('[data-deck-key=next][data-key-pressed="1"][transform="translate(145 '+pressedY+')"]')
    assert.ok(await lcd.locator('[data-deck-key=next] path[fill="#fffaf3"]').count())
    await shown('[data-deck-key=prev][transform="translate(15 64)"]')
    await shown('[data-key-pressed="1"]')
    assert.equal(await lcd.locator('[data-touch-wash]').count(),0)
  }
  await stroke([[145,64]],'tap',true,720,checkHeld)
  await lcd.locator('[data-key-pressed="1"]').waitFor({state:'detached'})
  await shown('[data-deck-key=next][transform="translate(145 64)"]')
  await art.waitFor()
  await mode(1)
  await stroke([[145,64]],'tap',false,720,checkHeld)
  assert.equal(await device.getAttribute('data-knob-target'),'dynamic')
  await mode(2)
  assert.equal(await art.getAttribute('data-art-index'),'1')
  await stroke([[15,64],[80,64],[145,64]],'horizontal',false,0,async()=>{
    assert.equal(await lcd.locator('[data-key-pressed="1"]').count(),0,'A swipe releases the side key')
  })
  await mode(1)
  assert.equal(await art.getAttribute('data-art-index'),'0')
  await tap(62,89)
  assert.equal(await device.getAttribute('data-knob-target'),'strip')
  await mode(1)
  await lcd.press('Escape')
  await state('settings')
  await next()
  await next()
  await state('photo')
  await stroke([[79,65]],null,false,720)
  await state('albums')
  assert.deepEqual(errors,[])
  await page.close()
  console.log('PASS',mobile?'mobile':'desktop',reducedMotion,'· navigation, paging, back, cancel, active preview')
}
// nav.touch / nav.quick. At this card width the photo hints use two lines
// while the open sheet needs one. Neither the display nor its tray may move.
async function checkStationaryPreview(browser) {
  const page=await browser.newPage({viewport:{width:890,height:1100}})
  try {
    await useInitializedDevice(page)
    await page.clock.setFixedTime(new Date(2026,11,15,14,27,11))
    await page.goto(localUrl('/#device'))
    const device=page.locator('#device-host [data-testid=device]')
    const lcd=device.locator('[data-touch=zoom]')
    const photo=device.locator('[data-module-key=photo]')
    await device.locator('[data-lcd-mode]').selectOption('1')
    await page.evaluate(()=>document.fonts.ready)
    const layout=()=>device.evaluate(root=>['.bt-touch-lab','[data-touch=zoom]','.bt-card:first-child'].map(sel=>{
      const {x,y,width,height}=root.querySelector(sel).getBoundingClientRect()
      return [x,y,width,height]
    }))
    const press=async (button,face=button)=>{
      const box=await button.boundingBox()
      const before=await face.boundingBox()
      await page.mouse.move(box.x+box.width/2,box.y+box.height/2)
      await page.mouse.down()
      await page.waitForTimeout(140)
      assert.deepEqual(await face.boundingBox(),before,'pressed control stays at rest')
      await page.mouse.up()
    }
    const initial=await layout()
    // module.clock: compare the actual 1× LCD below the date, including the
    // first row of lamps where an oversized strip would clip the digits.
    const canvas=lcd.locator('canvas')
    const timePixels=()=>canvas.evaluate(c=>{
      const copy=document.createElement('canvas')
      copy.width=160
      copy.height=68
      copy.getContext('2d').drawImage(c,0,44,160,68,0,0,160,68)
      return copy.toDataURL()
    })
    await page.waitForFunction(()=>document.querySelector('#device-host [data-touch=zoom] canvas')
      .getContext('2d').getImageData(0,44,160,47).data.some((v,i)=>i%4===0 && v>200))
    const time=await timePixels()
    for (const next of ['clockMenu','clock']) {
      await lcd.click({position:{x:80,y:84}})
      assert.equal(await device.getAttribute('data-page'),next)
      await page.waitForTimeout(250)
      assert.ok(await timePixels()===time,next+' keeps digits and ticks pixel-identical')
      assert.deepEqual(await layout(),initial,next)
    }
    await press(photo)
    assert.deepEqual(await layout(),initial,'switch to photos')
    const hints=device.locator('[data-touch-hint]')
    const twoLines=await hints.boundingBox()
    for (const next of ['photoMenu','photo']) {
      await lcd.click({position:{x:80,y:84}})
      assert.equal(await device.getAttribute('data-page'),next)
      if(next==='photoMenu')assert.ok((await hints.boundingBox()).height<twoLines.height)
      assert.deepEqual(await layout(),initial,next)
      await page.waitForTimeout(250)
      assert.deepEqual(await layout(),initial,next+' settled')
    }
    const dial=device.locator('[data-console-knob=light]')
    await press(dial,dial.locator('.bt-cap'))
    assert.deepEqual(await layout(),initial,'LIGHT press')
    console.log('PASS desktop · fixed LCD, tray, module button and knob during presses and hint reflow')
  }finally{await page.close()}
}

const browser=await chromium.launch({headless:true})
try {
  await checkStationaryPreview(browser)
  for(const motion of ['no-preference','reduce'])await Promise.all([false,true].map(mobile=>check(browser,mobile,motion)))
} finally { await browser.close() }
