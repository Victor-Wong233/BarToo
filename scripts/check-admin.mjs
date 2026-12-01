import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { cp, mkdtemp, readFile, rm, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { build, createServer, preview } from 'vite'
import { useInitializedDevice } from './initialized-device.mjs'
import { checkAdminLcd } from './check-admin-lcd.mjs'

const project = fileURLToPath(new URL('../', import.meta.url))
const configFile = join(project, 'vite.config.js')
const specFile = join('public', 'spec', 'features.json')
const tempPrefix = 'bartoo-admin-browser-'
const original = await readFile(join(project, specFile))
const spec = JSON.parse(original)
const sha = bytes => createHash('sha256').update(bytes).digest('hex')

async function launchBrowser() {
  let error
  for (const channel of [undefined, 'chrome', 'msedge']) {
    try { return await chromium.launch({headless:true, channel}) }
    catch (cause) { error = cause }
  }
  throw error
}

async function copyFixture(folder) {
  // Vite uses the project's real plugin configuration against this separate root.
  // Even an unsuccessful acceptance run can only write its candidate here.
  const files = ['src', 'specs', 'mobile', 'reference', 'docs', 'public', 'scripts', 'tests',
    'index.html', 'vite.config.js', 'package.json', 'package-lock.json']
  await Promise.all(files.map(file => cp(join(project, file), join(folder, file), {recursive:true})))
  await symlink(join(project, 'node_modules'), join(folder, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir')
}

function serverAddress(service) {
  const {address, port} = service.httpServer.address()
  assert.equal(address, '127.0.0.1')
  return 'http://' + address + ':' + port
}

async function submit(page, selector, endpoint) {
  const response = page.waitForResponse(item => new URL(item.url()).pathname === '/__spec-admin/' + endpoint &&
    item.request().method() === 'POST')
  await page.locator(selector).click()
  const result = await response
  const data = await result.json()
  assert.equal(result.status(), 200, data.error)
  return data
}

async function checkIndexes(page) {
  await page.getByRole('link', {name:'规范目录', exact:true}).click()
  await page.getByRole('heading', {name:'规范目录', level:1}).waitFor()
  const search = page.getByRole('searchbox', {name:'搜索分类、关键词或功能 ID'})
  await search.waitFor()
  assert.equal(await page.locator('.adm-index a').count(), Object.keys(spec.standardTexts).length)
  await search.fill('XMind')
  await page.getByRole('link', {name:/空间与交互图谱/}).click()
  await page.locator('a[href="#feature/nav.modules"]').click()
  await page.locator('a[href="../#map/nav.modules"]').waitFor()
  await page.locator('a[href="../#checks/nav.modules"]').waitFor()
}

async function checkRules(page, base) {
  assert.equal(Object.keys(spec.standardTexts).length, 14, '沿用十四个规范分类')
  for (const [id, body] of Object.entries(spec.standardTexts)) {
    await page.goto(base + '/specs/#rule/' + id)
    const expected = body.replace(/\r\n/g, '\n')
    await page.waitForFunction(text => document.querySelector('[data-standard-body]')?.value === text, expected)
    const rule = page.locator('.adm-panel').filter({has:page.getByRole('heading', {name:'规范正文', exact:true})})
    await rule.getByText('编辑规范正文', {exact:true}).click()
    assert.equal(await rule.locator('[data-standard-body]').inputValue(), expected, id)
    assert((await rule.locator('article').innerText()).trim().length > 0, id + ' 正文可见')
    const reference = page.locator('.adm-panel').filter({has:page.getByRole('heading', {name:'依据与使用说明', exact:true})})
    await reference.locator('summary').click()
    assert.match(await reference.locator('details p').first().innerText(), /^docs\/.+\.md$/)
    assert((await reference.locator('article').innerText()).trim().length > 0, id + ' 来源原文可见')
    await rule.getByText('编辑规范正文', {exact:true}).click()
  }
}

async function checkWorkspaceViews(page, base) {
  const routes = ['foundations', 'components', 'feedback', 'resources', 'pages', 'layout', 'changes', 'quality', 'sources']
  for (const route of routes) {
    const entry = page.locator('#admin-nav a[href="#' + route + '"]')
    const title = await entry.locator('span').innerText()
    await entry.click()
    await page.getByRole('heading', {name:title, exact:true, level:1}).waitFor()
  }
  await page.goto(base + '/specs/#pages/settings')
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', {name:'导出 2× PNG'}).click()
  const png = await readFile(await (await downloaded).path())
  assert.equal(png.subarray(1, 4).toString('ascii'), 'PNG')
  assert.equal(png.readUInt32BE(16), spec.behavior.screen.width * 2)
  assert.equal(png.readUInt32BE(20), spec.behavior.screen.height * 2)
}

async function stageRegistrations(page, base) {
  const suffix = randomUUID().slice(0, 8)
  const sourceId = 'qa-source-' + suffix, featureId = 'review.qa-' + suffix, nodeId = 'controls.volume.qa-' + suffix
  const sourceTitle = '验收决定 ' + suffix, nodeTitle = '查看反馈 ' + suffix
  const condition = '打开新路径后显示登记的来源和验收条件。'
  async function openForm(route, title) {
    await page.goto(base + '/specs/#' + route)
    const heading = page.locator('summary').filter({hasText:title})
    await heading.click()
    return heading.locator('..')
  }
  const source = await openForm('sources', '登记项目决定')
  await source.getByLabel('来源 ID', {exact:true}).fill(sourceId)
  await source.getByLabel('来源名称', {exact:true}).fill(sourceTitle)
  await source.getByLabel('决定内容').fill('登记隔离测试的验证依据。')
  await source.locator('[data-stage]').click()

  const feature = await openForm('features', '登记功能节点')
  await feature.getByLabel('功能分组').selectOption('review')
  await feature.getByLabel('功能 ID', {exact:true}).fill(featureId)
  await feature.getByLabel('名称', {exact:true}).fill('新增反馈验收 ' + suffix)
  await feature.getByLabel('功能规则').fill('沿图谱中的验收路径查看屏幕反馈。')
  await feature.getByLabel(/^来源/).selectOption(sourceId)
  await feature.getByLabel('验收条件（每行一项）').fill(condition)
  await feature.locator('[data-stage]').click()

  const path = await openForm('layout', '连接新的操作或屏幕反馈')
  await path.getByLabel('上一级路径').selectOption('controls.volume')
  await path.getByLabel('路径节点 ID').fill(nodeId)
  await path.getByLabel('操作或反馈名称').fill(nodeTitle)
  await path.getByLabel('节点类型').selectOption('feedback')
  await path.getByLabel('对应功能').selectOption(featureId)
  await path.locator('[data-stage]').click()
  return {sourceId, sourceTitle, featureId, nodeId, nodeTitle, condition}
}

async function checkWrite(page, base, fixture) {
  await page.goto(base + '/specs/#rule/typography')
  const editor = page.locator('[data-standard-body]')
  await page.getByText('编辑规范正文', {exact:true}).click()
  await editor.waitFor()
  const updated = spec.standardTexts.typography + '\n\n验收样例：检查本地规范正文的预演与恢复。'
  await editor.fill(updated)
  await page.locator('[data-stage]').click()
  const entry = await stageRegistrations(page, base)
  await page.goto(base + '/specs/#changes')
  assert(await page.locator('[data-apply]').isDisabled(), '应用前须预演')
  const candidate = await submit(page, '[data-preview]', 'preview')
  assert.equal(candidate.mode, 'preview')
  assert.deepEqual(new Set(candidate.changed), new Set(['standard.typography', entry.sourceId, entry.featureId, 'operationMap']))
  assert.deepEqual(await readFile(join(fixture, specFile)), original, '预演保持文件原样')
  const applied = await submit(page, '[data-apply]', 'apply')
  assert.equal(applied.sha256, candidate.sha256)
  const changed = await readFile(join(fixture, specFile))
  assert.equal(sha(changed), applied.sha256)
  assert.equal(JSON.parse(changed).standardTexts.typography, updated)
  const studio = await page.context().browser().newPage()
  await useInitializedDevice(studio)
  await studio.goto(base + '/#map/' + entry.featureId + '/' + entry.nodeId)
  const node = studio.locator('[data-op-node="' + entry.nodeId + '"][aria-current=true]')
  assert((await node.innerText()).includes(entry.nodeTitle))
  const detail = studio.locator('#map-detail')
  await detail.getByText(entry.sourceTitle, {exact:true}).waitFor()
  await detail.getByText(entry.condition, {exact:true}).waitFor()
  await studio.close()
  await page.reload()
  const rollback = await submit(page, '[data-rollback-preview]', 'rollback')
  assert.equal(rollback.sha256, sha(original))
  assert.deepEqual(await readFile(join(fixture, specFile)), changed, '回退预演保持文件原样')
  const restored = await submit(page, '[data-rollback-apply]', 'rollback')
  assert.equal(restored.sha256, sha(original))
  assert.deepEqual(await readFile(join(fixture, specFile)), original, '回退逐字节恢复')
}

async function switchAdminLanguage(page, locale) {
  await Promise.all([
    page.waitForEvent('load'),
    page.locator('[data-admin-language]').selectOption(locale)
  ])
  await page.waitForFunction(expected=>document.documentElement.lang === expected,locale)
}

async function checkEnglishDraft(browser, base, fixture) {
  const page=await browser.newPage()
  try {
    await page.goto(base + '/specs/#feature/control.volume')
    const canonical=spec.groups.flatMap(group=>group.features).find(f=>f.id==='control.volume')
    const next=canonical.title+'（测试）'
    const name=page.getByRole('textbox',{name:'Name',exact:true})
    assert.equal(await name.inputValue(),canonical.title)
    await name.fill(next)
    await page.locator('button[data-stage]').click()
    await page.goto(base+'/specs/#changes')
    const candidate=await submit(page,'[data-preview]','preview')
    assert.deepEqual(candidate.changed,['control.volume'])
    const draft=await page.evaluate(()=>JSON.parse(localStorage.getItem('bartoo.spec-admin.v1')))
    assert.deepEqual(draft.entries[0].op.changes,{title:next})
    await switchAdminLanguage(page,'zh-Hans')
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('bartoo.spec-admin.v1'))),draft)
    assert.deepEqual(await readFile(join(fixture,specFile)),original)
  } finally {await page.close()}
}

