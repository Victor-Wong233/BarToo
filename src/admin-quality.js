import { t, adminLocale } from './admin-i18n.js'
import { el, button, link, note } from './admin-dom.js'

const scope = [
  [t('规范与图谱'), t('核对功能 ID、来源、操作路径、可配置行为归属和验收条件。')],
  [t('模型与工作台'), t('运行固定的设备模型、工作台、字库和规范工具测试。')],
  [t('点阵资源'), t('解码设备 BIN 的中文字形，核对界面 WOFF2 的文件头、长度与摘要。')]
]
const fieldItems = [
  ['review.hardware', t('样机显示、校时与唤醒')],
  ['review.integration', t('蓝牙、USB 与 App 联调')],
  ['review.thresholds', t('手势、数值与边界')]
]
const bindings = {matched:t('当前工作区指纹一致'), stale:t('证据已过期'), partial:t('历史报告仅绑定部分输入')}
const results = {pass:t('通过'), fail:t('失败'), 'not-run':t('未执行')}
function dateText(date) { return new Date(date).toLocaleString(adminLocale(), {hour12:false}) }
function section(title, ...children) {
  return el('section', {class:'adm-panel'}, el('h2', {}, title), ...children)
}
function labeledItem(name, detail) { return el('li', {}, el('strong', {}, name + '　'), detail) }

