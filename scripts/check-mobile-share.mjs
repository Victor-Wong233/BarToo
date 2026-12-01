import { useChineseUi } from './initialized-device.mjs'
import { localUrl } from './dev-port.mjs'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const base = new URL(process.argv[2] || localUrl('/'))
const decoder = createRequire(import.meta.url).resolve('jsqr')
const fixtureUrl = 'http://bartoo-test.local:4837/mobile/?auto=1'
const fixtureIp = 'http://192.0.2.20:4837/mobile/?auto=1'
const available = (url, fallbackUrl) => ({available:true, url, fallbackUrl})

async function decoded(frame, selector) {
  const canvas = frame.locator(selector)
  await canvas.waitFor({state:'visible'})
  // Decode the screenshot, so CSS sizing, quiet zones and pixel alignment participate in the check.
  const png = await canvas.screenshot({scale:'css'})
  await frame.addScriptTag({path:decoder})
  return frame.evaluate(async base64 => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + base64
    await img.decode()
    const target = document.createElement('canvas')
    target.width = img.width
    target.height = img.height
    const ctx = target.getContext('2d')
    ctx.drawImage(img, 0, 0)
    const {data} = ctx.getImageData(0, 0, target.width, target.height)
    return window.jsQR(data, target.width, target.height)?.data
  }, png.toString('base64'))
}

