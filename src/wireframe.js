import { dt, developerLanguage } from './developer-i18n.js'
import { shellMessages } from './shell-words.js'
import { localizeDevice } from './device/device-words.js'
import './wireframe.css'
import { mountDevice } from './device/index.js'
import { isClockWheel } from './device/clock-wheel.js'
import { DeviceModel, menu, modules, moduleKeys, regions, scenarios, albums, albumList, installedFaces, works, gridPages, popupPages, localeList, faceList, pixelDurations, effects, lightColors, lightSpeeds, borderNames, photoThemes, photoOrders, dateFormats, eqOptions, settingsPanel, settingsFeature, deckOf } from './device/model.js'
import { flatten, operationRoot } from './workbench.js'

const prefix = 'bartoo.wireframe.v1.'
const notePrefix = prefix + 'note.'
const temporary = new Set(['rules','now','lastTouch','photoAt','pixelAt','pixelLists','pixelSpectrum','lyricAt','overlay','knobTarget','powerStarted','event'])
const moduleFeature = key => 'module.' + (key === 'photo' ? 'photos' : key)
const regionNames = () => ({screen:dt("整屏", "Entire screen"),header:dt("顶栏", "Header"),content:dt("内容区", "Content"),back:dt("返回", "Back"),feedback:dt("屏幕反馈", "Screen feedback"),muted:dt("常驻静音标识", "Persistent mute marker"),power:dt("待机进度", "Standby progress"),settings:dt("设置入口", "Settings entry"),next:dt("下一页", "Next page"),previous:dt("上一页", "Previous page")})
const regionName = id => regionNames()[id] || id
const scenarioKeys = {desk:'desk',bluetooth:'pairing',empty:'empty',night:'night','no-metadata':'noMetadata'}
const scenarioName = key => shellMessages[developerLanguage()][scenarioKeys[key]] ?? key
const profileName = key => shellMessages[developerLanguage()][key === 'basic' ? 'basic' : 'withLyrics']
const formatDate = time => new Date(time).toLocaleString(developerLanguage(), {hour12:false})
function el(tag, attrs, ...children) {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(attrs ?? {})) {
    if (value !== undefined && value !== null && value !== false) node.setAttribute(key, value === true ? '' : value)
  }
  node.append(...children.flat().filter(value => value !== null && value !== undefined))
  return node
}
function action(name, run, attrs = {}) {
  const node = el('button', {type:'button', ...attrs}, name)
  node.addEventListener('click', run)
  return node
}
const field = (label, control) => {
  control.setAttribute('aria-label', label)
  return el('label', {class:'wf-field'}, el('span', {}, label), control)
}
const link = (name, href) => el('a', {href}, name)
const option = (value, name) => el('option', {value}, name)

function pathsOf(root) {
  const byFeature = new Map()
  function walk(node, parents) {
    const path = [...parents, node.label]
    if (node.featureId) {
      if (!byFeature.has(node.featureId)) byFeature.set(node.featureId, [])
      byFeature.get(node.featureId).push({id:node.id, path:path.join(' › ')})
    }
    for (const child of node.children ?? []) walk(child, path)
  }
  walk(root, [])
  return byFeature
}

function readJson(storage, key) {
  try { return JSON.parse(storage?.getItem(key) ?? 'null') } catch { return null }
}
function writeJson(storage, key, value) {
  try { storage.setItem(key, JSON.stringify(value)); return true } catch { return false }
}

