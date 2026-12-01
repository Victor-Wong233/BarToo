import { useChineseUi } from './initialized-device.mjs'
import { localUrl } from './dev-port.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const base = new URL(process.argv[2] || localUrl('/'))
assert(['127.0.0.1','localhost','[::1]'].includes(base.hostname), '请使用本地工作台网址')
let browser
try { browser = await chromium.launch({headless:true}) }
catch { browser = await chromium.launch({headless:true,channel:'chrome'}) }
try {
  const context = await browser.newContext({viewport:{width:980,height:850},permissions:['clipboard-read','clipboard-write']})
  const page = await context.newPage()
  await useChineseUi(page)

  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const go = hash => page.goto(new URL('#' + hash,base).href)
  const wf = page.locator('#wireframe-panel')
  const host = wf.locator('[data-testid=device]')
  const screen = host.locator('[data-testid=device-screen]')
  const waitPage = name => wf.locator('[data-wf-page="' + name + '"]').waitFor()
  const start = async value => {await wf.locator('[data-wf-start]').selectOption(value);await wf.locator('[data-wf-go]').click()}

  await go('wireframe')
  await waitPage('setupLanguage')
  const shortcutHelp = wf.locator('#wf-start-help')
  assert.match(await shortcutHelp.innerText(), /English.*仅影响草图/)
  assert.equal(await shortcutHelp.isVisible(), true)
  assert.match(await host.locator('.bt-module-notice').innerText(),/首次开机.*点选语言/)
  assert.equal(await host.locator('[data-module-key]:visible').count(),0)
  assert.equal(await page.locator('#device-host [data-scenario] option[value="first-boot"]').count(),0,'日常场景选择保留正式设备的首启档案')
  const mainAtStart = await page.evaluate(()=>localStorage.getItem('bartoo.device.profile.v1'))
  await wf.locator('[data-wf-mark]').click()
  await wf.locator('[data-wf-region-select]').selectOption('row-0')
  assert.equal(await host.getAttribute('data-setup-complete'),'false')
  assert.ok(await host.isHidden(), '标注时设备无法操作')
  await wf.locator('[data-wf-text]').fill('确认首次开机的英文行和触区。')
  await wf.locator('[data-wf-region-select]').selectOption('row-1')
  assert.equal(await wf.locator('[data-wf-region-select]').inputValue(),'row-0', '有文字的意见不会悄悄改挂')
  await wf.locator('[data-wf-save]').click()
  const note = wf.locator('[data-wf-note]').first()
  await note.locator('[data-wf-copy-note]').click()
  const clip = await page.evaluate(()=>navigator.clipboard.readText())
  assert.match(clip,/nav\.onboarding/)
  assert.match(clip,/row-0/)
  assert.match(clip,/导图路径/)
  assert.match(await note.getByRole('link',{name:'查看导图'}).getAttribute('href'),/^#map\/nav\.onboarding\/.+/)
  assert.equal(await note.getByRole('link',{name:'查看验收'}).getAttribute('href'),'#checks/nav.onboarding')
  await note.getByRole('button',{name:'修改意见'}).click()
  await note.getByRole('textbox',{name:'修改已存意见'}).fill('复核首次开机英文行的文字边距。')
  await note.getByRole('button',{name:'保存修改'}).click()
  await note.getByRole('button',{name:'带入修改讨论'}).click()
  assert.match(await page.locator('#change-input').inputValue(),/nav\.onboarding/)

  await screen.locator('[data-action-row="0"]').click()
  await waitPage('clock')
  assert.equal(await shortcutHelp.isHidden(), true)
  assert.equal(await host.locator('.bt-module-notice').isHidden(),true)
  assert.equal(await host.locator('[data-module-key]:visible:enabled').count(),5)
  await start('page/photo')
  await host.locator('[data-gesture=tap]').click()
  await waitPage('photoMenu')
  await page.reload()
  await waitPage('photoMenu')
  assert.match(await note.innerText(),/文字边距/)
  await wf.locator('.wf-reference summary').click()
  assert.match(await wf.locator('.wf-reference').innerText(),/两列选项 · 当前/)
  await host.locator('[data-region]').selectOption('basic')
  await page.reload()
  await waitPage('photoMenu')
  assert.equal(await host.getAttribute('data-region'),'basic')
  if (!await wf.locator('.wf-reference[open]').count()) await wf.locator('.wf-reference summary').click()
  const originalLocale=await host.getAttribute('data-locale')
  for (const [template,pageName] of [['fullscreen','clock'],['list','faces'],['grid','photoMenu'],['feedback','clock']]) {
    await wf.locator('[data-wf-template-try="'+template+'"]').click()
    await waitPage(pageName)
    assert.equal(await wf.locator('[data-wf-template="'+template+'"]').getAttribute('data-wf-current'),'true')
    assert.equal(await host.getAttribute('data-region'),'basic')
    assert.equal(await host.getAttribute('data-locale'),originalLocale)
    if(template==='feedback') assert.equal(await screen.locator('[data-feedback-kind=volume]').count(),1)
  }
  await start('scene/night')
  assert.equal(await host.getAttribute('data-screen-off'),'true')
  await wf.locator('[data-wf-restart]').click()
  await waitPage('setupLanguage')
  assert.equal(await page.evaluate(()=>localStorage.getItem('bartoo.device.profile.v1')),mainAtStart)

  await wf.locator('[data-wf-mark]').click()
  await wf.locator('[data-wf-text]').fill('保留未保存输入')
  await page.reload()
  await wf.getByRole('button',{name:'保存这条意见'}).click()
  assert.equal(await wf.locator('[data-wf-note]').count(),2)
  await wf.locator('[data-wf-mark]').click()
  await page.setViewportSize({width:390,height:844})
  assert.ok(await wf.locator('[data-wf-surface]').isVisible())
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  await wf.locator('[data-wf-try]').click()

  // Change only this isolated browser's scratch data while the workbench is unmounted.
  for (const problem of ['unknown-page','index','version']) {
    await start('page/photo')
    await go('checks')
    await wf.waitFor({state:'hidden'})
    await page.evaluate(problem=>{
      const key='bartoo.wireframe.v1.progress'
      const saved=JSON.parse(localStorage.getItem(key))
      if(problem==='unknown-page') saved.state.stack=[{page:'unregistered',cursor:0}]
      else if(problem==='index') saved.state.album=999
      else saved.version='old'
      localStorage.setItem(key,JSON.stringify(saved))
    },problem)
    await go('wireframe')
    await waitPage('clock')
    assert.equal(await wf.locator('[data-wf-note]').count(),2)
  }
  await go('wireframe/photo')
  await waitPage('photo')
  await host.locator('[data-gesture=tap]').click()
  await waitPage('photoMenu')
  await page.reload()
  await waitPage('photoMenu')
  await go('device')
  const main = page.locator('#device-host .bt-device')
  const mainScreen = main.locator('[data-testid=device-screen]')
  await mainScreen.locator('[data-action-row="1"]').click()
  await main.locator('[data-gesture=tap]').click()
  await mainScreen.locator('[data-action-row="1"]').click()
  assert.equal(await main.getAttribute('data-locale'), 'zh-Hans')
  assert.equal(await main.getAttribute('data-face-id'), 'stacked')
  const formalProfile = await page.evaluate(()=>localStorage.getItem('bartoo.device.profile.v1'))
  // Pin the reviewed transitions even when the current project version advances.
  let fixtureVersion='0.3.2'
  await page.route('**/spec/features.json',async route=>{
    const response=await route.fetch()
    const spec=await response.json()
    await route.fulfill({json:{...spec,version:fixtureVersion}})
  })
  await go('checks')
  await page.reload()
  await go('wireframe')
  await wf.locator('[data-wf-restart]').click()
  await screen.locator('[data-action-row="1"]').click()
  await host.locator('[data-gesture=tap]').click()
  await screen.locator('[data-action-row="1"]').click()
  await start('page/photo')
  await host.locator('[data-region]').selectOption('basic')
  await host.locator('[data-gesture=tap]').click()
  await screen.locator('[data-action-row="0"]').click()
  await waitPage('browseAlbums')
  const progressKey='bartoo.wireframe.v1.progress'
  const readProgress=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),progressKey)
  const previousProgress=await readProgress()
  assert.equal(previousProgress.version,'0.3.2')
  fixtureVersion='0.3.3'
  await go('checks')
  await page.reload()
  await go('wireframe')
  await waitPage('browseAlbums')
  const restored=await readProgress()
  assert.equal(restored.version,'0.3.3')
  assert.deepEqual(restored.state.stack,previousProgress.state.stack)
  assert.equal(restored.state.locale,previousProgress.state.locale)
  assert.equal(restored.state.region,'basic')
  assert.equal(restored.state.faceId,'stacked')
  await go('checks')
  await wf.waitFor({state:'hidden'})
  await page.evaluate(({key,old})=>{
    old.state.album=999
    localStorage.setItem(key,JSON.stringify(old))
  },{key:progressKey,old:previousProgress})
  await go('wireframe')
  await waitPage('clock')
  async function restoreFixture(fixture) {
    await go('checks')
    await wf.waitFor({state:'hidden'})
    await page.evaluate(({key,fixture})=>localStorage.setItem(key,JSON.stringify(fixture)),{key:progressKey,fixture})
    await page.reload()
    await go('wireframe')
  }
  fixtureVersion='0.3.4'
  await restoreFixture(previousProgress)
  await waitPage('browseAlbums')
  const resumed = await readProgress()
  assert.equal(resumed.version,'0.3.4')
  assert.deepEqual(resumed.state.stack,previousProgress.state.stack)
  assert.equal(resumed.state.locale,'zh-Hans')
  assert.equal(resumed.state.faceId,'stacked')
  for (const [module,pageName,oldCursor,newCursor] of [['settings','sound',3,2],['photo','quick',2,1],['clock','quick',1,0]]) {
    const fixture={version:'0.3.3',state:{...restored.state,module,stack:[{page:pageName,cursor:oldCursor}]}}
    await restoreFixture(fixture)
    await waitPage(pageName)
    assert.equal(await host.getAttribute('data-cursor'),String(newCursor))
    assert.equal(await host.getAttribute('data-region'),'basic')
    assert.deepEqual((await readProgress()).state.stack,[{page:pageName,cursor:newCursor}])
  }
  await restoreFixture({version:'0.3.3',state:{...restored.state,module:'settings',stack:[{page:'sound',cursor:4}]}})
  await waitPage('clock')
  fixtureVersion='0.3.5'
  await restoreFixture(resumed)
  await waitPage('browseAlbums')
  assert.equal((await readProgress()).version,'0.3.5')
  const previousMobileRevision = await readProgress()
  fixtureVersion='0.3.6'
  await restoreFixture(previousMobileRevision)
  await waitPage('browseAlbums')
  assert.equal((await readProgress()).version,'0.3.6')
  fixtureVersion='0.3.7'
  await restoreFixture(previousMobileRevision)
  await waitPage('browseAlbums')
  assert.equal((await readProgress()).version,'0.3.7')
  fixtureVersion='0.3.8'
  await restoreFixture(previousMobileRevision)
  await waitPage('browseAlbums')
  assert.equal((await readProgress()).version,'0.3.8')
  fixtureVersion='0.3.9'
  await restoreFixture(previousMobileRevision)
  await waitPage('browseAlbums')
  assert.equal((await readProgress()).version,'0.3.9')
  fixtureVersion='0.3.10'
  await restoreFixture(previousMobileRevision)
  await waitPage('browseAlbums')
  assert.equal((await readProgress()).version,'0.3.10')
  fixtureVersion='0.3.11'
  await restoreFixture(previousMobileRevision)
  await waitPage('browseAlbums')
  assert.equal((await readProgress()).version,'0.3.11')
  fixtureVersion='0.3.12'
  await restoreFixture(resumed)
  await waitPage('clock')
  await go('device')
  assert.equal(await main.getAttribute('data-locale'),'zh-Hans')
  assert.equal(await main.getAttribute('data-face-id'),'stacked')
  assert.equal(await page.evaluate(()=>localStorage.getItem('bartoo.device.profile.v1')),formalProfile)
  assert.deepEqual(errors,[])
  console.log('PASS · 独立首启、走查起点提示、页面与场景、窄屏、标注与草稿、0.3.2/3/4 进度恢复、已删除菜单行迁移、无效与未知版本回退、正式语言与表盘隔离。')
} finally {await browser.close()}
