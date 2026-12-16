import { useInitializedDevice } from './initialized-device.mjs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFile } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises'
import { dirname, extname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs, promisify } from 'node:util'
import { chromium } from 'playwright'
import AxeBuilder from '@axe-core/playwright'
import { DeviceModel, menu } from '../src/device/model.js'
import { validateSpec } from './spec.mjs'
import { checkMapCanvas } from './check-map-canvas.mjs'
import { auditFingerprint } from './admin-audit.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const { values } = parseArgs({ options: {
  url: { type: 'string' }, minutes: { type: 'string', default: '10' },
  report: { type: 'string' }, help: { type: 'boolean', short: 'h' }
} })
if (values.help) {
  console.log('node scripts/verify-release.mjs [--minutes 10] [--url http://127.0.0.1:<port>/] [--report PATH]')
  process.exit(0)
}
const minutes = Number(values.minutes)
assert(Number.isFinite(minutes) && minutes >= 0 && minutes <= 1440, '--minutes must be 0–1440')
if (values.url) {
  const url = new URL(values.url)
  assert(['http:', 'https:'].includes(url.protocol) && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname), 'Expected a loopback preview URL')
}
const start = Date.now()
const stamp = new Date(start).toISOString().replaceAll(':', '-')
const reportPath = resolve(values.report || join(root, '.bartoo', 'qa', stamp + '.json'))
const steps = [
  'Build and feature map integrity', 'Device state and interrupted inputs', 'Browser device controls',
  'Feature map, checklist and saved proposal', 'Desktop and narrow layouts', 'Accessibility scan',
  'Continuous user interaction', 'Browser console and asset requests', 'Candidate unchanged'
]
// Each entry names only the assertions run in its step. Feature nodes can also
// have additional manual criteria or hardware checks.
const coverageByStep = {
  1: [
    { ids: ['nav.modules'], check: '依据导图核对含歌词与基础配置一级菜单顺序和边界。' },
    { ids: ['nav.quick', 'module.photos'], check: '进入快捷层暂停轮播，验证暂停状态。选择相簿后手动翻页，验证自动翻页重新计时。' },
    { ids: ['control.volume', 'control.light', 'overlay.feedback'], check: '检查调节范围与静音解除、灯带与屏幕亮度独立、LIGHT 首按预览及 3 秒菜单超时。' },
    { ids: ['control.power', 'screen.sleep'], check: '长按 VOL 待机、待机旋钮与短按无效、长按开机播放动画，以及夜间息屏首触仅唤醒。' },
    { ids: ['settings.sound', 'settings.rgb'], check: 'EQ 首按预览、续按与旋转循环。LIGHT 点按页码只切功能，静态和动态页旋转或左右滑动立即换项，轻点中间应用当前项。' },
    { ids: ['settings.connection', 'control.source', 'control.next', 'media.session'], check: '核对音源首按预览、重复点选保持进度、切换暂停、断开后的媒体指令、主动断开、回连与取消配对。' },
    { ids: ['module.clock', 'module.pixel', 'module.lyrics'], check: '表盘切换后记忆、像素五类循环且分别记忆作品、歌词主题切换保留曲目。' },
    { ids: ['module.settings', 'settings.system'], check: '设置固定三行，关于前两行只读。恢复出厂有二次确认，取消保留参数，确认恢复默认并进入首启。' },
    { ids: ['settings.time'], check: '通过 App 接口模拟 23:55 待机、次日 00:05 只亮屏，灯带关闭、音乐暂停。30 和 60 分钟单次待机均只触发一次。' }
  ],
  2: [
    { ids: ['nav.onboarding', 'hardware.wireframe'], check: '从独立草图的走查起点切换模块，核对正式设备的首启进度、语言和表盘。' },
    { ids: ['module.photos', 'photos.app'], check: '轮播时点选一张照片，跨三个播放间隔核对停留；手动启动幻灯后核对下一张。' },
    { ids: ['media.session', 'settings.sound', 'control.volume'], check: '电脑及已配对手机的模拟音源分别播停，断开时控制不可用；核对静音与播放状态独立。' },
    { ids: ['hardware.screen', 'nav.touch', 'nav.modules'], check: '核对触屏坐标和各档整数倍率的输出位图尺寸。键盘左滑进入相片，切换功能配置，再从歌词页进入效果列表并在放大屏点选条目。' },
    { ids: ['control.volume', 'control.source', 'control.power'], check: '实体按钮、旋钮微调、滚轮、键盘、指针长按与短按，核对屏幕所属模块及设备状态。' },
    { ids: ['prototype.fixtures', 'module.photos', 'module.lyrics', 'screen.sleep', 'control.previous'], check: '操作五种场景，核对不可用提示、空态、息屏唤醒，以及有会话但无元数据状态下的上一首反馈。' }
  ],
  3: [
    { ids: ['hardware.mobile-preview', 'nav.touch'], check: '在三款手机的竖向单列中检查 LCD、旋钮、四键及系统字体。转动手机后检查单列、点阵和机型记忆。用校准尺核对端点、标称长度与有效显示区的换算。实际毫米尺寸另用手机和直尺测量。' },
    { ids: ['review.map-canvas'], check: '在整机导图实际拖动、缩放并适应画布，核对平移时选择与分支开合保持，搜索可重新定位具体节点。' }
  ]
}
const report = {
  started: new Date(start).toISOString(), mode: minutes > 0 ? 'timed' : 'single-cycle',
  targetMinutes: minutes, target: values.url ? 'existing-local-preview' : 'static-dist',
  cycles: 0, soakMs: 0, steps: steps.map((name, index) => ({ name, status: 'not-run', ...(coverageByStep[index] ? { exercises: coverageByStep[index] } : {}) })),
  workbenchScope: '对照导图逐项核验导出文件的名称、ID、验收文本，检查勾选持久化、选用建议、草稿复访、桌面与窄屏溢出，以及三个主页面的 axe 扫描。',
  coverageScope: '通过步骤下的 exercises 仅代表列明的断言。导图中的逐条验收条件另行人工复核。',
  hardware: 'not-tested',
  requiresSeparateEvidence: [
    { ids: ['hardware.face', 'hardware.ports', 'review.hardware'], scope: '工程样机的结构、接口、屏幕与实际阈值、旋钮手感、跨夜唤醒、掉电校时及功耗。' },
    { ids: ['photos.app', 'review.integration', 'media.session', 'control.previous', 'control.next'], scope: '真实 App 相册同步、USB / 蓝牙主机媒体指令、元数据、断连及重连。' },
    { ids: ['settings.sound', 'settings.rgb', 'settings.display'], scope: '扬声器试听、DSP 效果、真实灯带、屏幕亮度及现场显示。' },
    { ids: ['review.thresholds'], scope: '产品侧确认原型的范围、步进和手势阈值，记录视觉及交互审阅。' }
  ],
  browserErrors: [], failedRequests: [], responseErrors: [], accessibility: {}
}
const runtimeFaultCount = () => report.browserErrors.length + report.failedRequests.length + report.responseErrors.length
const sha = data => createHash('sha256').update(data).digest('hex')
const dist = join(root, 'dist')
const specFile = join(root, 'public/spec/features.json')
const modelFile = join(root, 'src/device/model.js')
const verifierFile = fileURLToPath(import.meta.url)
const canvasVerifierFile = fileURLToPath(new URL('./check-map-canvas.mjs', import.meta.url))
const contentTypes = {
  '.html':'text/html; charset=utf-8', '.js':'application/javascript', '.css':'text/css', '.json':'application/json',
  '.svg':'image/svg+xml', '.png':'image/png', '.webp':'image/webp', '.jpg':'image/jpeg', '.woff2':'font/woff2', '.ico':'image/x-icon'
}