function saveProgress(storage, version, state) {
  const stable = Object.fromEntries(Object.entries(state).filter(([key]) => !temporary.has(key)))
  return writeJson(storage, prefix + 'progress', {version, volumeMax:state.rules.model?.volumeMax ?? 16, state:stable})
}
function loadProgress(storage, spec) {
  const saved = readJson(storage, prefix + 'progress')
  const state = saved?.state
  // Only these reviewed revisions can share stored device state. 0.4.0 rebuilt
  // the menus (settings carousel, inline values), so 0.3.x progress starts fresh.
  // 1.4.0 only renumbered the same state format to the release line.
  const compatibleMenuVersions = ['0.4.0', '1.4.0', '1.5.0']
  const currentRevision = compatibleMenuVersions.indexOf(spec.version)
  const savedRevision = compatibleMenuVersions.indexOf(saved?.version)
  const sameStateFormat = saved?.version === spec.version || (savedRevision >= 0 && savedRevision <= currentRevision)
  if (!state || !sameStateFormat || !Object.hasOwn(modules, state.module) ||
    !Object.hasOwn(regions,state.region) || !Object.hasOwn(scenarios,state.scenario) || !Array.isArray(state.stack) || state.stack.length > 32 ||
    !state.stack.every(layer => typeof layer?.page === 'string' && Number.isInteger(layer.cursor) && layer.cursor >= 0) ||
    typeof state.setupComplete !== 'boolean' || typeof state.locale !== 'string') return
  const base = new DeviceModel(Date.now(), spec).state
  // Old sketches stored volume as a percentage, white at 7 and flash at 3.
  // Preserve the selection by meaning when resuming an existing sketch.
  const max=base.rules.model?.volumeMax ?? 16
  if (saved.volumeMax == null) {
    if (state.lightColor===7) state.lightColor=9
    const newMode=[0,1,3,2,5,4,6,7,8]
    for (const key of ['lightMode','lightEffect']) state[key]=newMode[state[key]]
  }
  const previousMax=saved.volumeMax ?? 100
  if (!Number.isFinite(state.volume) || !Number.isFinite(previousMax) || previousMax<=0) return
  state.volume=Math.max(0,Math.min(max,Math.round(state.volume/previousMax*max)))
  // Two-source snapshots predate the five playlists. Preserve unrelated settings.
  if(state.work?.length===2 && [0,1].includes(state.category)){
    state.category=0
    state.work=base.work.slice()
    state.singleWork=false
  }
  function matches(value, initial) {
    if (initial === null) return value === null || Number.isFinite(value)
    if (Array.isArray(initial)) return Array.isArray(value) && (!initial.length || value.every(item => matches(item, initial[0])))
    if (typeof initial === 'object') return value && Object.keys(initial).every(key => matches(value[key], initial[key]))
    if (typeof initial === 'number') return Number.isFinite(value)
    return typeof value === typeof initial
  }
  if (Object.entries(base).some(([key, initial]) => !temporary.has(key) && !matches(state[key], initial))) return
  const index = (value, count) => Number.isSafeInteger(value) && value >= 0 && value < count
  const view = {...base,...state,rules:base.rules}
  if (!localeList(view).some(l=>l.id===view.locale) || installedFaces(view)[view.clockFace]?.id!==view.faceId ||
      !moduleKeys(view).includes(view.module) || !index(view.album,albums.length) || !index(view.browseAlbum,albums.length) ||
      !(index(view.photoIndex,albumList(view).length) || view.photoIndex===0 && !albumList(view).length) || !index(view.category,works.length) ||
      view.work.length!==works.length || !view.work.every((val,i)=>index(val,Math.max(1,works[i].length))) || !index(view.pixelDuration,pixelDurations.length)) return
  // Use the model's row sets to validate preferences and every saved breadcrumb.
  // Some submenus read the owning timer or parent page while calculating their rows.
  function rowsAt(stack) { return menu({...view,stack})?.rows ?? [] }
  try {
    if (!index(view.lightColor,lightColors.length)) return
    const counts = {lightMode:effects.length+1, lightEffect:effects.length+1, lightSpeed:lightSpeeds.length,
      preset:eqOptions(view).length, lyricTheme:rowsAt([{page:'themes',cursor:0}]).length, pixelBorder:borderNames.length,
      photoTheme:photoThemes.length, photoOrder:photoOrders.length, dateFormat:dateFormats.length}
    for (const [key,count] of Object.entries(counts)) if (!index(view[key],count)) return
    if (!index(view.settingsCursor,settingsPanel(view).length)) return
    if (!view.stack.every((layer,i) => {
      const page = layer.page
      const rows = rowsAt(view.stack.slice(0,i+1))
      return rows.length ? index(layer.cursor,rows.length) : (page==='photoGrid' || isClockWheel(page)) && layer.cursor===0
    })) return
    if (!view.setupComplete && view.stack.at(-1)?.page!=='setupLanguage') return
  } catch { return }
  return Object.fromEntries(Object.keys(base).filter(key => !temporary.has(key)).map(key => [key,view[key]]))
}

