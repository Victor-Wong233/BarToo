import assert from 'node:assert/strict'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, devices, webkit } from 'playwright'
import { shellMessages } from '../src/shell-words.js'
import { projectSpec } from '../src/developer-i18n.js'

const root = fileURLToPath(new URL('../', import.meta.url))
const dist = join(root,'dist')
const spec = JSON.parse(await readFile(join(dist,'spec/features.json'),'utf8'))
const expected = spec.behavior.locales
assert.deepEqual(Object.keys(shellMessages), expected.map(item => item.id))
const keys = Object.keys(shellMessages.en).sort()
const placeholders = value => [...value.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort()
for (const [id, catalog] of Object.entries(shellMessages)) {
  assert.deepEqual(Object.keys(catalog).sort(), keys, id + ' message coverage')
  for (const key of keys) {
    assert(catalog[key]?.trim(), id + '.' + key)
    assert.deepEqual(placeholders(catalog[key]), placeholders(shellMessages.en[key]), id + '.' + key)
  }
}
const english = projectSpec(spec,'en')
assert(!JSON.stringify(english).includes('[Translation needs review]'), 'Developer translation needs review')
const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.md':'text/plain; charset=utf-8'}
const prefix = '/studio/'
const server = createServer(async (req, res) => {
  const url = new URL(req.url,'http://localhost')
  if (!url.pathname.startsWith(prefix)) return res.writeHead(404).end()
  const suffix = decodeURIComponent(url.pathname.slice(prefix.length)) + (url.pathname.endsWith('/') ? 'index.html' : '')
  const file = resolve(dist, suffix)
  if (!file.startsWith(dist + sep)) return res.writeHead(404).end()
  try {
    const bytes = await readFile(file)
    res.writeHead(200, {'Content-Type':types[extname(file)] || 'application/octet-stream'}).end(bytes)
  } catch { res.writeHead(404).end() }
})
await new Promise(ok => server.listen(0,'127.0.0.1',ok))
const base = 'http://127.0.0.1:' + server.address().port + prefix
const out = process.env.BARTOO_EVIDENCE_DIR
if (out) await mkdir(out,{recursive:true})
const report = {desktop:[], mobile:[], developerTools:[], errors:[]}
function monitor(page) {
  page.on('pageerror',error => report.errors.push(error.message))
  page.on('response',response => {
    if (response.status() >= 400) report.errors.push(response.status() + ' ' + new URL(response.url()).pathname)
  })
}
async function languageSelector(page) {
  const select = page.locator('select[data-ui-language]').first()
  await select.locator('option').nth(expected.length - 1).waitFor({state:'attached'})
  const details = select.locator('xpath=ancestor::details[1]')
  if (await details.count() && !await details.evaluate(el=>el.open)) await details.locator('summary').click()
  assert.deepEqual(await select.locator('option').evaluateAll(options=>options.map(o=>({id:o.value,label:o.label}))),expected)
  return select
}
async function localeMatrix(page, target) {
  await page.goto(base + (target === 'mobile' ? 'mobile/?auto=1' : ''))
  const host = page.locator('[data-testid=device]').first()
  await host.waitFor()
  const select = await languageSelector(page)
  assert.equal(await select.inputValue(),'en')
  assert.equal(await host.getAttribute('data-locale'),'en')
  assert.equal(await host.getAttribute('data-setup-complete'),'false')
  for (const {id} of expected) {
    const selector = await languageSelector(page)
    await selector.selectOption(id)
    await page.waitForFunction(id => document.documentElement.lang === id,id)
    assert.equal(await host.getAttribute('data-locale'),'en',target + ' independent LCD')
    const label = await host.getAttribute('aria-label')
    assert.equal(label,shellMessages[id][target === 'mobile' ? 'mobile' : 'studio'],target + '/' + id)
    const copy = shellMessages[id]
    assert.equal(await host.locator('[data-ui=dialHint]').textContent(),copy.dialHint,target + '/' + id + ' dial help')
    assert.equal(await host.locator('[data-knob=light]').getAttribute('aria-label'),'LIGHT · ' + copy.lampToggle,target + '/' + id + ' LIGHT')
    assert.equal(await host.locator('[data-ui=sourceToggle]').textContent(),copy.sourceToggle,target + '/' + id + ' SRC')
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2),true,target + '/' + id + ' horizontal overflow')
    report[target].push(id)
  }
  await page.reload()
  assert.equal(await (await languageSelector(page)).inputValue(),'pl')
  await (await languageSelector(page)).selectOption('en')
  const touch = host.locator('[data-touch=zoom]')
  await touch.locator('[data-action-row="1"]').click()
  await page.waitForFunction(()=>document.querySelector('[data-testid=device]')?.dataset.locale==='zh-Hans')
  await touch.locator('[data-app-skip]').click() // 1.5: skip the app page
  assert.equal(await select.inputValue(),'en')
  if (target === 'desktop') {
    const profile = host.locator('[data-region]')
    assert.equal(await profile.inputValue(),'lyrics-enabled')
    assert.equal(await host.locator('[data-module-key]').count(),5)
    await profile.selectOption('basic')
    assert.equal(await host.locator('[data-module-key]').count(),4)
    assert.equal(await host.locator('[data-module-key=lyrics]').count(),0)
    await profile.selectOption('lyrics-enabled')
  }
}
let desktop, mobile
try {
  desktop = await chromium.launch()
  const page = await desktop.newPage({viewport:{width:1280,height:980}, timezoneId:'UTC'})
  page.setDefaultTimeout(7000); monitor(page)
  await localeMatrix(page,'desktop')
  const device = page.locator('#device-host [data-testid=device]')
  const panel = device.locator('.bt-chassis')
  for (const width of [390, 970, 1440]) {
    await page.setViewportSize({width,height:980})
    const geometry = await panel.evaluate(el => {
      const normalize = selector => {
        const r = el.querySelector(selector).getBoundingClientRect(), b = el.getBoundingClientRect()
        return [r.left-b.left, r.top-b.top, r.width, r.height].map(value=>value * 840 / b.width)
      }
      return {
        grille:normalize('[data-part=grille]'),
        screen:normalize('[data-touch=mini]'),
        source:normalize('.bt-keys [data-act=source]'),
        ratio:el.clientWidth/el.getBoundingClientRect().height
      }
    })
    assert(Math.abs(geometry.ratio - 840/117) < .03, 'Front panel aspect ratio')
    assert(geometry.grille[2] > 653 && geometry.grille[2] < 658, 'Grille proportion')
    for (const [i,value] of [682,13,76,60.8].entries()) assert(Math.abs(geometry.screen[i]-value) < .3,'LCD alignment')
    assert(Math.abs(geometry.source[2]-geometry.source[3]) < .5,'Round source key')
  }
  await page.setViewportSize({width:1280,height:980})
  const artwork = panel.locator('.bt-panel-art > svg')
  assert.equal(await artwork.locator('[data-part=nameplate] text').count(),0)
  // On USB a VOL press mutes. The control menus show the current item first.
  await panel.locator('[data-knob=volume]').click()
  assert.equal(await device.getAttribute('data-muted'),'true')
  await panel.locator('[data-knob=volume]').click()
  assert.equal(await device.getAttribute('data-muted'),'false')
  await panel.locator('[data-knob=volume]').hover()
  await page.mouse.wheel(0,-90)
  const lamp = panel.locator('[data-knob=light]')
  for (const target of ['strip','screen','static','dynamic','strip']) {
    await lamp.click()
    assert.equal(await device.getAttribute('data-page'),'lightMenu')
    assert.equal(await device.getAttribute('data-knob-target'),target)
  }
  for (const preset of ['0','1']) {
    await panel.locator('[data-act=eq]').click()
    assert.equal(await device.getAttribute('data-page'),'eqMenu')
    assert.equal(await device.getAttribute('data-preset'),preset)
  }
  for (const source of ['USB','BT','USB']) {
    await panel.locator('[data-act=source]').click()
    assert.equal(await device.getAttribute('data-page'),'sourceMenu')
    assert.equal(await device.getAttribute('data-source'),source)
  }
  await device.locator('[data-touch=zoom] [data-control-deck]').waitFor({state:'detached',timeout:4500})
  assert.equal(await device.getAttribute('data-page'),'clock')
  if (out) {
    await panel.screenshot({path:join(out,'front-panel.png')})
    await page.evaluate(()=>scrollTo(0,0))
  }
  if (out) await page.screenshot({path:join(out,'desktop.png')})
  for (const [locale, lang] of [['en','en'],['zh-Hans','zh-Hans'],['de','en']]) {
    await page.goto(base)
    await (await languageSelector(page)).selectOption(locale)
    for (const route of ['#map/control.volume','#wireframe','#checks','specs/']) {
      await page.goto(base + route)
      const text = route.startsWith('#') ? page.locator('#' + route.slice(1).split('/')[0] + '-panel') : page.locator('main')
      await text.first().waitFor()
      const content = (await text.first().innerText()).trim()
      assert(content.length > 8, route + ' developer view missing')
      if (route.startsWith('#map')) {
        const title = (lang === 'en' ? english : spec).groups.flatMap(g=>g.features).find(f=>f.id==='control.volume').title
        assert(content.includes(title), lang + ' map feature content')
      }
      report.developerTools.push([locale,route])
    }
  }
  await page.goto(base + 'reference/')
  await page.locator('#drawer-toggle').click()
  for (const img of await page.locator('figure img').all()) assert.equal(await img.evaluate(async el=>{await el.decode();return el.naturalWidth}),1000)
  mobile = await webkit.launch()
  const phone = await mobile.newPage({...devices['iPhone 15 Plus'],viewport:{width:430,height:842},screen:{width:430,height:932},timezoneId:'UTC'})
  phone.setDefaultTimeout(7000); monitor(phone)
  await localeMatrix(phone,'mobile')
  assert.equal(await phone.locator('html').getAttribute('data-mobile-ui-font'),'system')
  assert.equal(await phone.locator('[data-lcd-mode]').inputValue(),'physical')
  const settings = phone.locator('[data-mobile-settings]')
  if(await settings.evaluate(el=>el.open))await settings.locator('summary').click()
  await phone.evaluate(()=>scrollTo(0,0))
  if(out) await phone.screenshot({path:join(out,'mobile-portrait.png'),scale:'css'})
  assert.deepEqual(report.errors,[])
  if(out) await writeFile(join(out,'locale-check.json'),JSON.stringify(report,null,2)+'\n')
  console.log('PASS · ' + report.desktop.length + ' desktop locales, ' + report.mobile.length + ' mobile locales and ' + report.developerTools.length + ' developer routes')
} finally {
  await Promise.all([desktop?.close(),mobile?.close()])
  server.closeAllConnections()
  await new Promise(ok=>server.close(ok))
}