async function distHash() {
  const hash = createHash('sha256')
  async function visit(folder) {
    const entries = await readdir(folder, { withFileTypes: true })
    entries.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)
    for (const entry of entries) {
      const path = join(folder, entry.name)
      if (entry.isDirectory()) await visit(path)
      else if (entry.isFile()) {
        hash.update(relative(dist, path).split(sep).join('/') + '\0')
        hash.update(sha(await readFile(path)))
      }
    }
  }
  await visit(dist)
  return hash.digest('hex')
}

async function serveBuild() {
  await stat(join(dist, 'index.html'))
  const server = createServer(async (req, res) => {
    try {
      const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
      const file = resolve(dist, '.' + (pathname.endsWith('/') ? pathname + 'index.html' : pathname))
      if (!file.startsWith(dist + sep)) { res.writeHead(403).end(); return }
      const body = await readFile(file)
      res.writeHead(200, { 'content-type': contentTypes[extname(file)] || 'application/octet-stream' }).end(body)
    } catch { res.writeHead(404).end() }
  })
  await new Promise((ok, fail) => server.once('error', fail).listen(0, '127.0.0.1', ok))
  return server
}

async function launchBrowser() {
  const failures = []
  for (const channel of [undefined, 'msedge', 'chrome']) {
    try { return await chromium.launch({ headless: true, channel }) }
    catch (error) { failures.push(error.message.split('\n')[0]) }
  }
  throw new Error('Install Chromium with npx playwright install chromium. ' + failures.join(' / '))
}