let browser
try { browser = await chromium.launch({headless:true}) }
catch { browser = await chromium.launch({headless:true,channel:'chrome'}) }
try {
  const context = await browser.newContext({viewport:{width:980,height:820},permissions:['clipboard-read','clipboard-write']})
  const page = await context.newPage()
  await useChineseUi(page)

  const payload = await (await context.request.get(new URL('mobile-share.json', base).href)).json()
  if (payload.available) {
    await page.goto(base.href)
    assert.equal(await decoded(page, '#mobile-share-thumb'), payload.url, '工作台小图可解码为实际 LAN 地址')
    await page.locator('#mobile-share-open').click()
    assert.equal(await decoded(page, '#mobile-share-large'), payload.url)
    for (const url of new Set([payload.fallbackUrl, payload.url].filter(Boolean))) {
      try {
        const mobile = await context.request.get(url, {timeout:5000})
        assert.equal(mobile.status(), 200)
        assert.match(await mobile.text(), /content="BarToo Mobile"/)
      } catch (error) {
        // Some hosts have no mDNS resolver. The fixed QR and numeric fallback are still checked.
        if (url !== payload.url || !payload.fallbackUrl || !/ENOTFOUND|EAI_AGAIN|getaddrinfo/i.test(error.message)) throw error
        console.log('本机未解析共享域名，备用 IP 已通过连接验证。')
      }
    }
    await page.keyboard.press('Escape')
    console.log('通过 · 实际局域网二维码 ' + payload.url)
  }

  let meta = {available:false, canStart:true, message:'尚未启动手机预览。'}
  let starts = 0
  await context.route('**/mobile-share.json', route => route.fulfill({json:meta}))
  await context.route('**/__bartoo/mobile-share/start', route => {
    assert.equal(route.request().method(), 'POST')
    starts++
    meta = available(fixtureUrl, fixtureIp)
    return route.fulfill({json:meta})
  })
  await page.goto(base.href)
  const open = page.locator('#mobile-share-open')
  await open.click()
  const launch = page.locator('#mobile-share-start')
  await launch.waitFor()
  assert.equal(starts, 0, '加载二维码不会启动额外服务')
  await launch.click()
  assert.equal(await decoded(page, '#mobile-share-large'), fixtureUrl)
  assert.equal(starts, 1)
  assert.equal(await page.locator('#mobile-share-url').getAttribute('href'), fixtureUrl)
  await page.locator('#mobile-share-copy').click()
  await page.waitForFunction(() => document.querySelector('#mobile-share-status')?.textContent === '链接已复制')
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), fixtureUrl)
  await page.locator('#mobile-share-fallback summary').click()
  assert.equal(await page.locator('#mobile-share-fallback-url').getAttribute('href'), fixtureIp)
  await page.locator('#mobile-share-fallback-copy').click()
  await page.waitForFunction(() => document.querySelector('#mobile-share-status')?.textContent === '链接已复制')
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), fixtureIp)
  assert.equal(await decoded(page, '#mobile-share-large'), fixtureUrl, '复制备用地址后固定二维码保持原地址')
  await page.keyboard.press('Escape')
  assert.equal(await open.evaluate(el => el === document.activeElement), true)
  assert.equal(await decoded(page, '#mobile-share-thumb'), fixtureUrl)
  await page.locator('nav a[href="#map"]').click()
  await open.waitFor({state:'hidden'})
  await page.locator('nav a[href="#device"]').click()
  await open.waitFor()

  await page.setViewportSize({width:390,height:844})
  assert.equal(await page.locator('#mobile-share-thumb').isVisible(), false)
  await open.click()
  assert.equal(await decoded(page, '#mobile-share-large'), fixtureUrl)
  const box = await page.locator('#mobile-share-dialog').boundingBox()
  assert.ok(box.x >= 0 && box.x + box.width <= 390)
  await page.locator('#mobile-share-close').click()
  await page.setViewportSize({width:980,height:820})

  // This local-only view is excluded from static distributions that omit product reference files.
  const desk = new URL('reference/index.html', base)
  const deskPage = await context.request.get(desk.href)
  if (deskPage.ok() && (await deskPage.text()).includes('可操作的 BarToo 本地模拟器')) {
    await page.goto(desk.href)
    await page.frameLocator('iframe').locator('#mobile-share-thumb').waitFor()
    const frame = page.frames().find(item => item !== page.mainFrame())
    assert.equal(await decoded(frame,'#mobile-share-thumb'),fixtureUrl)
    await frame.locator('#mobile-share-open').click()
    assert.equal(await decoded(frame,'#mobile-share-large'),fixtureUrl)
  }

  meta = {available:false, canStart:false, message:'请在本地工作台获取可访问的地址。'}
  await page.goto(base.href)
  await open.click()
  await page.locator('#mobile-share-retry').waitFor()
  assert.equal(await launch.isVisible(), false)
  assert.equal(await page.locator('#mobile-share-large').isVisible(), false)
  meta = available('http://127.0.0.1:4837/mobile/?auto=1')
  await page.locator('#mobile-share-retry').click()
  await page.waitForFunction(() => document.querySelector('#mobile-share-status')?.textContent.includes('预览不可用'))
  meta = available(fixtureUrl)
  await page.locator('#mobile-share-retry').click()
  assert.equal(await decoded(page,'#mobile-share-large'),fixtureUrl)
  assert.equal(await page.locator('#mobile-share-fallback').isVisible(), false, '兼容只提供主地址的服务')
  // A static deployment: the page is served from a public host and its
  // mobile-share.json only says it is public. The code is the phone simulator next to it.
  const pages = 'https://bartoo-pages.test/'
  const pagesContext = await browser.newContext({viewport:{width:980,height:820}})
  await pagesContext.route(pages + '**', async route => {
    const url = new URL(route.request().url())
    if (url.pathname === '/mobile-share.json') return route.fulfill({json:JSON.parse(await readFile(new URL('../public/mobile-share.json', import.meta.url), 'utf8'))})
    const response = await route.fetch({url: new URL(url.pathname + url.search, base).href})
    return route.fulfill({response})
  })
  const pagesPage = await pagesContext.newPage()
  await useChineseUi(pagesPage)
  await pagesPage.goto(pages)
  const publicMobile = pages + 'mobile/?auto=1'
  assert.equal(await decoded(pagesPage, '#mobile-share-thumb'), publicMobile, '公开站点标题旁的小图指向线上手机模拟器')
  await pagesPage.locator('#mobile-share-open').click()
  assert.equal(await decoded(pagesPage, '#mobile-share-large'), publicMobile)
  assert.equal(await pagesPage.locator('#mobile-share-url').getAttribute('href'), publicMobile)
  assert.equal(await pagesPage.locator('#mobile-share-retry').isVisible(), false)
  await pagesContext.close()
  console.log('通过 · 标题和大图实际解码固定链接、主备分别复制、窄屏和原图对照入口、工作区切换、不可用后重试，以及公开站点指向线上手机页')
} finally { await browser.close() }
