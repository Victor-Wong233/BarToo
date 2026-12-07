import { projectSpec, developerLanguage, dt } from './developer-i18n.js'
import { installUiLanguage, ui, translateShell } from './shell-i18n.js'
import './studio.css'
import { createOperationMap } from './operation-map.js'
import { mountWireframe } from './wireframe.js'
import { mountMobileShare } from './mobile-share.js'
import { toOutline } from './outline.js'
import { flatten, operationRoot, findMapResults, statusNames, suggestions, readSaved, checkKey, readDiscussionQuestions } from './workbench.js'
import discussionRegister from '../docs/interaction-decisions.md?raw'

const $ = selector => document.querySelector(selector)
const titles = { device: ['设备模拟器', 'DEVICE STUDIO'], map: ['整机功能逻辑图', 'FUNCTION MAP'], wireframe: ['草图框架', 'WIREFRAME'], checks: ['验证台', 'VERIFICATION'] }
const specUrl = new URL(import.meta.env.BASE_URL + 'spec/features.json', document.baseURI)
const h = (tag, attrs = {}, ...children) => {
  const element = document.createElement(tag)
  for (const [name, value] of Object.entries(attrs)) {
    if (name.startsWith('on:')) element.addEventListener(name.slice(3), value)
    else if (value !== undefined) element.setAttribute(name, value)
  }
  element.append(...children)
  return element
}

translateShell()
try {
  const [result, { mountDevice }] = await Promise.all([
    fetch(specUrl, { cache: 'no-cache' }),
    import('./device/index.js')
  ])
  if (!result.ok) throw Error('HTTP ' + result.status)
  const loadedSpec = await result.json()
  installUiLanguage(loadedSpec)
  start(loadedSpec, mountDevice)
} catch (error) {
  $('#load-error').hidden = false
  console.error(error)
  translateShell()
  $('#load-error').textContent = ui('zoomFail')
}