function checkSpec(spec) {
  const features = validateSpec(spec)
  for (const entry of [...Object.values(coverageByStep).flat(), ...report.requiresSeparateEvidence]) {
    for (const id of entry.ids) assert(features.has(id), 'Verification references unknown feature ' + id)
  }
  return { version: spec.version, sources: spec.sources.length, groups: spec.groups.length, features: features.size }
}

function checkModel() {
  const now = new Date(2026, 10, 26, 14, 15).getTime()
  const m = new DeviceModel(now, spec)
  const act = (type, value) => m.dispatch(type, value)
  const { model, moduleOrder } = spec.behavior
  const moduleKey = id => id === 'module.photos' ? 'photo' : id.replace(/^module\./, '')
  for (const region of ['lyrics-enabled', 'basic']) {
    act('region', region)
    act('module', 'clock')
    const keys = moduleOrder[region].map(moduleKey)
    assert.equal(m.getState().module, keys[0])
    for (const key of keys.slice(1)) assert.equal(act('gesture', 'left').module, key)
    assert.equal(act('gesture', 'left').module, model.wrapModules ? keys[0] : keys.at(-1))
  }
  act('module', 'photo')
  const initial = m.getState().photoIndex
  assert.notEqual(act('tick', now + model.photoIntervalMs).photoIndex, initial)
  act('gesture', 'tap')
  assert.equal(menu(m.getState()).page, 'photoMenu')
  // The play-mode key cycles loop → shuffle → single.
  act('select', 2)
  act('select', 2)
  const paused = m.getState().photoIndex
  assert(m.getState().photoPaused)
  assert.equal(act('tick', now + 3 * model.photoIntervalMs).photoIndex, paused)
  act('scenario', 'desk')
  act('mute')
  assert.equal(act('volume', 1).muted, false)
  assert.equal(act('volume', 1000).volume, model.volumeMax)
  assert.equal(act('volume', -1000).volume, 0)
  assert.equal(act('light', 1000).light, model.rangeMax)
  assert.equal(act('light', -1000).light, model.rangeMin)
  // 1.5: no short-press screen off; holding VOL is power.
  assert.equal(act('powerHold').standby, true)
  assert.equal(act('volume', 4).volume, 0)
  assert.equal(act('volumePress').standby, true)
  assert.equal(act('powerHold').standby, false)
  act('tick', m.getState().bootAt + 8000)
  act('scenario', 'bluetooth')
  const missing = m.getState().trackIndex
  assert.equal(act('next').trackIndex, missing)
  act('scenario', 'empty')
  assert.equal(m.getState().empty, true)
  act('scenario', 'night')
  assert.equal(m.getState().screenOff, true)
  assert.equal(act('gesture', 'tap').screenOff, false)
  assert.equal(menu(m.getState()), null, 'Wake gesture should not also open a menu')
  act('scenario', 'desk')
  act('volume', 1)
  const lit = act('light', -model.lightStep)
  assert.equal(lit.overlay.deck, 'light', 'Newest knob menu takes priority')
  assert.equal(lit.knobTarget, 'strip')
  assert.equal(lit.light, model.rangeMax - model.lightStep)
  assert.equal(act('tick', lit.now + 2999).overlay.deck, 'light')
  assert.equal(act('tick', lit.now + 3000).overlay, null)

  // D26: opening and browsing have no side effects. One detent changes
  // and applies an adjacent item, even when the other category was active.
  assert.equal(act('lightPress').knobTarget, 'strip')
  assert.equal(act('lightPress').knobTarget, 'screen')
  const adjusted = act('light', -model.lightStep)
  assert.equal(adjusted.displayBrightness, 100 - model.lightStep)
  assert.equal(adjusted.light, lit.light)
  assert.equal(act('light', -1000).displayBrightness, 10)
  assert.equal(act('lightPress').knobTarget, 'static')
  assert.equal(m.getState().lightColor, 1, 'Starts on amber')
  assert.equal(act('light', model.lightStep).lightColor, 2)
  const preview = act('lightPress')
  assert.equal(preview.knobTarget, 'dynamic')
  assert.equal(preview.lightMode, 0, 'Browsing an effect leaves the strip on its static colour')
  assert.equal(act('light', model.lightStep).lightMode, 2, 'First detent immediately applies the colour fade')
  assert.equal(act('gesture', 'right').knobTarget, 'dynamic')
  assert.equal(m.getState().lightMode, 1, 'A swipe changes the effect on the current page')
  assert.equal(act('gesture', 'left').lightMode, 2)
  assert.equal(act('command', 'page:2').knobTarget, 'static')
  assert.equal(m.getState().lightMode, 2, 'Jumping to a page leaves the last applied effect intact')
  assert.equal(act('command', 'middle').lightMode, 0)
  assert.equal(act('command', 'middle').lightColor, 2, 'Repeating Apply keeps the selected colour')
  assert.equal(act('tick', m.getState().now + 3000).knobTarget, 'strip')
  assert.equal(act('light', -1000).lightOn, false)
  assert.equal(act('light', model.lightStep).lightOn, true)

  // D27: preview first, cycle only on subsequent presses.
  const first = m.getState().preset
  const presets = spec.behavior.soundPresets
  assert.equal(act('eq').preset, first)
  for (let i = 1; i <= presets.length; i++) {
    const state = act('eq')
    const expected = (first + i) % presets.length
    assert.equal(state.preset, expected)
    assert.equal(state.overlay.text, presets[expected])
  }
  assert.equal(act('light', model.lightStep).preset, (first + 1) % presets.length)
  assert.equal(act('light', -model.lightStep).preset, first)
  assert.equal(act('command', 'page:' + (presets.length - 1)).preset, presets.length - 1)
  assert.equal(act('gesture', 'left').preset, 0)
  assert.equal(act('gesture', 'right').preset, presets.length - 1)
  assert.equal(act('command', 'page:' + first).preset, first)
  act('scenario', 'desk')
  act('tick', m.getState().now + 4000)
  const playing = m.getState()
  assert(playing.playing && playing.progress > 0)
  assert.equal(act('source').source, 'USB')
  const retained = act('command', 'USB')
  assert.equal(retained.progress, playing.progress)
  assert(retained.playing)
  const changed = act('source')
  assert.equal(changed.source, 'BT')
  assert.equal(changed.playing, false)
  assert.equal(changed.progress, 0)
  assert.equal(act('next').trackIndex, changed.trackIndex, 'No track command without a connected source')
  act('pair', true)
  assert.equal(act('source').source, 'BT')
  assert.notEqual(act('next').trackIndex, changed.trackIndex)
  const dropped = act('sourceHold')
  assert(!dropped.btConnected && dropped.btPaired && dropped.source === 'USB')
  checkContentChoices(now)
  checkScheduledPower(now)
}