async function checkEnglish(page, base) {
  await page.goto(base + '/specs/#rule/typography')
  await page.getByRole('heading',{name:'Typography',exact:true,level:1}).waitFor()
  const article=page.locator('.adm-panel').filter({has:page.getByRole('heading',{name:'Standard text',exact:true})})
  assert.doesNotMatch(await article.locator('article').innerText(), /[\p{Script=Han}]/u)
  await article.getByText('Edit standard text',{exact:true}).click()
  assert.equal(await article.locator('textarea').inputValue(),spec.standardTexts.typography)
  assert(!await article.locator('textarea').isEditable(), 'Static builds are read-only in English')
  await page.goto(base + '/specs/#feature/control.volume')
  await page.locator('a[href="../#map/control.volume"]').waitFor()
  const source = spec.groups.flatMap(group=>group.features).find(f=>f.id==='control.volume')
  assert.equal(await page.getByRole('textbox',{name:'Name',exact:true}).inputValue(),source.title)
  assert.doesNotMatch(await page.locator('h1').innerText(), /[\p{Script=Han}]/u)
  assert.equal(await page.locator('html').getAttribute('lang'),'en')
}

async function checkStatic(page, base) {
  const attempts = []
  page.on('request', request => {
    if (request.method() === 'POST') attempts.push(request.url())
  })
  await page.goto(base + '/specs/#rule/typography')
  await page.locator('#admin-nav').getByText(/静态只读/).waitFor()
  await page.getByText('编辑规范正文', {exact:true}).click()
  const editor = page.locator('[data-standard-body]')
  assert(!await editor.count() || !await editor.isEditable(), '静态版本只读')
  await page.goto(base + '/specs/#changes')
  await page.getByRole('heading', {name:'变更中心', level:1}).waitFor()
  for (const selector of ['[data-apply]', '[data-rollback-apply]']) {
    const action = page.locator(selector)
    assert(await action.isDisabled(), '静态版本禁用写回')
  }
  assert.deepEqual(attempts, [])
}