export function mountQuality(root, {baseUrl = '/__spec-admin/audit', spec, readOnly = false} = {}) {
  const endpoint = new URL(baseUrl, window.location.href)
  if (endpoint.pathname.endsWith('/')) endpoint.pathname += 'audit'
  else if (endpoint.pathname.endsWith('/__spec-admin')) endpoint.pathname += '/audit'
  const controller = new AbortController()
  const heading = el('p', {'role':'status','aria-live':'polite','data-testid':'admin-audit-state'})
  const run = button(t('运行快速自审'), () => load('POST'), 'adm-primary')
  run.dataset.testid = 'admin-audit-run'
  const refresh = button(t('刷新证据'), () => load('GET'))
  const copy = button(t('复制自审报告'), () => copyReport())
  const output = el('div'), browserOutput = el('div'), copyMessage = el('div', {'role':'status'})
  let snapshot, busy = false

  function paintReport() {
    output.replaceChildren()
    const report = snapshot?.report
    if (!report) return
    const stamp = el('details', {}, el('summary', {}, t('报告标识与 SHA-256')),
      el('p', {}, t('报告 ID　'), el('code', {}, report.id)),
      el('p', {}, t('规范　'), el('code', {}, report.specSha256 || t('未读取'))),
      el('p', {}, t('工作区　'), el('code', {}, report.fingerprint)))
    output.append(el('h3', {}, t('最近一次快速自审')), note(dateText(report.finished) + ' · ' +
      (report.version ?? t('规范版本未读取')) + ' · ' + report.fileCount + t(' 个输入文件')),
      el('ul', {}, report.checks.map(check => labeledItem(results[check.status] + ' · ' + t(check.name), adminLocale()==='en' ? check.detailEn ?? check.detail : check.detail))), stamp)
  }

  function paintBrowser() {
    const evidence = snapshot?.browser
    browserOutput.replaceChildren()
    if (!evidence) {
      browserOutput.append(note(snapshot?.local ? t('本机尚未找到浏览器候选报告。') : t('本机开发服务可读取最近的浏览器候选报告。')))
      return
    }
    const mode = evidence.mode === 'timed' ? t('持续交互长测') : t('单轮浏览器检查')
    browserOutput.append(el('p', {}, el('strong', {}, results[evidence.status] + ' · ' + bindings[evidence.binding])),
      note(dateText(evidence.finished) + ' · ' + mode + ' · ' + (evidence.cycles ?? 0) + t(' 轮 · ') +
        Math.round((evidence.duration ?? 0) / 1000) + t(' 秒持续交互')),
      ...(evidence.failure ? [el('p', {}, t('失败原因　') + evidence.failure)] : []),
      el('details', {}, el('summary', {}, t('查看报告路径与步骤')), el('p', {}, el('code', {}, evidence.path)),
        el('ul', {}, evidence.steps.map(step => el('li', {}, (results[step.status] || step.status) + ' · ' + step.name)))))
  }

  const byId = new Map((spec?.groups || []).flatMap(group => group.features).map(feature => [feature.id, feature]))
  const fieldList = el('ul', {}, fieldItems.map(([id, fallback]) => {
    const feature = byId.get(id)
    return el('li', {}, link(feature?.title || fallback, '../#checks/' + id), feature?.checks?.length
      ? el('ul', {}, feature.checks.map(text => el('li', {}, text))) : null)
  }))
  root.replaceChildren(
    section(t('本机快速自审'), el('ul', {}, scope.map(([name, detail]) => labeledItem(name, detail))),
      el('div', {class:'adm-tools'}, run, refresh, copy), heading, copyMessage, output),
    section(t('浏览器候选验收'), browserOutput, note(t('发布前在项目中运行 npm run verify:release。这里读取最近报告的执行结果和工作区指纹。'))),
    section(t('现场验收与产品确认'), note(t('从以下功能打开验收条件，记录样机型号、固件、观察结果及对应证据。')), fieldList))

  async function copyReport() {
    if (!snapshot?.report) return
    const text = JSON.stringify({sourceStatus:snapshot.stale ? 'stale' : 'matched', currentSha256:snapshot.fingerprint,
      quickAudit:snapshot.report, browser:snapshot.browser, separateEvidence:fieldItems.map(([id])=>id)}, null, 2)
    try {
      await navigator.clipboard.writeText(text)
      if (!controller.signal.aborted) copyMessage.textContent = t('已复制报告与证据状态。')
    } catch {
      if (controller.signal.aborted) return
      const field = el('textarea', {readonly:true, 'aria-label':t('待复制报告'), rows:6})
      field.value = text
      copyMessage.replaceChildren(note(t('请复制已选中的报告。')), field)
      field.select()
    }
  }

  async function load(method) {
    if (busy || controller.signal.aborted) return
    if (readOnly || !import.meta.env.DEV) {
      run.disabled = refresh.disabled = copy.disabled = true
      heading.textContent = t('静态查阅模式。通过本机开发服务打开此页即可运行自审。')
      paintBrowser()
      return
    }
    busy = true
    run.disabled = refresh.disabled = copy.disabled = true
    copyMessage.replaceChildren()
    heading.textContent = method === 'POST' ? t('正在校验规范、运行测试并核对资源…') : t('正在读取本机证据…')
    try {
      const response = await fetch(endpoint, {method, signal:controller.signal, cache:'no-store', ...(method === 'POST'
        ? {headers:{'content-type':'application/json'}, body:'{}'} : {})})
      if (response.status === 404 || !response.headers.get('content-type')?.includes('application/json')) {
        snapshot = null
        heading.textContent = t('静态查阅模式。通过本机开发服务打开此页即可运行自审。')
      } else {
        const value = await response.json()
        if (!response.ok || !value.local) throw new Error(value.error || t('无法读取自审服务'))
        snapshot = value
        if (value.running) heading.textContent = t('本机自审正在运行。完成后可刷新证据。')
        else if (!value.report) heading.textContent = t('尚无本机自审报告。')
        else heading.textContent = (value.stale ? t('报告已过期，请重新运行。') : t('当前工作区指纹一致。')) +
          t('上次快速自审') + results[value.report.status] + '。'
      }
    } catch (error) {
      if (controller.signal.aborted) return
      snapshot = null
      heading.textContent = t('读取失败。') + error.message + t('。可刷新重试。')
    } finally {
      if (!controller.signal.aborted) {
        busy = false
        refresh.disabled = false
        run.disabled = !snapshot?.local || snapshot.running
        copy.disabled = !snapshot?.report
        paintReport()
        paintBrowser()
      }
    }
  }
  void load('GET')
  return () => controller.abort()
}