function checkContentChoices(now) {
  const m = new DeviceModel(now, spec)
  const act = (type, value) => m.dispatch(type, value)
  const pick = (module, index) => {
    act('module', module)
    act('gesture', module==='photo'?'hold':'tap')
    if (module === 'clock') act('select', 0) // Open the face list from the four-key strip.
    act('select', index)
    assert.equal(m.getState().stack.length, 0)
  }
  pick('clock', 1)
  pick('photo', 1) // Travel has photos. Night starts empty.
  const due = spec.behavior.model.photoIntervalMs
  act('tick', now + due - 100)
  const manual = act('gesture', 'up').photoIndex
  assert.equal(act('tick', now + due + 20).photoIndex, manual)
  assert.notEqual(act('tick', now + 2 * due).photoIndex, manual)
  assert.equal(act('module', 'clock').clockFace, 1)
  act('module','pixel')
  act('gesture', 'up')
  assert.equal(m.getState().work[m.getState().category], 1)
  act('gesture','tap')
  for(const category of [1,2,3,4,0]){
    const state=act('select',0)
    assert.equal(state.category,category)
    assert.equal(state.stack.at(-1)?.page,'pixelMenu')
  }
  assert.equal(act('gesture','back').work[0],1)
  const track = m.getState().trackIndex
  pick('lyrics', 2)
  assert.equal(m.getState().lyricTheme, 2)
  assert.equal(m.getState().trackIndex, track)
  act('module', 'settings')
  const settings = ['蓝牙', '语言', '关于']
  assert.deepEqual(menu(m.getState()).rows, settings)
  for (const direction of ['up', 'down']) assert.deepEqual(menu(act('gesture',direction)).rows, settings)
  act('pair', true)
  assert.deepEqual(menu(act('select', 0)).rows, ['自动连接', '断开连接', '取消配对'])
  assert.equal(m.getState().btAutoConnect, true)
  assert.equal(act('select', 1).stack.at(-1).key, 'disconnect')
  assert.equal(act('select', 0).btConnected, true)
  act('select', 1)
  const disconnected = act('select', 1)
  assert(!disconnected.btConnected && disconnected.btPaired && disconnected.btAutoConnect)
  assert.equal(act('tick', disconnected.now + 5000).btConnected, false)
  const restart = () => {
    assert.equal(act('powerHold').standby, true)
    const start = act('powerHold')
    return act('tick', start.bootAt + 8000)
  }
  assert.equal(restart().btConnected, true, 'Reconnect a reachable paired phone on next boot')
  act('module', 'settings')
  act('select', 0)
  assert.equal(act('select', 0).btAutoConnect, false)
  assert.equal(restart().btConnected, false, 'Keep disconnected when Auto-connect is off')
  act('module', 'settings')
  act('select', 0)
  assert.equal(act('select', 2).stack.at(-1).key, 'forget')
  assert.equal(act('select', 1).btPaired, false)
  act('gesture', 'back')
  assert.deepEqual(menu(act('select', 2)).rows, ['固件版本', '剩余空间', '恢复出厂'])
  assert.equal(menu(act('select', 0)).page, 'about')
  assert.equal(menu(act('select', 1)).page, 'about')
  assert.equal(act('select', 2).stack.at(-1).key, 'reset')
  assert.equal(act('select', 1).stack.at(-1).key, 'confirmReset')
  const cancelled = act('select', 0)
  assert.equal(menu(cancelled).page, 'about')
  assert.equal(cancelled.btAutoConnect, false, 'Cancel reset should keep settings')
  act('select', 2)
  act('select', 1)
  const reset = act('select', 1)
  assert.equal(reset.module, 'clock')
  assert.equal(reset.btAutoConnect, true)
  assert.equal(reset.setupComplete, false)
  assert.equal(menu(reset).page, 'setupLanguage')
}