function screenContext(state, spec, featureById) {
  const row = menu(state)
  const page = state.setupComplete === false ? 'setupLanguage' : row?.page || state.module
  let featureId = moduleFeature(state.module)
  if (page === 'setupLanguage') featureId = 'nav.onboarding'
  else if (page === 'language') featureId = 'settings.language'
  else if (settingsFeature(state)) featureId = settingsFeature(state)
  const templateId = deckOf(state) ? 'fullscreen' : state.overlay || state.standby || state.screenOff ? 'feedback'
    : popupPages.has(page) ? 'popup' : gridPages.has(page) ? 'grid' : isClockWheel(page) ? 'fullscreen' : row || page === 'setupLanguage' ? 'list' : 'fullscreen'
  return {page, title:page === 'setupLanguage' ? dt("首启语言", "First-run language") : localizeDevice(row?.title || modules[state.module],developerLanguage()),locale:state.locale,deviceRegion:state.region,scenario:state.scenario,
    featureId:featureById.has(featureId) ? featureId : moduleFeature(state.module), templateId, version:spec.version}
}

function regionFeature(region, current, state, byId) {
  if (region === 'back' && byId.has('nav.touch')) return 'nav.touch'
  if (region === 'muted') return 'control.volume'
  if (region === 'power') return 'control.power'
  if (region === 'feedback') {
    const id = ['volume','light'].includes(state.overlay?.kind) ? 'control.' + state.overlay.kind : 'overlay.feedback'
    if (byId.has(id)) return id
  }
  return current.featureId
}

function screenRegions(svg, width, height, labels) {
  const rows = [{id:'screen', name:dt("整屏", "Entire screen"), x:0, y:0, w:width, h:height}]
  const seen = new Set(['screen'])
  for (const node of svg?.querySelectorAll('[data-sketch-region],[data-screen-back],[data-screen-command],[data-action-row]') ?? []) {
    const id = node.hasAttribute('data-status-muted') ? 'muted' : node.hasAttribute('data-power-progress') ? 'power' :
      node.hasAttribute('data-screen-back') ? 'back' : node.dataset.screenCommand ||
      (node.hasAttribute('data-action-row') ? 'row-' + node.dataset.actionRow : node.dataset.sketchRegion)
    if (!id || seen.has(id)) continue
    const bounds = node.getBBox()
    const x = Math.max(0,Math.floor(bounds.x)), y = Math.max(0,Math.floor(bounds.y))
    const w = Math.min(width-x,Math.ceil(bounds.x + bounds.width)-x), h = Math.min(height-y,Math.ceil(bounds.y + bounds.height)-y)
    if (w < 1 || h < 1) continue
    seen.add(id)
    const i = Number(node.dataset.actionRow)
    const name = id.startsWith('row-') ? dt("第 ", "Row ") + (i+1) + dt(" 项", " ") + (labels?.[i] ? ' · ' + labels[i] : '') : regionName(id)
    rows.push({id,name,x,y,w,h})
  }
  return rows.sort((a,b) => b.w*b.h - a.w*a.h)
}

