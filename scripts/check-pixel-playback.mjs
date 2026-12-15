// module.pixel. All test data stays in a disposable browser context.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {localUrl} from './dev-port.mjs'
import {useInitializedDevice} from './initialized-device.mjs'
const browser=await chromium.launch({headless:true})
try{
  const page=await browser.newPage({viewport:{width:1100,height:1000},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(5000)
  await useInitializedDevice(page)
  await page.goto(localUrl('/#device'))
  const root=page.locator('#device-host [data-testid=device]')
  const lcd=root.locator('[data-touch=zoom]'), launcher=root.locator('[data-pixel-studio]')
  const modal=page.locator('dialog.pixel-studio')
  const file=modal.locator('[data-px-file]'),tabs=modal.locator('.px-groups button')
  const save=modal.locator('[data-px-save]')
  const sheet=()=>lcd.locator('[data-action-row="0"]').click()
  const pixel=()=>root.locator('[data-module-key=pixel]').click()
  const counts=async n=>page.waitForFunction(n=>document.querySelector('.pixel-studio output')?.textContent===n+' / 12',n)
  const fixture=async(size,colour)=>({
    name:'sample-'+size+'.png',mimeType:'image/png',
    buffer:Buffer.from(await page.evaluate(([n,c])=>{
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=n
      const ctx=canvas.getContext('2d')
      ctx.fillStyle=c;ctx.fillRect(0,0,n,n)
      return canvas.toDataURL().split(',')[1]
    },[size,colour]),'base64')
  })
  const frames=await Promise.all([16,32,64,128].map(size=>fixture(size,'#13cf8f')))
  await pixel()
  const deliver=(channel,detail)=>root.evaluate((host,[topic,data])=>{
    host.dispatchEvent(new CustomEvent('bartoo:pixel-'+topic,{detail:data}))
  },[channel,detail])
  const png=f=>'data:image/png;base64,'+f.buffer.toString('base64')
  const upload={size:16,name:'Test',frames:[png(frames[0]),png(await fixture(16,'navy'))],delays:[400,400]}
  await deliver('recommendations',[upload])
  await lcd.locator('[data-pixel-source=community][data-pixel-frame="1"]').waitFor()
  await deliver('recommendations',[{...upload,size:64}])
  assert.equal(await lcd.locator('[data-pixel-source=community]').getAttribute('data-pixel-size'),'16')
  await lcd.click()
  const initial=await lcd.boundingBox()
  for(const icon of ['heart','musicBars','custom1','custom2','custom3','heart']){
    await lcd.locator('[data-sheet-key="'+icon+'"]').waitFor()
    assert.deepEqual(await lcd.boundingBox(),initial)
    assert.equal(await lcd.locator('[data-sheet-key]').count(),3)
    if(icon.startsWith('custom'))assert.equal(await lcd.locator('[data-pixel-empty]').count(),1)
    await sheet()
  }
  await deliver('spectrum',Array(16).fill(0))
  const bands=lcd.locator('[data-pixel-source=eq]')
  await page.waitForTimeout(220)
  const quiet=await bands.innerHTML()
  await deliver('spectrum',Array(16).fill(1))
  await page.waitForTimeout(220)
  assert.notEqual(await bands.innerHTML(),quiet)
  await deliver('spectrum',null)
  await sheet()
  await launcher.click()
  await file.setInputFiles(await fixture(48,'red'))
  await modal.locator('.px-error').waitFor()
  await counts(0)
  await file.setInputFiles([...frames,...frames,...frames,frames[0]])
  await modal.locator('.px-error').waitFor()
  await counts(0)
  await file.setInputFiles([...frames,...frames,...frames])
  await counts(12)
  assert.equal(await modal.locator('[data-px-add]').count(),0)
  for(const group of [1,2]){
    await tabs.nth(group).click()
    await counts(0)
    await file.setInputFiles(frames.slice(0,group))
    await counts(group)
  }
  await save.click()
  await modal.waitFor({state:'hidden'})
  await lcd.locator('[data-pixel-source=custom]').waitFor()
  await lcd.press('Escape')
  await page.waitForFunction(()=>{
    const c=document.querySelector('#device-host [data-touch=zoom] canvas')
    return c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data.slice(0,3).join(',')==='19,207,143'
  })
  for(const n of [32,64,128]){
    await lcd.press('ArrowUp')
    await lcd.locator('[data-pixel-size="'+n+'"]').waitFor()
  }
  await page.reload()
  await launcher.click()
  for(const [i,n] of [12,1,2].entries()){
    await tabs.nth(i).click()
    await counts(n)
  }
  await modal.locator('.px-grid button').first().click()
  await counts(1)
  await page.keyboard.press('Escape')
  await launcher.click()
  await tabs.nth(2).click()
  await counts(2)
  await page.keyboard.press('Escape')
  assert.deepEqual(errors,[])
  console.log('PASS · Five categories, stable screen, four sizes, limits, independent lists, cancel and reload')
}finally{await browser.close()}