function checkScheduledPower(now) {
  const m = new DeviceModel(now, spec)
  // Timers live in the companion app, outside the three-row settings page.
  m.dispatch('app', {
    powerOffTimer: {enabled:true, hour:23, minute:55},
    powerOnTimer: {enabled:true, hour:0, minute:5}
  })
  const date = new Date(now)
  date.setHours(23, 55, 0, 0)
  assert(m.dispatch('tick', date.getTime()).standby, '23:55 scheduled standby')
  date.setDate(date.getDate() + 1)
  date.setHours(0, 5, 0, 0)
  const awake = m.dispatch('tick', date.getTime())
  assert.equal(awake.standby, false, '00:05 scheduled wake')
  assert.equal(awake.screenOff, false, 'Scheduled wake must turn on the display')
  assert.equal(awake.lightOn, false, 'Scheduled wake must keep the light strip off')
  assert.equal(awake.playing, false)
  for (const minutes of [30, 60]) {
    m.dispatch('scenario', 'desk')
    m.dispatch('app', {sleepMinutes:minutes})
    const due = m.getState().now + minutes * 60000
    assert.equal(m.dispatch('tick', due - 1).standby, false)
    assert.equal(m.dispatch('tick', due).standby, true)
    m.dispatch('powerHold')
    assert.equal(m.dispatch('tick', due + 9000).standby, false, 'Single-use timer fired twice')
  }
}