function formatted(record) {
  return [dt("BarToo 草图意见 · 规范 ", "BarToo wireframe note · spec ") + record.version, record.pageTitle + ' / ' + record.regionName,
    dt("页面 ", "Page ") + record.page + dt(" · 区域 ", " · Region ") + record.regionId + dt(" · 标准框 ", " · Template ") + record.templateId,
    record.locale ? dt("语言 ", "Language ")+record.locale+dt(" · 功能配置 ", " · Profile ")+profileName(record.deviceRegion)+dt(" · 场景 ", " · Scenario ")+scenarioName(record.scenario) : '',
    record.bounds ? dt("原生像素位置 (", "Native pixel position (")+record.bounds.x+', '+record.bounds.y+') · '+record.bounds.w+' × '+record.bounds.h : '',
    dt("功能 ", "Feature ") + record.featureId + (record.nodeId ? dt(" · 导图路径 ", " · Map path ") + record.nodeId : ''),
    record.path || '', record.text].filter(Boolean).join('\n')
}

export function mountWireframe(root, {spec, deviceSpec = spec, onDiscuss, onContext} = {}) {
  const featureList = flatten(spec)
  const featureById = new Map(featureList.map(item => [item.id,item]))
  const paths = pathsOf(operationRoot(spec))
  const layout = spec.behavior.wireframeLayout
  const {width, height} = spec.behavior.screen
  let storage
  try { storage = window.localStorage } catch { /* The review can run without storage. */ }
  const notes = new Map()
  try {
    for (const key of Object.keys(storage)) {
      if (!key.startsWith(notePrefix)) continue
      const record = readJson(storage,key)
      if (record?.id && typeof record.text === 'string' && typeof record.featureId === 'string') notes.set(record.id, record)
    }
  } catch { /* In-memory notes are kept for this session. */ }
  const firstState = loadProgress(storage,spec)
  const status = el('p', {class:'wf-status',role:'status'})
  const currentLabel = el('output', {class:'wf-current','data-wf-page':''})
  const start = el('select', {'data-wf-start':''}, option('', dt("选择页面或场景", "Choose a page or scenario")),
    el('optgroup', {label:dt("从页面开始", "Start from page")}, Object.entries(modules).map(([k,v]) => option('page/'+k, localizeDevice(v,developerLanguage())))),
    el('optgroup', {label:dt("模拟场景", "Simulated scenario")}, Object.entries(scenarios).filter(([k])=>k !== 'first-boot').map(([k])=>option('scene/'+k,scenarioName(k)))))
  const deviceRoot = el('div',{class:'wf-device'})
  const markRoot = el('section',{class:'wf-mark',hidden:true,'aria-label':dt("画框标注", "Annotate regions")})
  const templateRoot = el('details',{class:'wf-reference'},el('summary',{},dt("标准框与采用页面", "Templates and pages")))
  const notesRoot = el('div',{class:'wf-notes'})
  let active, context, device, frozen, selected, markMode = false, disposed = false, captureObserver
  let draft = readJson(storage,prefix+'draft')
  const resumeDraft = el('div',{class:'wf-resume'})
  const noteText = el('textarea',{rows:3,maxlength:3000,placeholder:dt("写明要改哪里，以及操作后期望看到什么。", "Describe the change and the feedback you expect."),'aria-label':dt("草图修改意见", "Wireframe notes"),'data-wf-text':''})
  const featureInput = el('select',{'aria-label':dt("关联功能", "Linked feature"),'data-wf-feature':''},
    featureList.map(f=>option(f.id,f.title+' · '+f.id)))
  const pathInput = el('select',{'aria-label':dt("导图路径", "Map path"),'data-wf-path':''})
  const tryButton = action(dt("试操作", "Try controls"),()=>mode(false),{'data-wf-try':'','aria-pressed':'true'})
  const markButton = action(dt("标注画框", "Annotate region"),()=>mode(true),{'data-wf-mark':'','aria-pressed':'false'})
  const defaultLanguage = localeList({rules:spec.behavior})[0].label
  const startHint = el('span',{class:'wf-muted',id:'wf-start-help'},dt("未选语言时，从此处开始会以 ", "Starting here before setup uses ")+defaultLanguage+dt(" 试用，仅影响草图。", " in the sketch only."))
  const begin = action(dt("从此处开始", "Start here"),()=>beginAt(start.value),{'data-wf-go':'','aria-describedby':'wf-start-help'})
  const restart = action(dt("重走首启", "Restart first run"),()=>{
    mode(false); device.restartOnboarding()
    status.textContent = dt("已回到草图的首次语言选择。", "Returned to first-run language selection in the sketch.")
  }, {'data-wf-restart':''})
  root.replaceChildren(el('div',{class:'wf-workspace'},
    el('div',{class:'wf-toolbar'},el('div',{class:'wf-modes','aria-label':dt("草图模式", "Wireframe mode")},tryButton,markButton),
      el('div',{class:'wf-start-tools'},field(dt("走查起点", "Walkthrough start"),start),begin,restart,startHint)),
    el('div',{class:'wf-page-line'},el('strong',{},dt("当前草图", "Current wireframe")),currentLabel),
    deviceRoot,markRoot,resumeDraft,templateRoot,el('section',{class:'wf-ledger'},el('h2',{},dt("草图意见", "Wireframe notes")),notesRoot),status))
  function updateState(state) {
    if (disposed) return
    active=state
    startHint.hidden=state.setupComplete
    if (state.setupComplete) begin.removeAttribute('aria-describedby')
    else begin.setAttribute('aria-describedby',startHint.id)
    const next = screenContext(state,spec,featureById)
    if (!markMode && (!context || next.page !== context.page || next.templateId !== context.templateId || next.title !== context.title)) {
      context=next
      onContext?.(context.featureId)
      currentLabel.textContent=context.title+' · '+width+' × '+height
      currentLabel.dataset.wfPage=context.page
      showTemplates()
    }
    saveProgress(storage,spec.version,state)
  }
  device=mountDevice(deviceRoot,{spec:deviceSpec,wireframe:true,storageKey:prefix+'device',initialState:firstState,onChange:updateState})
  updateState(device.getState())
  function beginAt(target) {
    const [kind,key] = target.split('/')
    if (!key) { status.textContent=dt("先选择要走查的页面或场景。", "Choose a page or scenario first."); return }
    mode(false)
    if (kind === 'page') {
      if (!moduleKeys(active).includes(key)) {
        status.textContent=dt("此功能配置没有该页面，可在设备控件中切换功能配置。", "This page is unavailable in the selected profile. Change the capability profile in device controls."); return
      }
      device.jumpTo(key)
    } else {
      if (!active.setupComplete) device.jumpTo('clock')
      device.dispatch('scenario',key)
    }
    updateState(device.getState())
    status.textContent=dt("已进入", "Opened ")+(modules[key] ? localizeDevice(modules[key],developerLanguage()) : scenarioName(key))+dt('。','.')
  }
  function showTemplates() {
    templateRoot.replaceChildren(el('summary',{},dt("标准框与采用页面", "Templates and pages")))
    if (!layout?.templates) { templateRoot.append(el('p',{},dt("此版本未登记标准框。", "This version has no registered templates."))); return }
    templateRoot.append(el('p',{},dt("可视区 ", "Viewport ")+width+' × '+height+dt(" px，顶栏 ", " px, header ")+layout.headerHeight+dt(" px。列表行高 ", " px. List row ")+layout.rowHeight+
      dt(" px，行距 ", " px, row gap ")+layout.rowGap+dt(' px。',' px.')),el('div',{class:'wf-templates'},layout.templates.map(t=>
      el('section',{'data-wf-template':t.id,'data-wf-current':String(t.id===context?.templateId)},
        el('h3',{},t.title+(t.id===context?.templateId?dt(" · 当前", " · current"):'')),
        el('p',{},t.featureIds.map(id=>featureById.get(id)?.title || id).join(dt('、',', '))),
        action(dt("试用此框", "Try template"),()=>tryTemplate(t),{'data-wf-template-try':t.id,'aria-label':dt("试用", "Try ")+t.title+dt("标准框", " template")})))),
      link(dt("查看标准框规范", "Review template rules"),'./specs/#feature/hardware.wireframe'))
  }
  function tryTemplate(template) {
    mode(false)
    // Popups: the photo overlay; lists: the face list, opened from the watch face sheet.
    device.jumpTo(['grid','popup'].includes(template.id)?'photo':'clock')
    if (['list','popup','grid'].includes(template.id)) device.dispatch('gesture','tap')
    // The photo popup's first key opens albums; the first album shows the grid.
    if (template.id==='grid') { device.dispatch('select',0); device.dispatch('select',0) }
    // A list: the watch face sheet's first key opens the face list.
    if (template.id==='list') device.dispatch('select',0)
    if (template.id==='feedback') {
      const range=spec.behavior.model
      const step=range.volumeStep || 1
      device.dispatch('volume',device.getState().volume>=(range.volumeMax ?? 16) ? -step : step)
    }
    updateState(device.getState())
    status.textContent=dt("已试用", "Opened template: ")+template.title+dt('。','.')
    deviceRoot.querySelector('[data-touch=zoom]')?.focus({preventScroll:true})
    currentLabel.scrollIntoView({block:'start'})
  }
  function pathOwner() {
    return paths.has(featureInput.value) ? featureInput.value : frozen?.context.featureId || 'hardware.wireframe'
  }
  function paintPaths(preferred) {
    const owner=pathOwner(), options=paths.get(owner) ?? []
    pathInput.replaceChildren(...(options.length ? options.map(node=>option(node.id,(owner===featureInput.value?'':dt("沿当前草图 · ", "Current wireframe · "))+node.path)) : [option('',dt("该功能尚未登记操作路径", "No operation path registered for this feature."))]))
    if (options.some(node=>node.id===preferred)) pathInput.value=preferred
  }
  function candidate() {
    const base=frozen?.context
    if (!base || !selected) return null
    const nodeFeatureId=pathOwner()
    const choice=(paths.get(nodeFeatureId) ?? []).find(node=>node.id===pathInput.value)
    return {version:base.version,page:base.page,pageTitle:base.pageTitle || base.title,templateId:base.templateId,
      locale:base.locale,deviceRegion:base.deviceRegion,scenario:base.scenario,bounds:{x:selected.x,y:selected.y,w:selected.w,h:selected.h},
      regionId:selected.id,regionName:selected.name,featureId:featureInput.value,nodeFeatureId,nodeId:choice?.id??'',path:choice?.path??'',text:noteText.value.trim()}
  }
  function keepDraft() {
    const data=candidate()
    if (data?.text) {draft=data;writeJson(storage,prefix+'draft',data)}
    else clearDraft()
  }
  function clearDraft() {draft=null;try {storage?.removeItem(prefix+'draft')} catch {}}
  featureInput.addEventListener('change',()=>{paintPaths();keepDraft()})
  pathInput.addEventListener('change',keepDraft)
  noteText.addEventListener('input',keepDraft)
  function capture() {
    const surface=deviceRoot.querySelector('[data-testid=device-screen]')
    const source=surface.querySelector('canvas')
    const canvas=el('canvas',{width,height,'aria-hidden':'true'})
    const ctx=canvas.getContext('2d')
    ctx.imageSmoothingEnabled=false
    if (source.width && source.height) ctx.drawImage(source,0,0,width,height)
    const state=device.getState(), info=screenContext(state,spec,featureById)
    return {context:info,state,canvas,regions:screenRegions(surface.querySelector('svg'),width,height,menu(state)?.rows)}
  }
  function chooseRegion(region, saved) {
    if (!saved && noteText.value.trim() && selected && region.id!==selected.id) {
      markRoot.querySelector('[data-wf-region-select]').value=selected.id
      status.textContent=dt("已有意见绑定当前画框。保存或清空文字后可选择其他区域。", "This region has a note. Save or clear it before choosing another region.")
      return
    }
    selected=region
    for(const btn of markRoot.querySelectorAll('[data-wf-region]')) btn.setAttribute('aria-pressed',String(btn.dataset.wfRegion===region.id))
    const regionPicker=markRoot.querySelector('[data-wf-region-select]')
    if(regionPicker)regionPicker.value=region.id
    featureInput.value=saved?.featureId ?? regionFeature(region.id, frozen.context, frozen.state, featureById)
    paintPaths(saved?.nodeId)
    keepDraft()
  }
  function paintMark(saved) {
    const surface=el('div',{class:'wf-capture','data-wf-surface':''},frozen.canvas)
    surface.style.aspectRatio=width+'/'+height
    const showRegions=el('select',{'data-wf-region-select':'','aria-label':dt("标注区域", "Annotation region")},
      frozen.regions.map(r=>option(r.id,r.name)))
    for(const r of frozen.regions) {
      const b=action(r.name,()=>chooseRegion(r),{'aria-label':dt("标注 ", "Annotate ")+r.name,'data-wf-region':r.id,class:'wf-hotspot'})
      Object.assign(b.style,{left:r.x/width*100+'%',top:r.y/height*100+'%',width:r.w/width*100+'%',height:r.h/height*100+'%'})
      surface.append(b)
    }
    showRegions.addEventListener('change',()=>chooseRegion(frozen.regions.find(r=>r.id===showRegions.value)))
    noteText.value=saved?.text ?? ''
    markRoot.replaceChildren(el('div',{class:'wf-frozen'},el('h2',{},dt("标注 ", "Annotate ")+frozen.context.title),surface,field(dt("画框区域", "Screen region"),showRegions)),
      el('div',{class:'wf-note-form'},field(dt("关联功能", "Linked feature"),featureInput),field(dt("导图路径", "Map path"),pathInput),field(dt("修改意见", "Change request"),noteText),
        action(dt("保存草图意见", "Save wireframe note"),saveNote,{'data-wf-save':''})))
    captureObserver?.disconnect()
    const fit = () => {
      const dpr = window.devicePixelRatio || 1
      const room = surface.parentElement.clientWidth - 2
      const factor = Math.max(1, Math.min(3, Math.floor(room*dpr/width)))
      surface.style.width=width*factor/dpr+'px'
      surface.style.height=height*factor/dpr+'px'
      surface.style.boxSizing='content-box'
    }
    captureObserver = new ResizeObserver(fit)
    captureObserver.observe(surface.parentElement);fit()
    chooseRegion(frozen.regions.find(r=>r.id===saved?.regionId) ?? frozen.regions[0], saved)
  }
  function mode(mark, saved = null) {
    if (!mark && !markMode) return
    if (mark && markMode && !saved) return
    if (mark) {
      if (!markMode) frozen=capture()
      if (!saved && draft?.text) {
        if (draft.page===frozen.context.page && draft.version===spec.version &&
          frozen.regions.some(r=>r.id===draft.regionId)) saved=draft
        else {
          frozen=null
          status.textContent=dt("还有一条属于其他画框的意见。请先保存该意见，或清除未保存文字。", "A different region has an unfinished note. Save or clear it first.")
          showPending();return
        }
      }
      markMode=true
      markRoot.hidden=false
      deviceRoot.inert=true;deviceRoot.hidden=true
      paintMark(saved)
    } else {
      keepDraft()
      markMode=false;markRoot.hidden=true
      captureObserver?.disconnect()
      deviceRoot.inert=false;deviceRoot.hidden=false;frozen=null;selected=null
      updateState(device.getState())
    }
    tryButton.setAttribute('aria-pressed',String(!markMode));markButton.setAttribute('aria-pressed',String(markMode))
    showPending()
  }
  function savePending(data) {
    if (!data?.text) {status.textContent=dt("请填写修改意见。", "Write a change request first.");noteText.focus();return}
    const item={...data,id:crypto.randomUUID(),time:Date.now()}
    notes.set(item.id,item)
    const stored=writeJson(storage,notePrefix+item.id,item)
    noteText.value='';clearDraft()
    mode(false);showNotes();showPending()
    status.textContent=stored?dt("意见已保存在本浏览器。", "Note saved in this browser."):dt("当前浏览器无法持久保存，请复制意见。", "Browser storage is unavailable. Copy your note to keep it.")
  }
  function saveNote() {savePending(candidate())}
  function showPending() {
    resumeDraft.replaceChildren()
    resumeDraft.hidden = markMode || !draft?.text
    if (resumeDraft.hidden) return
    resumeDraft.append(el('strong',{},dt("未保存意见 · ", "Unsaved note · ")+draft.pageTitle+' / '+draft.regionName),
      el('p',{},draft.text),action(dt("保存这条意见", "Save this note"),()=>savePending(draft)),action(dt("清除未保存文字", "Clear unsaved text"),()=>{clearDraft();showPending()}))
  }
  async function copy(item) {
    const text=formatted(item)
    try { await navigator.clipboard.writeText(text);status.textContent=dt("已复制草图意见，可粘贴到项目项目讨论。", "Wireframe note copied for the project discussion.") }
    catch {
      const box=el('textarea',{readonly:true,rows:4,'aria-label':dt("待复制草图意见", "Wireframe note to copy")});box.value=text;status.replaceChildren(dt("请复制已选中的内容。", "Copy the selected text."),box);box.select()
    }
  }
  function showNotes() {
    const sorted=[...notes.values()].sort((a,b)=>b.time-a.time)
    notesRoot.replaceChildren(...(sorted.length ? sorted.map(item=>{
      const mapHref='#map/'+encodeURIComponent(item.nodeFeatureId || item.featureId)+(item.nodeId ? '/'+encodeURIComponent(item.nodeId) : '')
      const openEditor=action(dt("修改意见", "Change request"),()=>{
        const edit=el('textarea',{rows:3,maxlength:3000,'aria-label':dt("修改已存意见", "Edit saved note")});edit.value=item.text
        const tools=el('div',{class:'wf-note-edit'},edit,action(dt("保存修改", "Save changes"),()=>{
          if(!edit.value.trim()){edit.focus();return}
          const next={...item,text:edit.value.trim(),time:Date.now()}
          notes.set(item.id,next);const stored=writeJson(storage,notePrefix+next.id,next)
          showNotes();status.textContent=stored?dt("意见已更新。", "Note updated."):dt("仅保存在当前会话。", "Saved in this session only.")
        }),action(dt("取消", "Cancel"),showNotes))
        card.replaceChildren(el('h3',{},item.pageTitle+' / '+item.regionName),tools);edit.focus()
      })
      const card=el('article',{'data-wf-note':item.id},el('h3',{},item.pageTitle+' / '+item.regionName),
        el('p',{},item.text),el('small',{},'v'+item.version+' · '+formatDate(item.time)+(item.version!==spec.version?dt(" · 旧版草图", " · earlier wireframe"):'')),
        el('div',{class:'wf-note-links'},link(dt("查看导图", "View map"),mapHref),link(dt("查看验收", "View criteria"),'#checks/'+encodeURIComponent(item.featureId)),openEditor,
          action(dt("复制到项目讨论", "Copy to discussion"),()=>copy(item),{'data-wf-copy-note':''}),onDiscuss?action(dt("带入修改讨论", "Add to change discussion"),()=>onDiscuss({...item,text:formatted(item)})):null))
      return card
    }) : [el('p',{class:'wf-muted'},dt("选中画框并保存后，意见会按页面、区域和导图路径列在这里。", "Select a region and save a note to see it here with its page and map path."))]))
  }
  showNotes()
  const startKey=location.hash.split('/')[1]
  const reloaded=performance.getEntriesByType('navigation')[0]?.type==='reload'
  if(Object.hasOwn(modules,startKey) && !(reloaded && firstState?.module===startKey)) beginAt('page/'+startKey)
  showPending()
  const persist=()=>{if(!disposed)saveProgress(storage,spec.version,device.getState())}
  window.addEventListener('pagehide',persist)
  return {destroy(){persist();disposed=true;captureObserver?.disconnect();window.removeEventListener('pagehide',persist);device.destroy();root.replaceChildren()}}
}