function start(spec, mountDevice) {
  const mobileShare = mountMobileShare()
  const canonical = spec
  const canonicalFeatures = new Map(flatten(canonical).map(item => [item.id, item]))
  spec = projectSpec(canonical)
  let features = flatten(spec)
  let byId = new Map(features.map(f => [f.id, f]))
  const discussionQuestions = readDiscussionQuestions(discussionRegister)
  let displayedQuestionOwner
  let sources = new Map(spec.sources.map(s => [s.id, s]))
  let feature = byId.get('control.volume') ?? features[0]
  let draftFeature = null
  let section = 'device'
  let mapView
  let wireframe, wireframeRoute
  let saved
  try { saved = window.localStorage } catch { /* Private contexts may disable storage. */ }
  const draftsKey = 'bartoo.drafts.v1'
  const checksKey = 'bartoo.checks.v1'
  const drafts = readSaved(saved, draftsKey, []).filter(draft => byId.has(draft?.featureId) && typeof draft?.text === 'string')
  const checked = new Set(readSaved(saved, checksKey, []).filter(entry => typeof entry === 'string'))
  const write = (key, value) => {
    try { saved.setItem(key, JSON.stringify(value)); return true }
    catch { return false }
  }
  const picker = () => {
    const select = h('select', { 'data-feature-picker': '', 'aria-label': dt("选择验证功能", "Choose a feature"), 'on:change': e => selectFeature(e.target.value) })
    for (const group of spec.groups) {
      const options = group.features.map(f => h('option', { value: f.id }, f.title))
      select.append(h('optgroup', { label: group.title }, ...options))
    }
    select.value = feature.id
    return select
  }
  function downloadMap() {
    const url = URL.createObjectURL(new Blob([toOutline(spec, developerLanguage())], { type: 'text/x-opml;charset=utf-8' }))
    const link = h('a', { href: url, download: 'BarToo-' + spec.version + '.opml' })
    document.body.append(link); link.click(); link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  function selectFeature(id) {
    if (!byId.has(id)) return
    feature = byId.get(id)
    renderSelection()
    if (section === 'map') {
      mapView.setSelection(id)
      $('#map-detail').hidden = false
    }
    renderAdvice()
    if (section !== 'device') history.replaceState(null, '', '#' + section + '/' + encodeURIComponent(id))
  }

  function renderSelection() {
    if (section === 'map') renderMap()
    if (section === 'checks') renderChecks()
  }

  function renderDetail() {
    return h('article', { class: 'feature-detail', 'data-testid': 'feature-detail' },
      h('div', { class: 'detail-top' }, h('code', {}, feature.id), statusTag(feature)),
      h('h2', {}, feature.title), h('p', {}, feature.description),
      h('h3', {}, dt("验收条件", "Acceptance criteria")), h('ul', { class: 'criteria' }, ...feature.checks.map(rule => h('li', {}, rule))),
      h('h3', {}, dt("来源依据", "Sources")),
      h('div', { class: 'source-tags' }, ...feature.sourceIds.map(id => h('span', { title: sources.get(id)?.file ?? sources.get(id)?.decision ?? '' }, sources.get(id)?.title ?? id))),
      h('a', { class: 'action-link', href: '#checks/' + encodeURIComponent(feature.id) }, dt("进入此功能自查", "Check this feature")),
      h('a', { class: 'action-link', href: '#wireframe' + (feature.id.startsWith('module.') ? '/' + feature.id.slice(7).replace('photos','photo') : '') }, dt("在草图中走查", "Try in the wireframe")))
  }

  function statusTag(f) { return h('span', { class: 'chip ' + f.status }, developerLanguage() === 'zh-Hans' ? statusNames[f.status] : {documented:'Documented',proposed:'Prototype assumption',pending:'Pending review'}[f.status]) }

  function selectMapNode(id, nodeId) {
    if (id) selectFeature(id)
    else {
      $('#map-detail').hidden = true
      renderAdvice()
    }
    if (nodeId) history.replaceState(null, '', '#map/' + (id ?? '_') + '/' + encodeURIComponent(nodeId))
  }

  function renderMap() {
    if (!mapView) {
      const root = operationRoot(spec)
      const search = h('input', { id: 'map-search', type: 'search', placeholder: dt("搜索操作、反馈或功能编号", "Search actions, feedback or feature ID"), 'aria-label': dt("搜索功能导图", "Search operation map") })
      const results = h('div', { class: 'map-search-results', role: 'group', 'aria-label': dt("搜索结果", "Search results") })
      results.hidden = true
      const details = h('div', { id: 'map-detail', tabindex: '-1' })
      mapView = createOperationMap({ root, features, onSelect: selectMapNode })

      function clearSearch() {
        search.value = ''
        results.hidden = true
        results.replaceChildren()
      }
      function openResult(match) {
        clearSearch()
        if (!mapView.reveal(match.featureId, match.nodeId)) {
          selectFeature(match.featureId)
          details.focus()
        } else {
          selectMapNode(match.featureId, match.nodeId)
        }
      }
      search.addEventListener('input', () => {
        const query = search.value.trim()
        if (!query) { clearSearch(); return }
        const matches = findMapResults(root, features, query)
        const buttons = matches.map(match => h('button', {
          type: 'button', 'data-feature-id': match.featureId, 'on:click': () => openResult(match),
        }, h('strong', {}, match.label), h('small', {}, match.context)))
        results.replaceChildren(...(buttons.length ? buttons : [h('p', {}, dt("没有找到匹配的操作或功能。", "No matching actions or features."))]))
        results.hidden = false
      })
      search.addEventListener('keydown', event => {
        if (event.key === 'Escape') clearSearch()
        else if (event.key === 'Enter') results.querySelector('button')?.click()
      })
      $('#map-panel').replaceChildren(
        h('div', { class: 'map-toolbar' },
          h('div', { class: 'map-tools' }, search, h('button', {
            type: 'button', 'on:click': downloadMap, title: dt("导出整机操作路径、规则和验收条件（OPML）", "Export operation paths, rules and acceptance criteria (OPML)"),
          }, dt("导出导图", "Export map")))),
        results, mapView.element, details)
    }
    const details = $('#map-detail')
    details.replaceChildren(renderDetail())
  }

  function renderChecks() {
    const sourceFeature = canonicalFeatures.get(feature.id)
    const keyFor = rule => checkKey(sourceFeature, sourceFeature.checks[feature.checks.indexOf(rule)], canonical.behavior)
    const done = feature.checks.filter(rule => checked.has(keyFor(rule))).length
    const feedback = h('span', { role: 'status', class: 'status-text' })
    const progress = h('span', { class: 'stat', 'data-check-progress': '' }, done + ' / ' + feature.checks.length + dt(" 已记录", " recorded"))
    const rows = feature.checks.map((rule, i) => {
      const key = keyFor(rule)
      const input = h('input', { type: 'checkbox', 'data-check': i })
      input.checked = checked.has(key)
      input.addEventListener('change', () => {
        if (input.checked) checked.add(key)
        else checked.delete(key)
        const ok = write(checksKey, [...checked])
        const count = feature.checks.filter(item => checked.has(keyFor(item))).length
        progress.textContent = count + ' / ' + feature.checks.length + dt(" 已记录", " recorded")
        feedback.textContent = ok ? dt("已保存到本浏览器", "Saved in this browser") : dt("本次会话已记录，浏览器存储不可用", "Recorded in this session. Browser storage is unavailable.")
      })
      return h('label', { class: 'check-row' }, input, h('span', {}, rule))
    })
    $('#checks-panel').replaceChildren(h('div', { class: 'check-layout' },
      h('aside', { class: 'check-select' }, h('h2', {}, dt("选择验证项", "Choose a feature to verify")), picker(), h('p', {}, dt("按导图逐项复核，在当前浏览器记录结果。", "Review each condition and record the result in this browser.")), h('a', { href: '#map/' + encodeURIComponent(feature.id) }, dt("查看来源与规则", "View sources and rules"))),
      h('article', { class: 'check-body' }, h('div', { class: 'detail-top' }, h('code', {}, feature.id), statusTag(feature)),
        h('h2', {}, feature.title), h('p', {}, feature.description), progress, ...rows, feedback)))
  }

  function discussionFeature() {
    if (section === 'map' && $('#map-detail')?.hidden) return byId.get('review.map-canvas') ?? feature
    return feature
  }

  function renderAdvice() {
    const input = $('#change-input')
    const current = discussionFeature()
    const owner = draftFeature ?? current
    if (displayedQuestionOwner !== owner.id) {
      displayedQuestionOwner = owner.id
      showQuestions(owner)
    }
    $('#advice-context').textContent = owner.title
    const retarget = $('#retarget-draft')
    retarget.hidden = owner.id === current.id
    retarget.textContent = dt("改挂到「", "Assign to “") + current.title + dt('」','”')
    const choices = suggestions(input.value, owner, developerLanguage())
    $('[data-testid=advice]').replaceChildren(...choices.map(label => h('button', { type: 'button', class: 'advice-pill', 'on:click': () => {
      input.value = (input.value.trimEnd() + '\n' + label).trimStart().slice(0, input.maxLength)
      input.dispatchEvent(new Event('input')); input.focus()
    } }, label)))
  }

  function showQuestions(owner) {
    const panel = $('#decision-review')
    const questions = discussionQuestions.filter(q => q.featureIds.includes(owner.id)).map(q => developerLanguage() === 'en' && q.en ? {...q,...q.en} : q)
    panel.hidden = questions.length === 0
    panel.replaceChildren()
    if (panel.hidden) return
    panel.append(h('h3', {}, dt("待你确认", "Decisions for review")))
    for (const q of questions) {
      const addChoice = (label, chosen, other) => h('button', {type:'button', 'on:click':()=>{
        const input = $('#change-input')
        const line = value => q.id + ' ' + q.title + ' — ' + value
        const lines = input.value.split('\n').filter(entry=>entry!==line(other) && entry!==line(chosen))
        const next = [lines.join('\n').trimEnd(), line(chosen)].filter(Boolean).join('\n')
        if (next.length > input.maxLength) {
          $('#draft-feedback').textContent = dt("草稿字数已满，请先缩短文字再加入方案。", "Shorten the draft before adding a choice.")
          return
        }
        draftFeature = owner
        input.value = next
        input.dispatchEvent(new Event('input'))
        $('#draft-feedback').textContent = dt("已写入草稿，可修改后复制给项目讨论。", "Added to the draft. Edit and copy it to the project discussion.")
        input.focus()
      }},label)
      panel.append(h('details', {'data-discussion-question':q.id},
        h('summary', {}, q.id + '　' + q.title),
        h('p', {}, h('strong', {}, dt("当前草图　", "Current sketch: ")), q.current),
        h('p', {}, h('strong', {}, dt("建议　", "Suggestion: ")), q.recommended),
        h('p', {}, h('strong', {}, dt("另一种做法　", "Alternative: ")), q.alternative),
        h('div', {class:'decision-choices'},addChoice(dt("把建议写入草稿", "Add suggestion to draft"),q.recommended,q.alternative),
          addChoice(dt("把另一方案写入草稿", "Add alternative to draft"),q.alternative,q.recommended))))
    }
  }

  function showDrafts() {
    $('#draft-count').textContent = drafts.length
    $('#draft-list').replaceChildren(...drafts.map(d => h('li', {}, h('strong', {}, byId.get(d.featureId).title),
      h('span', {}, d.text), h('button', { type: 'button', 'on:click': () => {
        draftFeature = byId.get(d.featureId)
        $('#change-input').value = d.text
        if (section === 'device') selectFeature(d.featureId)
        else if(section==='wireframe')feature=byId.get(d.featureId)
        else location.hash = section + '/' + encodeURIComponent(d.featureId)
        $('#change-input').dispatchEvent(new Event('input')); $('#change-input').focus()
      } }, dt("继续编辑", "Continue editing")))))
  }

  $('#change-input').addEventListener('input', event => {
    draftFeature = event.target.value.trim() ? draftFeature ?? discussionFeature() : null
    $('#draft-feedback').textContent = ''
    $('#manual-copy').hidden = true
    renderAdvice()
  })
  $('#retarget-draft').addEventListener('click', () => {
    draftFeature = discussionFeature()
    $('#draft-feedback').textContent = dt("草稿已改挂到「", "Draft assigned to “") + draftFeature.title + dt('」','”')
    $('#manual-copy').hidden = true
    renderAdvice()
    $('#change-input').focus()
  })
  $('[data-testid=save-draft]').addEventListener('click', () => {
    const text = $('#change-input').value.trim()
    if (!text) { $('#draft-feedback').textContent = dt("请先写下修改内容", "Describe your change first"); return }
    const owner = draftFeature ?? discussionFeature()
    if (!drafts.some(d => d.featureId === owner.id && d.text === text)) drafts.unshift({ featureId: owner.id, text })
    const ok = write(draftsKey, drafts)
    $('#draft-feedback').textContent = ok ? dt("草稿已保存在本浏览器", "Draft saved in this browser") : dt("草稿仅在当前页面可用，请复制留存", "Draft available for this session. Copy it to keep a record.")
    showDrafts()
  })
  $('#copy-draft').addEventListener('click', async () => {
    const input = $('#change-input')
    if (!input.value.trim()) { $('#draft-feedback').textContent = dt("请先写下修改内容", "Describe your change first"); return }
    const owner = draftFeature ?? discussionFeature()
    const payload = '【BarToo · ' + owner.id + ' · ' + owner.title + '】\n' + input.value.trim()
    const manual = $('#manual-copy')
    manual.hidden = true
    try {
      await navigator.clipboard.writeText(payload)
      $('#draft-feedback').textContent = dt("已复制，可粘贴到项目对话", "Copied for the project discussion")
    } catch {
      manual.value = payload
      manual.hidden = false
      manual.focus()
      manual.select()
      $('#draft-feedback').textContent = dt("已选中功能和正文，可手动复制", "Feature and text selected for manual copying")
    }
  })

  function updateTitle() {
    const title = ui({device:'studio',map:'map',wireframe:'sketch',checks:'checks'}[section])
    $('#page-title').textContent = title
    document.title = 'BarToo · ' + title
  }
  window.addEventListener('bartoo:ui-language', updateTitle)
  function route() {
    const [raw, id, nodeId] = location.hash.slice(1).split('/')
    section = Object.hasOwn(titles, raw) ? raw : 'device'
    document.body.dataset.section = section
    mobileShare.setActive(section === 'device')
    if (id && byId.has(id)) feature = byId.get(id)
    for (const key of Object.keys(titles)) {
      $('#' + key + '-panel').hidden = key !== section
      const link = $('nav a[href="#' + key + '"]')
      if (key === section) link.setAttribute('aria-current', 'page')
      else link.removeAttribute('aria-current')
    }
    updateTitle()
    deviceView.setActive(section==='device')
    if(wireframe && (section!=='wireframe' || wireframeRoute!==id)){
      wireframe.destroy()
      wireframe=null
    }
    if(section==='wireframe' && !wireframe){
      wireframeRoute=id
      wireframe=mountWireframe($('#wireframe-panel'),{spec,deviceSpec:canonical,onContext:id=>{
        if(byId.has(id)){feature=byId.get(id);renderAdvice()}
      },onDiscuss:record=>{
        const owner=byId.get(record.featureId)
        if(!owner)return
        if(!drafts.some(d=>d.featureId===owner.id && d.text===record.text))drafts.unshift({featureId:owner.id,text:record.text})
        const persisted=write(draftsKey,drafts)
        showDrafts()
        $('#drafts').open=true
        if(!$('#change-input').value.trim()){
          draftFeature=owner
          $('#change-input').value=record.text
          renderAdvice()
        }
        $('#draft-feedback').textContent=persisted?dt("草图意见已加入此功能的修改草稿", "The wireframe note was added to this feature’s drafts"):dt("草图意见仅在当前页面可用，请复制留存", "Note available for this session. Copy it to keep a record.")
        $('#changes').scrollIntoView({block:'start'})
      }})
    }
    const firstMapVisit = section === 'map' && !mapView
    renderSelection()
    if (section === 'map') {
      const hasTarget = byId.has(id) || (id === '_' && nodeId)
      if (firstMapVisit || !hasTarget) mapView.showOverview()
      if (hasTarget) {
        if (!mapView.reveal(id, nodeId)) mapView.setSelection(id)
      }
      $('#map-detail').hidden = !byId.has(id)
    }
    renderAdvice()
  }

  $('#version').textContent = 'SPEC / ' + spec.version
  $('#changes').hidden = false
  // Test events in the page heading: a new user's first start, and Bluetooth
  // or USB audio (UAC) connecting and disconnecting, as the device sees them.
  const bench = $('#bench-events')
  function benchLabels(s) {
    if (!s || !bench) return
    for (const [kind, on, off] of [['bt', 'btUnlink', 'btLink'], ['uac', 'uacUnlink', 'uacLink']]) {
      const button = bench.querySelector('[data-bench=' + kind + ']'), connected = kind === 'bt' ? s.btConnected : s.usbReady
      const label = ui(connected ? on : off)
      if (button.textContent !== label) button.textContent = label
      button.dataset.connected = String(connected)
      button.disabled = !s.setupComplete
    }
  }
  const deviceView=mountDevice($('#device-host'), { spec:canonical, storageKey:'bartoo.device.profile.v1', onChange: benchLabels, onContext: context => {
    if (section === 'device' && byId.has(context?.featureId)) selectFeature(context.featureId)
  } })
  bench?.addEventListener('click', event => {
    const button = event.target.closest('[data-bench]')
    if (!button) return
    const kind = button.dataset.bench
    if (kind === 'newUser') deviceView.dispatch('newUser')
    else deviceView.dispatch('link', { kind, on: button.dataset.connected !== 'true' })
    benchLabels(deviceView.getState())
  })
  benchLabels(deviceView.getState())
  window.addEventListener('bartoo:ui-language', () => benchLabels(deviceView.getState()))
  if($('#device-host .bt-device')?.dataset.setupComplete==='false')feature=byId.get('nav.onboarding') ?? feature
  showDrafts()
  window.addEventListener('bartoo:ui-language', () => {
    const featureId = feature.id, draftId = draftFeature?.id
    spec = projectSpec(canonical)
    features = flatten(spec)
    byId = new Map(features.map(item => [item.id, item]))
    sources = new Map(spec.sources.map(item => [item.id, item]))
    feature = byId.get(featureId)
    draftFeature = draftId ? byId.get(draftId) : null
    displayedQuestionOwner = undefined
    const oldMap = section === 'map' ? mapView?.snapshot() : null
    mapView?.destroy()
    mapView = null
    wireframe?.destroy()
    wireframe = null
    showDrafts()
    route()
    if (oldMap) mapView.restore(oldMap)
  })
  window.addEventListener('hashchange', route)
  route()
}