let server, browser, page, base, spec
async function runStep(index, fn) {
  const step = report.steps[index], begin = Date.now()
  try {
    await fn()
    step.status = 'pass'
    console.log('PASS ' + step.name)
  } catch (error) {
    step.status = 'fail'
    step.error = error.message
    throw error
  } finally { step.ms = Date.now() - begin }
}
const navigate = async route => {
  await page.locator('a[href="#' + route + '"]').first().click()
  await page.waitForURL(url => url.hash === '#' + route)
}
const device = () => page.locator('[data-testid=device]')
const ui = selector => device().locator(selector)
async function deviceIs(attribute, value) {
  await page.waitForFunction(([a, v]) => document.querySelector('[data-testid=device]')?.getAttribute(a) === v, [attribute, String(value)], { timeout: 3000 })
}
async function chooseScenario(name) {
  await ui('select[data-scenario]').selectOption(name)
}
async function verifyOutlineDownload() {
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出导图', exact: true }).click()
  const download = await pending
  assert.equal(download.suggestedFilename(), 'BarToo-' + spec.version + '.opml')
  const xml = await readFile(await download.path(), 'utf8')
  const result = await page.evaluate(source => {
    const doc = new DOMParser().parseFromString(source, 'application/xml')
    if (doc.querySelector('parsererror')) throw Error('Exported OPML has invalid XML')
    const root = doc.querySelector('opml > body > outline')
    const library = root.querySelector(':scope > outline[_section="features"]') ?? root
    const groups = Array.from(library.children, group => ({
      title: group.getAttribute('text'),
      features: Array.from(group.children, feature => ({
        title: feature.getAttribute('text'),
        id: feature.getAttribute('_note').split(' · ')[0],
        description: feature.querySelector('outline[text="功能说明"]').getAttribute('_note'),
        sources: feature.querySelector('outline[text^="来源 · "]').getAttribute('text'),
        checks: Array.from(feature.querySelectorAll('outline[text="验收条件"] > outline'), check => check.getAttribute('text'))
      }))
    }))
    function readOperation(el) {
      return {
        id: el.getAttribute('_opId'), label: el.getAttribute('text'),
        featureId: el.getAttribute('_note'), kind: el.getAttribute('_kind'),
        children: Array.from(el.querySelectorAll(':scope > outline[_opId]'), readOperation)
      }
    }
    return { groups, operationMap: root.hasAttribute('_opId') ? readOperation(root) : null }
  }, xml)
  const sourceNames = new Map(spec.sources.map(s => [s.id, s.title]))
  assert.deepEqual(result.groups, spec.groups.map(group => ({
    title: group.title, features: group.features.map(({ id, title, description, sourceIds, checks }) => ({
      id, title, description, sources: '来源 · ' + sourceIds.map(id => sourceNames.get(id)).join('、'), checks
    }))
  })), 'OPML export lost feature rules, sources or acceptance checks')
  function expectedOperation(node) {
    return {
      id: node.id, label: node.label, featureId: node.featureId ?? null, kind: node.kind ?? null,
      children: (node.children ?? []).map(expectedOperation)
    }
  }
  assert.deepEqual(result.operationMap, spec.operationMap ? expectedOperation(spec.operationMap) : null,
    'OPML export differs from operation map')
  await download.delete()
}
async function scenarioCycle(iteration) {
  const screen = ui('[data-testid=device-screen]')
  switch (iteration % 5) {
    case 0: {
      await chooseScenario('night')
      await deviceIs('data-screen-off', true)
      await screen.click()
      await deviceIs('data-screen-off', false)
      assert.equal(await screen.locator('[data-action-row]').count(), 0)
      await screen.press('ArrowLeft')
      await deviceIs('data-module', 'photo')
      break
    }
    case 1:
      await chooseScenario('bluetooth')
      await deviceIs('data-source', 'BT')
      await ui('.bt-buttons [data-act=next]').click()
      assert((await screen.textContent()).includes('无可用媒体会话'))
      break
    case 2:
      await chooseScenario('empty')
      await ui('[data-module-key=lyrics]').click()
      assert((await screen.textContent()).includes('暂无歌词'))
      await ui('[data-module-key=photo]').click()
      assert((await screen.textContent()).includes('空相簿'))
      break
    case 3: {
      await chooseScenario('desk')
      const knob = ui('[data-knob=volume]')
      await knob.hover()
      const initial = Number(await device().getAttribute('data-volume'))
      assert.equal(initial, spec.behavior.model.volumeMax)
      await page.mouse.wheel(0, 100)
      await deviceIs('data-volume', Math.max(0, initial - spec.behavior.model.volumeStep))
      await knob.click()
      await deviceIs('data-muted', true)
      await screen.press('-')
      await deviceIs('data-muted', false)
      break
    }
    default:
      await chooseScenario('no-metadata')
      await deviceIs('data-module', 'lyrics')
      await ui('.bt-buttons [data-act=previous]').click()
      assert((await screen.textContent()).includes('上一首'))
      assert((await screen.textContent()).includes('暂无歌词'))
  }
}
async function deviceCycle(iteration) {
  await navigate('device')
  await chooseScenario('desk')
  await ui('[data-module-key=clock]').click()
  await ui('[data-touch=zoom]').press('ArrowLeft')
  await deviceIs('data-module', 'photo')
  const initial = Number(await device().getAttribute('data-volume'))
  const limits = spec.behavior.model
  const direction = initial + limits.volumeStep > limits.volumeMax ? -1 : 1
  await ui('[data-dial=volume][data-step="' + direction + '"]').click()
  await deviceIs('data-volume', initial + direction * limits.volumeStep)
  await ui('[data-dial=volume][data-step="' + -direction + '"]').click()
  await deviceIs('data-volume', initial)
  const original = await device().getAttribute('data-source')
  const source = ui('.bt-buttons [data-act=source]')
  await source.click()
  await deviceIs('data-page', 'sourceMenu')
  await deviceIs('data-source', original)
  await source.click()
  await deviceIs('data-source', original === 'USB' ? 'BT' : 'USB')
  await source.click()
  await deviceIs('data-source', original)
  await ui('[data-touch=zoom]').press('Escape')
  await deviceIs('data-page', 'photo')
  if (iteration % 5 === 0) {
    await ui('[data-region]').selectOption('basic')
    assert.equal(await device().locator('[data-module-key=lyrics]:visible:enabled').count(), 0)
    await ui('[data-region]').selectOption('lyrics-enabled')
    await ui('[data-module-key=lyrics]').click()
    await deviceIs('data-module', 'lyrics')
    await ui('[data-touch=zoom]').press('Enter')
    const rows = device().locator('[data-testid=device-screen] [data-action-row]')
    await rows.first().waitFor()
    await rows.first().click()
    assert.equal(await rows.count(), 0)
  }
}

