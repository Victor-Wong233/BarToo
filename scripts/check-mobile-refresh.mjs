import assert from 'node:assert/strict'
import { shellMessages } from '../src/shell-words.js'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile, copyFile, cp } from 'node:fs/promises'
import { createServer } from 'node:net'
import { basename, dirname, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { devices, webkit } from 'playwright'
import { lanAddress } from './mobile-network.mjs'

const project = fileURLToPath(new URL('../',import.meta.url))
const scratch = join(project,'.bartoo','qa')
await mkdir(scratch,{recursive:true})
const root = await mkdtemp(join(scratch,'mobile-refresh-'))
const write = (file,data) => writeFile(join(root,file),data)
let worker, browser
try {
  for (const dir of ['src','scripts','mobile','public/fonts','public/licenses','public/spec','dist']) await mkdir(join(root,dir),{recursive:true})
  for (const name of ['mobile-lan.mjs','mobile-build.mjs','mobile-network.mjs','dev-port.mjs']) {
    await copyFile(join(project,'scripts',name),join(root,'scripts',name))
  }
  await copyFile(join(project,'src/shell-words.js'),join(root,'src/shell-words.js'))
  await cp(join(project,'src/locales'),join(root,'src/locales'),{recursive:true})
  await write('package.json','{"type":"module"}')
  await write('package-lock.json','{}')
  await write('vite.config.js',`import {appendFileSync} from 'node:fs';export default {plugins:[{name:'count',buildStart(){appendFileSync('builds.txt','B')}}]}`)
  await write('mobile/index.html','<!doctype html><html><head></head><body><script type="module" src="../src/mobile.js"></script></body></html>')
  await write('src/mobile.js','document.body.textContent = "first-mobile-edit"')
  await write('dist/index.html','desktop candidate')
  for (const file of ['mark.svg','licenses/BarToo.txt','licenses/qr-notices.txt','licenses/runtime.txt','fonts/typography.css','fonts/OFL.txt','fonts/OFL-lcd-12.txt','fonts/bartoo-pixel.woff2','fonts/bartoo-lcd-12.bin','fonts/bartoo-lcd-12-zh-hant.bin','fonts/bartoo-lcd-12-ja.bin','fonts/bartoo-lcd-10.bin','spec/features.json']) {
    await write('public/'+file,file==='spec/features.json'?'{"step":1}':'fixture')
  }
  const host = await lanAddress(), probe = createServer()
  probe.listen(0,host)
  await once(probe,'listening')
  const port = probe.address().port
  await new Promise(ok=>probe.close(ok))
  const url = 'http://'+host+':'+port+'/mobile/?auto=1'
  worker = spawn(process.execPath,[join(root,'scripts/mobile-lan.mjs'),'--serve','--host',host,'--port',String(port)],
    {cwd:root,windowsHide:true,stdio:'ignore'})
  for (let i=0; i<60; i++) {
    if (worker.exitCode!==null) throw Error('手机测试服务启动失败')
    try { if ((await fetch(url,{method:'HEAD'})).headers.get('x-bartoo-preview-mode')==='on-demand') break } catch {}
    await delay(150)
  }
  async function snapshot() {
    const response = await fetch(url)
    assert.equal(response.status,200)
    const html = await response.text()
    const base = new URL(html.match(/<base href="([^"]+)"/)[1],url)
    return {base:base.href, js:new URL(html.match(/<script[^>]+src="([^"]+)"/)[1],base).href,
      spec:new URL('../spec/features.json',base).href}
  }
  const [old, concurrent] = await Promise.all([snapshot(),snapshot()])
  assert.equal(old.base,concurrent.base)
  const titleFont = await fetch(new URL('../fonts/bartoo-lcd-12.bin',old.base))
  assert.equal(titleFont.status,200)
  assert.equal(await titleFont.text(),'fixture')
  assert.match(await (await fetch(old.js)).text(),/first-mobile-edit/)
  assert.equal(await readFile(join(root,'builds.txt'),'utf8'),'B')
  assert.equal((await snapshot()).base,old.base)
  assert.equal(await readFile(join(root,'builds.txt'),'utf8'),'B')

  browser = await webkit.launch({headless:true})
  const page = await browser.newPage({...devices['iPhone X'], viewport:{width:932,height:430}})
  await page.goto(url)
  await page.getByText('first-mobile-edit', {exact:true}).waitFor()
  await write('src/mobile.js','document.body.textContent = "second-mobile-edit"')
  await write('public/spec/features.json','{"step":2}')
  await page.reload()
  await page.getByText('second-mobile-edit', {exact:true}).waitFor()
  assert.equal(page.url(), url)
  const fresh = await snapshot()
  assert.notEqual(fresh.base,old.base)
  assert.match(await (await fetch(fresh.js)).text(),/second-mobile-edit/)
  assert.deepEqual(await (await fetch(fresh.spec)).json(),{step:2})
  assert.match(await (await fetch(old.js)).text(),/first-mobile-edit/)
  assert.deepEqual(await (await fetch(old.spec)).json(),{step:1})

  await write('src/mobile.js','export const =')
  await page.evaluate(() => localStorage.setItem('bartoo.ui.locale.v1','fr'))
  assert.equal((await page.reload()).status(),503)
  assert.equal(await page.locator('html').getAttribute('lang'),'fr')
  assert.equal(await page.locator('main p').textContent(),shellMessages.fr.zoomFail)
  assert.equal((await fetch(fresh.js)).status,200)
  await write('src/mobile.js','console.log("fixed-mobile-edit")')
  assert.match(await (await fetch((await snapshot()).js)).text(),/fixed-mobile-edit/)
  for (const path of ['src/mobile.js','specs/','.vite/manifest.json','__spec-admin/apply']) {
    assert.equal((await fetch(new URL('/'+path,url))).status,404)
  }
  assert.equal((await fetch(url,{method:'POST'})).status,405)
  assert.equal(await readFile(join(root,'dist/index.html'),'utf8'),'desktop candidate')
  console.log('PASS · 固定地址刷新、源码和导图更新、并发单次构建、旧页面版本一致、失败后修复重试及桌面产物隔离')
} finally {
  await browser?.close()
  if (worker && worker.exitCode===null && worker.signalCode===null) {
    const stopped=once(worker,'exit')
    worker.kill()
    await stopped
  }
  assert.equal(dirname(root),scratch)
  assert(basename(root).startsWith('mobile-refresh-'))
  await rm(root,{recursive:true,force:true,maxRetries:3})
}
