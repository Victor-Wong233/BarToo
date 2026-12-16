import { t, setupAdminLanguage } from './admin-i18n.js'
import { projectSpec } from './developer-i18n.js'
import './admin.css'
import { adminCatalog } from './admin-catalog.js'
import { el, button, field, link, note } from './admin-dom.js'
import { session, refresh, effectiveSpec, isStale, featuresOf, observeDraft } from './admin-session.js'
import { ruleView, parameters, featureView, featureLinks, panel, sourcesView, statuses } from './admin-editors.js'
import { sourceRegistration, featureRegistration, pathRegistration } from './admin-register.js'
import { operationRoot } from './workbench.js'
import { changesView } from './admin-changes.js'
import { mountQuality } from './admin-quality.js'
import { lcdPreview } from './admin-preview.js'
import { hardwareIcon } from './device/index.js'
import { pixelText, textWidth } from './device/lcd-text.js'
import { air, lcdThemes, metrics, airSpace } from './device/lcd-theme.js'
import { modules } from './device/model.js'

setupAdminLanguage()
const nav=document.querySelector('#admin-nav'), main=document.querySelector('#admin-main')
document.querySelector('.skip').addEventListener('click',event=>{
  event.preventDefault()
  main.focus()
  main.scrollIntoView({block:'start'})
})
const areas = [
  ['overview',t('规范总览')],['foundations',t('设计基础')],['components',t('公共组件')],['feedback',t('操作与反馈')],
  ['resources',t('图标与资源')],['pages',t('设备页面')],['layout',t('布局与交互图谱')],['changes',t('变更中心')],['quality',t('质量自审')]
]
const directory=[['catalog',t('规范目录')],['features',t('功能节点')],['sources',t('来源依据')]]
const glyphs = {
  overview:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  foundations:'M3 19h18 M5 16l5-12 5 12 M7 12h6 M16 12h5m-2-3v8',
  components:'M3 4h18v7H3z M3 15h7v6H3z M14 15h7v6h-7z',
  feedback:'M2 12h4l2-7 4 14 3-11 2 4h5',resources:'M3 6h7l2 2h9v12H3z',
  pages:'M3 4h18v14H3z M8 21h8',layout:'M3 8h6v6H3z M15 2h6v5h-6z M15 16h6v5h-6z M9 11h3V5h3 M12 11v7h3',
  changes:'M5 4v14 M5 14c9 0 12-3 12-10 M3 19h4v3H3z M15 2h4v3h-4z',
  quality:'M12 2l8 4v6c0 4-5 8-8 10-3-2-8-6-8-10V6z M8 12l3 3 5-7',
  catalog:'M3 4h7l2 2 2-2h7v15h-7l-2 2-2-2H3z M12 6v15',features:'M8 5h13 M8 12h13 M8 19h13 M3 5h1 M3 12h1 M3 19h1',
  sources:'M5 2h10l4 4v16H5z M14 2v5h5 M8 11h8 M8 15h8'
}
function symbol(name) {
  const ns='http://www.w3.org/2000/svg'
  const icon=document.createElementNS(ns,'svg')
  for (const [key,value] of Object.entries({viewBox:'0 0 24 24',width:'17',height:'17','aria-hidden':'true',fill:'none',stroke:'currentColor','stroke-width':'1.65','stroke-linejoin':'round','stroke-linecap':'round'})) icon.setAttribute(key,value)
  const path=document.createElementNS(ns,'path')
  path.setAttribute('d',glyphs[name])
  icon.append(path)
  return icon
}
let cleanups=[], busy=false
const previews=new Map()
function current() {
  const [area='overview',key='']=location.hash.slice(1).split('/')
  return {area:area||'overview',key}
}
function navigation() {
  const {area}=current()
  const active=({feature:'features',rule:'catalog'})[area] ?? area
  const navLink=([id,title])=>el('a',{href:'#'+id,'aria-current':active===id?'page':undefined},symbol(id),el('span',{},title),
    id==='changes' && session.draft ? el('small',{},session.draft.entries.length) : null)
  nav.replaceChildren(el('div',{class:'adm-nav-label'},t('工作区')),...areas.map(navLink),
    el('div',{class:'adm-nav-label'},t('项目索引')),...directory.map(navLink),
    el('div',{class:'adm-env'},el('i',{'aria-hidden':'true',class:session.writable?'online':''}),
      session.writable?t('本地可编辑'):t('静态只读'),el('small',{},'v'+session.live.version)))
}
function afterSave() {
  navigation()
  for (const [node,previous] of previews) {
    previous.dispose()
    const view=lcdPreview(effectiveSpec(),node.dataset.previewSlot)
    previews.set(node,view)
    node.replaceChildren(view.node)
  }
}
function afterRegistration() {
  session.notice=t('已登记到草稿，请在变更中心核对并预演。')
  render()
}
function screenPanel(spec,key='clock') {
  const view=lcdPreview(effectiveSpec(),key), node=el('div',{'data-preview-slot':key},view.node)
  previews.set(node,view)
  return node
}
const lookup=id=>adminCatalog.find(rule=>rule.id===id)
function cards(ids=adminCatalog.map(item=>item.id)) {
  return el('div',{class:'adm-cards'},ids.map(id=>{
    const rule=lookup(id)
    return el('a',{class:'adm-card',href:'#rule/'+id},el('div',{},el('strong',{},rule.title),el('span',{'aria-hidden':'true'},'↗')),el('p',{},rule.summary))
  }))
}
function stats(spec) {
  const all=featuresOf(spec)
  const items=[[t('规范分类'),adminCatalog.length,'#catalog'],[t('功能节点'),all.length,'#features'],[t('验收条件'),all.reduce((sum,f)=>sum+f.checks.length,0),'../#checks'],[t('来源依据'),spec.sources.length,'#sources']]
  return el('div',{class:'adm-stats'},items.map(([title,value,href])=>el('a',{href},el('b',{},value),el('span',{},title))))
}
function searchable(placeholder,rows) {
  const search=el('input',{type:'search','aria-label':placeholder,placeholder})
  const list=el('div',{class:'adm-list'})
  function filter() {
    const words=search.value.toLowerCase().trim().split(/\s+/)
    const found=rows.filter(r=>words.every(w=>r.search.toLowerCase().includes(w)))
    list.replaceChildren(...found.map(r=>el('a',{href:r.href,class:'adm-item'},
      el('div',{},el('strong',{},r.title),r.desc?el('p',{},r.desc):null),el('small',{},r.tag))))
    if (!found.length) list.append(note(t('没有找到匹配项。')))
  }
  search.addEventListener('input',filter)
  filter()
  return el('div',{class:'adm-index'},search,list)
}
function catalog(spec) {
  return searchable(t('搜索分类、关键词或功能 ID'),adminCatalog.map(r=>({title:r.title,desc:r.summary,href:'#rule/'+r.id,
    search:[r.id,r.title,r.summary,...r.aliases,...r.featureIds,...r.featureIds.map(id=>featuresOf(spec).find(f=>f.id===id)?.title)].join(' '),tag:r.group})))
}
// Read from the same variables the simulator uses. LCD pixels, CSS pixels
// and the physical ruler must never be substituted for one another.
function visualScale() {
  const style=getComputedStyle(document.documentElement)
  const token=key=>style.getPropertyValue('--'+key).trim()
  function row(title,values) {
    return el('section',{},el('h3',{},t(title)),el('div',{class:'adm-chips'},values.map(([key,value])=>{
      const patch=el('i',{'aria-hidden':true})
      patch.style.backgroundColor=value
      return el('div',{},patch,el('span',{},key),el('code',{},value.toUpperCase()))
    })))
  }
  const space=el('div',{class:'adm-scale'},[1,2,3,4,5,6].map(i=>{
    const size=token('space-'+i), bar=el('i',{'aria-hidden':true})
    bar.style.width=size
    return el('span',{},bar,size)
  }))
  return panel(t('视觉规范'),
    el('div',{class:'adm-visual'},
      row('模拟器界面',['page','panel','raised','line','ink','muted','accent','mint','danger'].map(k=>[k,token(k)])),
      row('设备屏幕 · 留白',Object.entries({...air,...Object.fromEntries(['text','muted','selection','accent'].map(k=>[k,lcdThemes.air[k]]))})),
      el('section',{},el('h3',{},t('界面间距')),space),
      el('section',{},el('h3',{},t('字体与文字')),el('div',{class:'adm-type'},['xs','sm','base','title'].map(k=>{
        const sample=el('span',{},'Aa 08 · '+token('text-'+k))
        sample.style.fontSize=token('text-'+k)
        return sample
      }))),
      el('section',{},el('h3',{},t('屏幕组件尺寸')),el('div',{class:'adm-scale'},[
        [t('触控目标'),metrics.minTarget],[t('顶栏高度'),metrics.panelHeader],[t('行内边距'),metrics.textInset],[t('圆角半径'),airSpace.r]
      ].map(([label,n])=>el('span',{},label,el('code',{},n+' px')))))
    ))
}
function sampler(spec) {
  const input=el('input',{value:t('BarToo  音量 32'),maxLength:120,'aria-label':t('字模样本内容')})
  const output=el('div',{class:'adm-sample'}), metrics=el('output')
  function paint() {
    const value=input.value
    // pixelText escapes labels, builds integer paths and uses the actual device BIN.
    output.innerHTML='<svg aria-hidden="true" viewBox="0 0 160 22" width="320" height="44" shape-rendering="crispEdges">'+
      pixelText(2,16,value,spec.behavior.appearance?.text ?? '#f6f0d9',{maxWidth:156})+'</svg>'
    metrics.textContent=t('字宽 ')+textWidth(value)+t(' px · 可用 156 px')
  }
  input.addEventListener('input',paint)
  paint()
  return panel(t('BarToo Pixel 点阵字样'),field(t('试排文字'),input),output,metrics)
}
function iconGallery() {
  const types=[
    ['previous',t('上一首'),'control.previous'], ['next',t('下一首'),'control.next'],
    ['eq','EQ','settings.sound'], ['source',t('切换音源'),'control.source'],
    ['volumePress',t('音量旋钮'),'control.volume'], ['lightPress',t('灯光旋钮'),'control.light']
  ]
  return panel(t('实体控件图标'),el('div',{class:'adm-icon-grid'},types.map(([id,title,to])=>{
    const glyph=el('span',{'aria-hidden':'true'})
    glyph.innerHTML=hardwareIcon(id)
    return el('a',{href:'#feature/'+to},glyph,title)
  })))
}
function pages(spec,key) {
  const selected=Object.hasOwn(modules,key)?key:'clock'
  const id='module.'+(selected==='photo'?'photos':selected)
  const f=featuresOf(spec).find(item=>item.id===id)
  return [el('div',{class:'adm-tabs'},Object.entries(modules).map(([k,title])=>el('a',{href:'#pages/'+k,
    'aria-current':selected===k?'page':undefined},t(title)))),el('div',{class:'adm-split'},screenPanel(spec,selected),
      panel(f.title,el('p',{},f.description),el('h3',{},t('验收条件')),el('ul',{},f.checks.map(c=>el('li',{},c))),link(t('管理此功能 →'),'#feature/'+id))),
    cards(['localization','states','device-data'])]
}
function layout(spec) {
  const node=(n)=>n.children?.length ? el('details',{},el('summary',{},n.label),el('div',{class:'adm-tree-branch'},n.children.map(node)),
    n.featureId?link(t('查看功能'),'#feature/'+n.featureId):null) : link(n.label,'#feature/'+n.featureId)
  return [cards(['layout','spatial-atlas','input-focus']),el('div',{class:'adm-split'},screenPanel(spec),
    panel(t('整机操作路径'),link(t('打开可拖动导图 ↗'),'../#map'),el('div',{class:'adm-tree'},operationRoot(spec).children.map(node)))),
    pathRegistration(spec,afterRegistration)]
}
function overview(spec) {
  const pending=featuresOf(spec).filter(f=>f.status==='pending')
  const index = el('div',{class:'adm-directory'},...[t('核心规范'),t('工程扩展')].map(group=>
    el('section',{},el('h3',{},group),el('div',{},adminCatalog.filter(r=>r.group===group).map(r=>link(r.title,'#rule/'+r.id))))))
  return [stats(spec),el('div',{class:'adm-split'},
    el('div',{class:'adm-stack'},panel(t('规范目录'),index,link(t('搜索全部规范 →'),'#catalog')),
      panel(t('待确认的功能'),featureLinks(spec,pending.map(f=>f.id)))),
    el('div',{class:'adm-stack'},panel(t('设备屏显'),screenPanel(spec)),panel(t('近期工作'),el('div',{class:'adm-list'},
      el('a',{href:'#changes',class:'adm-item'},el('strong',{},t('候选变更')),el('small',{},(session.draft?.entries.length ?? 0)+t(' 项草稿 →'))),
      el('a',{href:'#quality',class:'adm-item'},el('strong',{},t('检查规范与实现')),el('small',{},t('质量自审 →'))),
      el('a',{href:'#sources',class:'adm-item'},el('strong',{},t('参考图与项目决定')),el('small',{},t('来源索引 →')))))))]
}
async function run(action,message) {
  if (busy) return
  busy=true
  main.inert=true
  try { await action();session.notice=message }
  catch(error) {session.notice=error.message}
  finally {busy=false;main.inert=false;render()}
}
function render() {
  for (const cleanup of cleanups) cleanup?.()
  cleanups=[]
  for (const view of previews.values()) view.dispose()
  previews.clear()
  navigation()
  main.replaceChildren()
  const {area,key}=current()
  const canonical=effectiveSpec()
  const spec=projectSpec(canonical), all=featuresOf(spec)
  let title=[...areas,...directory].find(([id])=>id===area)?.[1], sub='', content=[]
  const rule=lookup(key), f=all.find(item=>item.id===key)
  if (area==='rule' && rule) {
    title=rule.title;sub=rule.summary
    content=ruleView(spec,rule,afterSave,canonical.standardTexts?.[rule.id] ?? '')
    if (key==='typography') content.splice(1,0,sampler(spec))
    if (key==='color') content.splice(2,0,screenPanel(spec))
    if (['color','layout','components'].includes(key)) content.splice(1,0,visualScale())
    if (key==='icons') content.splice(1,0,iconGallery())
  } else if (area==='feature' && f) {
    title=f.title;sub=f.id+'　/　'+statuses[f.status];content=featureView(spec,f,afterSave,featuresOf(canonical).find(item=>item.id===f.id))
  } else if (area==='catalog') content=[catalog(spec)]
  else if (area==='features') content=[featureRegistration(spec,afterRegistration),searchable(t('搜索功能、规则或来源'),all.map(f=>({title:f.title,desc:f.description,href:'#feature/'+f.id,
    search:[f.id,f.title,f.description,statuses[f.status],...f.sourceIds].join(' '),tag:statuses[f.status]})))]
  else if (area==='sources') content=[link(t('打开参考图对照页 ↗'),'../reference/','adm-inline-link'),sourceRegistration(afterRegistration),...sourcesView(spec,afterSave,canonical.sources)]
  else if (area==='foundations') content=[cards(['typography','color','layout','motion']),visualScale(),sampler(spec),parameters(spec,['appearance'],afterSave),screenPanel(spec)]
  else if (area==='components') content=[cards(['components','states','input-focus']),el('div',{class:'adm-split'},screenPanel(spec,'settings'),
    panel(t('组件对应功能'),featureLinks(spec,lookup('components').featureIds),note(t('在预览中轻点打开选项，使用上滑、长按与返回检查各层列表。'))))]
  else if (area==='feedback') content=[cards(['feedback','input-focus','motion']),el('div',{class:'adm-split'},screenPanel(spec),
    panel(t('旋钮、实体键与屏幕反馈'),featureLinks(spec,['control.volume','control.light','control.previous','control.next','control.source','control.power','overlay.feedback']))),
    parameters(spec,['overlayMs','powerHoldMs','model.detentsPerTurn','model.volumeMax','model.volumeStep','model.lightStep'],afterSave)]
  else if (area==='resources') content=[iconGallery(),cards(['icons','assets','device-data']),panel(t('素材来源'),link(t('查阅参考图与功能引用 →'),'#sources')),
    panel(t('设备字库'),el('div',{class:'adm-tools'},link(t('设备点阵 BIN'),'../fonts/bartoo-lcd-12.bin'),link(t('桌面 WOFF2'),'../fonts/bartoo-pixel.woff2'),link('SIL OFL 1.1','../fonts/OFL.txt'),link('LCD 12 px · OFL','../fonts/OFL-lcd-12.txt')))]
  else if (area==='pages') content=pages(spec,key)
  else if (area==='layout') content=layout(spec)
  else if (area==='changes') content=[changesView({render,run})]
  else if (area==='quality') {
    const target=el('div',{class:'adm-stack'})
    cleanups.push(mountQuality(target,{spec:projectSpec(session.live.spec),readOnly:!session.writable}))
    content=[target]
  } else if (area==='overview') content=overview(spec)
  else {title=t('未找到此项目');content=[link(t('浏览规范目录'),'#catalog')]}
  document.title=title+t(' · BarToo 规范后台')
  main.append(el('div',{class:'adm-breadcrumb'},link(t('BarToo 规范后台'),'#overview'),el('span',{'aria-hidden':'true'},'/'),
    area==='rule'?link(t('规范目录'),'#catalog'):area==='feature'?link(t('功能节点'),'#features'):el('span',{},t('工作区'))),
    el('div',{class:'adm-heading'},el('div',{},el('h1',{},title),sub?note(sub):null),
      el('span',{class:'adm-version'},'SPEC　'+session.live.version)))
  if (!session.writable) main.append(note(t('静态只读 · 可查阅本次构建的规范和页面样本。')))
  if (isStale()) main.append(el('div',{class:'adm-alert',role:'status'},t('草稿基线已更新。请在变更中心核对差异。 '),link(t('查看草稿'),'#changes')))
  else if (session.draft && area!=='changes') main.append(el('div',{class:'adm-draft'},t('正在预览本浏览器的候选草稿。 '),link(t('查看变更'),'#changes')))
  if (session.notice) main.append(el('p',{class:'adm-alert',role:'status'},session.notice))
  main.append(...content.filter(Boolean))
}
try {
  await refresh(true)
  render()
  observeDraft(()=>{
    if (busy) return
    session.notice=t('另一标签页已更新规范草稿。')
    render()
  })
  window.addEventListener('hashchange',()=>{session.notice='';render();window.scrollTo(0,0);main.focus({preventScroll:true})})
  if (import.meta.hot) import.meta.hot.on('bartoo:spec-updated',async()=>{
    if (busy) return
    try {await refresh();session.notice=t('工作区规范已更新。');render()} catch (error) {session.notice=error.message;render()}
  })
} catch (error) {main.replaceChildren(el('p',{role:'alert'},t('后台读取失败。')+error.message))}