try {
  await runStep(0, async () => {
    const raw = await readFile(specFile)
    spec = JSON.parse(raw)
    report.map = { ...checkSpec(spec), sha256: sha(raw) }
    report.workspaceSha256 = (await auditFingerprint(root)).sha256
    report.modelSha256 = sha(await readFile(modelFile))
    report.verifierSha256 = sha(await readFile(verifierFile))
    report.canvasVerifierSha256 = sha(await readFile(canvasVerifierFile))
    if (!values.url) {
      report.distSha256 = await distHash()
      server = await serveBuild()
    }
    base = new URL(values.url || ('http://127.0.0.1:' + server.address().port + '/'))
    report.url = base.href
    const response = await fetch(new URL('./spec/features.json', base))
    assert(response.ok, 'Deployed feature map HTTP ' + response.status)
    assert.deepEqual(await response.json(), spec, 'Deployed feature map differs from the working tree')
  })
  await runStep(1, checkModel)
  await runStep(2, async () => {
    browser = await launchBrowser()
    report.browser = browser.version()
    const context = await browser.newContext({ viewport: { width: 1440, height: 980 }, reducedMotion: 'reduce' })
    page = await context.newPage()
    await useInitializedDevice(page)
    page.setDefaultTimeout(5000)
    page.on('pageerror', e => report.browserErrors.push(String(e)))
    page.on('console', m => { if (m.type() === 'error') report.browserErrors.push(m.text()) })
    page.on('requestfailed', req => {
      const error = req.failure()?.errorText
      if (error !== 'net::ERR_ABORTED') report.failedRequests.push({ url: req.url(), error })
    })
    page.on('response', res => { if (res.status() >= 400) report.responseErrors.push({ url: res.url(), status: res.status() }) })
    await page.goto(base.href)
    await deviceCycle(0)
    const { width, height } = spec.behavior.screen
    const zoom = ui('[data-testid=device-screen]')
    assert.equal(await zoom.locator('svg').getAttribute('viewBox'), '0 0 160 128')
    const mode = ui('[data-lcd-mode]')
    assert.equal(await mode.inputValue(), '2')
    for (const scale of [1, 3, 4, 2]) {
      await mode.selectOption(String(scale))
      assert.deepEqual(await zoom.locator('canvas').evaluate(el => [el.width, el.height]), [width * scale, height * scale])
    }
    for (let i = 0; i < 5; i++) await scenarioCycle(i)
    const power = ui('.bt-dial-line [data-act=volumePress]') // 1.5: hold VOL for power
    await power.scrollIntoViewIfNeeded()
    const box = await power.boundingBox()
    assert(box)
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await new Promise(ok => setTimeout(ok, spec.behavior.powerHoldMs + 150))
    await page.mouse.up()
    await deviceIs('data-standby', true)
    // In standby a short VOL press does nothing; a hold starts the device again.
    await power.click()
    await deviceIs('data-standby', true)
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await new Promise(ok => setTimeout(ok, spec.behavior.powerHoldMs + 150))
    await page.mouse.up()
    await deviceIs('data-standby', false)
    await new Promise(ok => setTimeout(ok, 8200)) // the boot animation
  })
  await runStep(3, async () => {
    const mobileCheck = await promisify(execFile)(process.execPath,
      [join(root, 'scripts', 'check-mobile.mjs'), new URL('mobile/', base).href], {windowsHide:true})
    report.mobileCheck = mobileCheck.stdout.trim()
    const rulerCheck = await promisify(execFile)(process.execPath,
      [join(root, 'scripts', 'check-mobile-ruler.mjs'), new URL('mobile/', base).href], {windowsHide:true})
    report.mobileRulerCheck = rulerCheck.stdout.trim()
    const wireframeCheck=await promisify(execFile)(process.execPath,[join(root,'scripts','check-wireframe.mjs'),base.href],{windowsHide:true})
    report.wireframeCheck=wireframeCheck.stdout.trim()
    const decisionsCheck=await promisify(execFile)(process.execPath,[join(root,'scripts','check-confirmed-interactions.mjs'),base.href],{windowsHide:true})
    report.confirmedDecisions=decisionsCheck.stdout.trim()
    await navigate('map')
    await verifyOutlineDownload()
    await checkMapCanvas(page, base)
    await page.locator('#map-search').fill('control.volume')
    const node = page.locator('button[data-feature-id="control.volume"]')
    const featureId = await node.getAttribute('data-feature-id')
    assert(featureId && spec.groups.some(g => g.features.some(f => f.id === featureId)))
    await node.click()
    await page.locator('[data-testid=feature-detail]:visible').waitFor()
    await navigate('checks')
    await page.locator('select[data-feature-picker]').selectOption(featureId)
    const check = page.locator('input[data-check]').first()
    await check.check()
    await page.reload()
    await page.locator('select[data-feature-picker]').selectOption(featureId)
    assert(await check.isChecked(), 'Manual check lost after reload')
    await check.uncheck()
    const request = '希望调整蓝牙断连后的提示'
    const input = page.locator('#change-input')
    await input.fill(request)
    const suggestion = page.locator('[data-testid=advice] button').first()
    const wording = await suggestion.innerText()
    await suggestion.click()
    assert((await input.inputValue()).includes(wording), 'Selected suggestion missing from draft')
    await page.locator('[data-testid=save-draft]').click()
    await page.reload()
    await page.locator('#drafts summary').click()
    await page.locator('#draft-list button').first().click()
    assert((await input.inputValue()).includes(request))
    assert((await input.inputValue()).includes(wording))
  })
  await runStep(4, async () => {
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 })
      for (const route of ['device', 'map', 'wireframe', 'checks']) {
        await navigate(route)
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
        assert(overflow <= 1, route + ' overflows the ' + width + 'px viewport by ' + overflow + 'px')
      }
    }
    await page.setViewportSize({ width:1440, height:980 })
  })
  await runStep(5, async () => {
    for (const route of ['device', 'map', 'wireframe', 'checks']) {
      await navigate(route)
      const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
      report.accessibility[route] = result.violations.map(v => ({
        id: v.id, impact: v.impact, help: v.help, items: v.nodes.map(n => ({ target: n.target, detail: n.failureSummary }))
      }))
    }
    const failing = Object.entries(report.accessibility).flatMap(([route, violations]) => violations.filter(v => ['serious', 'critical'].includes(v.impact)).map(v => route + '/' + v.id))
    assert(!failing.length, 'Accessibility violations: ' + failing.join(', '))
  })
  await runStep(6, async () => {
    const begin = Date.now()
    let nextLog = 60000
    do {
      await deviceCycle(report.cycles)
      await scenarioCycle(report.cycles)
      if (report.cycles % 3 === 0) {
        await navigate('map')
        await page.locator('#map-search').fill('control.light')
        await page.locator('button[data-feature-id="control.light"]').click()
        await page.locator('[data-testid=feature-detail]:visible').waitFor()
        await navigate('checks')
        await page.locator('select[data-feature-picker]').waitFor()
      }
      report.cycles++
      report.soakMs = Date.now() - begin
      assert.equal(runtimeFaultCount(), 0, 'Runtime or asset errors during continuous interaction')
      if (report.soakMs >= nextLog) {
        console.log('Long test: ' + Math.round(report.soakMs / 1000) + 's, ' + report.cycles + ' completed cycles')
        nextLog += 60000
      }
    } while (report.soakMs < minutes * 60000)
  })
  await runStep(7, async () => {
    assert.equal(runtimeFaultCount(), 0, 'Open the JSON report for runtime errors')
  })
  await runStep(8, async () => {
    assert.equal((await auditFingerprint(root)).sha256, report.workspaceSha256, 'Workspace inputs changed during verification')
    assert.equal(sha(await readFile(specFile)), report.map.sha256, 'Feature map changed during verification')
    assert.equal(sha(await readFile(modelFile)), report.modelSha256, 'Device model changed during verification')
    assert.equal(sha(await readFile(verifierFile)), report.verifierSha256, 'Verification script changed during verification')
    assert.equal(sha(await readFile(canvasVerifierFile)), report.canvasVerifierSha256, 'Canvas verification script changed during verification')
    if (report.distSha256) assert.equal(await distHash(), report.distSha256, 'Build changed during verification')
  })
  report.status = 'pass'
} catch (error) {
  report.status = 'fail'
  report.failure = error.message
  console.error(error.message)
  process.exitCode = 1
} finally {
  await browser?.close()
  if (server) await new Promise(done => server.close(done))
  report.finished = new Date().toISOString()
  report.elapsedMs = Date.now() - start
  await mkdir(dirname(reportPath), { recursive: true })
  await writeFile(reportPath, JSON.stringify(report, null, 2) + '\n')
  console.log('Report: ' + reportPath)
}