async function checkNarrowScreen(page, base) {
  await page.setViewportSize({width:390, height:844})
  await page.goto(base + '/specs/#rule/states')
  const reference = page.locator('.adm-panel').filter({has:page.getByRole('heading', {name:'依据与使用说明', exact:true})})
  await reference.locator('summary').click()
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    '窄屏阅读电源记忆表时出现整页横向溢出')
  await page.setViewportSize({width:320, height:780})
  for (const route of ['overview','pages','layout','feedback','components']) {
    await page.goto(base + '/specs/#' + route)
    await page.locator('.adm-lcd canvas').waitFor()
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), route + ' 的预览在 320px 溢出整页')
  }
  await page.setViewportSize({width:1280, height:820})
}

const fixture = await mkdtemp(join(tmpdir(), tempPrefix))
const outDir = join(fixture, 'dist')
let dev, production, browser
try {
  await copyFixture(fixture)
  assert.deepEqual(await readFile(join(fixture, specFile)), original)
  const local = {host:'127.0.0.1', port:0, strictPort:true, open:false}
  dev = await createServer({configFile, root:fixture, cacheDir:join(fixture, '.vite'),
    server:local, logLevel:'error'})
  await dev.listen()
  browser = await launchBrowser()
  const page = await browser.newPage()
  await useInitializedDevice(page)
  await checkEnglishDraft(browser,serverAddress(dev),fixture)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const base = serverAddress(dev)
  await page.goto(base + '/')
  await page.getByRole('link', {name:'规范后台', exact:true}).click()
  assert.equal(new URL(page.url()).pathname, '/specs/')
  await checkIndexes(page)
  await checkRules(page, base)
  await checkWorkspaceViews(page, base)
  await checkAdminLcd(page, base, spec)
  await checkNarrowScreen(page, base)
  await checkWrite(page, base, fixture)
  await page.close()

  await build({configFile, root:project, build:{outDir, emptyOutDir:false}, logLevel:'error'})
  production = await preview({configFile, root:project, build:{outDir}, preview:local, logLevel:'error'})
  const reader = await browser.newPage()
  await checkEnglish(reader, serverAddress(production))
  await switchAdminLanguage(reader,'zh-Hans')
  reader.on('pageerror', error => errors.push(error.message))
  await checkStatic(reader, serverAddress(production))
  assert.deepEqual(errors, [], '后台页面脚本报错')
  assert.equal(sha(await readFile(join(project, specFile))), sha(original), '项目规范 SHA 已变化')
  console.log('通过：14 类规范查阅、同批登记来源/功能/反馈并在整机导图核对、隔离工作区预演及应用、逐字节回退、生产构建只读。项目规范 SHA-256 ' + sha(original))
} finally {
  await browser?.close()
  await production?.close()
  await dev?.close()
  assert.equal(dirname(resolve(fixture)), resolve(tmpdir()))
  assert(basename(fixture).startsWith(tempPrefix))
  await rm(fixture, {recursive:true, force:true})
}
