import { t, adminLocale } from './admin-i18n.js'
import { el, button, field, link, note, markdown } from './admin-dom.js'
import { adminCatalog } from './admin-catalog.js'
import { session, stage, isStale, featuresOf } from './admin-session.js'
import { translateField } from './developer-i18n.js'
import { statusNames } from './workbench.js'

export const panel = (title,...nodes) => el('section',{class:'adm-panel'},el('h2',{},title),...nodes)
export const statuses = Object.fromEntries(Object.entries(statusNames).map(([id,label])=>[id,t(label)]))
export const sourceNote = () => adminLocale()==='en' ? note('Edit canonical text in Simplified Chinese. After saving changes, update the corresponding English entry in src/developer.en.json.') : null
export function featureLinks(spec, ids) {
  const list=featuresOf(spec)
  return el('div',{class:'adm-tags'},ids.map(id=>link(list.find(f=>f.id===id)?.title ?? id,'#feature/'+id)))
}
const names={accent:t('强调色'),text:t('主文字'),muted:t('次级文字'),selection:t('选中行底色'),wrapModules:t('模块循环'),volumeStep:t('VOL 每格步长'),
  lightStep:t('LIGHT 每格步长'),detentsPerTurn:t('旋钮每圈格数'),volumeMax:t('音量最大档位'),
  rangeMin:t('灯带最小亮度'),rangeMax:t('灯带最大亮度'),photoIntervalMs:t('照片轮播间隔（ms）'),
  powerHoldMs:t('电源长按阈值（ms）'),overlayMs:t('浮层时长（ms）'),soundPresets:t('声音预设'),'lyrics-enabled':t('含歌词配置的模块顺序'),basic:t('基础配置的模块顺序')}
export const parameterGroups = {color:['appearance'],feedback:['overlayMs'],motion:['overlayMs','powerHoldMs','model.photoIntervalMs'],
  'input-focus':['powerHoldMs','model.detentsPerTurn','model.volumeMax','model.volumeStep','model.lightStep'],states:['model.wrapModules'],localization:['moduleOrder'],
  'device-data':['model','soundPresets'],components:['soundPresets']}
export function editor(action,onSave,label=t('加入变更草稿')) {
  const feedback=el('span',{role:'status',class:'adm-form-message'})
  const submit=el('button',{type:'submit','data-stage':'',class:'adm-primary',disabled:!session.writable || isStale()},label)
  const form=el('form',{class:'adm-form','on:submit':e=>{
    e.preventDefault()
    try {
      const result=action()
      for (const op of Array.isArray(result) ? result : [result]) stage(op)
      feedback.textContent = session.draft ? t('已暂存，可前往变更中心预演。') : t('与当前规范一致。')
      onSave()
    } catch (error) {feedback.textContent=error.message}
  }})
  const actions=el('div',{class:'adm-tools'},submit,feedback,link(t('查看变更 →'),'#changes'))
  return {form,actions}
}
export function parameters(spec,paths,onSave) {
  const rows=[]
  function add(path) {
    const value=path.split('.').reduce((obj,k)=>obj?.[k],spec.behavior)
    if (value===undefined) return
    if (value && typeof value==='object' && !Array.isArray(value)) {
      Object.keys(value).forEach(key=>add(path+'.'+key))
      return
    }
    const key=path.split('.').at(-1)
    const input = typeof value === 'boolean'
      ? el('select',{},el('option',{value:'true'},t('开启')),el('option',{value:'false'},t('关闭')))
      : Array.isArray(value) ? el('textarea',{rows:2,required:true})
      : el('input',{type:typeof value==='number'?'number':path.startsWith('appearance.')?'color':'text',required:true})
    input.value= Array.isArray(value) ? value.join('\n') : String(value)
    if (typeof value==='number' && !['rangeMin','rangeMax'].includes(key)) input.min='1'
    input.dataset.param=path
    input.disabled=!session.writable || isStale()
    const hex=path.startsWith('appearance.') ? el('output',{class:'adm-mono'},value) : null
    if (hex) input.addEventListener('input',()=>{hex.textContent=input.value})
    const row=field(names[key] ?? key,el('div',{class:'adm-input'},input,hex))
    rows.push({row,path,read:()=>typeof value==='boolean'?input.value==='true':typeof value==='number'?Number(input.value):
      Array.isArray(value)?input.value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean):input.value})
  }
  paths.forEach(add)
  if (!rows.length) return null
  const {form,actions}=editor(()=>rows.map(row=>({op:'set-behavior',path:'behavior.'+row.path,value:row.read()})),onSave,t('暂存参数'))
  form.append(el('div',{class:'adm-fields'},rows.map(row=>row.row)),actions)
  return panel(t('设备参数'),form)
}
export function ruleView(spec,entry,onSave,source) {
  const value=spec.standardTexts?.[entry.id] ?? ''
  const text=el('textarea',{rows:10,'data-standard-body':'',required:true,disabled:!session.writable || isStale(),lang:'zh-Hans'},source)
  const reading=markdown(value || t('当前版本尚未登记此分类正文。'))
  const {form,actions}=editor(()=>{
    if (!text.value.trim()) throw new Error(t('请填写规范正文。'))
    return {op:'set-standard',id:entry.id,value:text.value}
  },()=>{
    reading.replaceChildren(...markdown(translateField('standard.'+entry.id,text.value)).childNodes)
    onSave()
  })
  form.append(...[sourceNote(),field(t('规范正文（Markdown）'),text),actions].filter(Boolean))
  return [panel(t('规范正文'),reading,el('details',{class:'adm-editor'},el('summary',{},t('编辑规范正文')),form)),
    parameters(spec,parameterGroups[entry.id] ?? [],onSave),
    panel(t('关联功能'),featureLinks(spec,entry.featureIds),el('h3',{},t('实施位置')),el('ul',{class:'adm-paths'},entry.consumers.map(p=>el('li',{},el('code',{},p)))),
      el('h3',{},t('验证命令')),el('div',{class:'adm-commands'},entry.commands.map(c=>el('code',{},c)))),
    panel(t('依据与使用说明'),el('details',{},el('summary',{},entry.document.title),el('p',{class:'adm-mono'},entry.document.path),markdown(entry.document.body)))]
}
export function featureView(spec,f,onSave,source) {
  const title=el('input',{value:source.title,required:true,lang:'zh-Hans'})
  const description=el('textarea',{rows:4,required:true,lang:'zh-Hans'},source.description)
  const checks=el('textarea',{rows:Math.min(12,source.checks.length*2),required:true,lang:'zh-Hans'},source.checks.join('\n'))
  const status=el('select',{},Object.entries(statuses).map(([value,text])=>el('option',{value,selected:f.status===value},text)))
  const sources=spec.sources.map(s=>({s,input:el('input',{type:'checkbox',checked:f.sourceIds.includes(s.id)})}))
  const {form,actions}=editor(()=>({op:'set-feature',id:f.id,changes:{title:title.value.trim(),description:description.value.trim(),
    status:status.value,sourceIds:sources.filter(({input})=>input.checked).map(({s})=>s.id),checks:checks.value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)}}),onSave)
  form.append(el('fieldset',{disabled:!session.writable || isStale()},field(t('名称'),title),field(t('依据状态'),status),field(t('功能规则'),description),
    field(t('验收条件（每行一项）'),checks),el('details',{},el('summary',{},t('关联来源（')+f.sourceIds.length+'）'),
    sources.map(({s,input})=>el('label',{class:'adm-check'},input,s.title)))),actions)
  return [panel(t('功能与验收条件'),el('div',{class:'adm-tools'},link(t('在整机导图定位 ↗'),'../#map/'+f.id),link(t('打开功能验证 ↗'),'../#checks/'+f.id)),
    el('p',{},f.description),el('ul',{},f.checks.map(check=>el('li',{},check))),sourceNote(),form), panel(t('关联规范'),el('div',{class:'adm-tags'},adminCatalog.filter(e=>e.featureIds.includes(f.id)).map(e=>link(e.title,'#rule/'+e.id))))]
}
export function sourcesView(spec,onSave,canonicalSources) {
  return spec.sources.map(source=>{
    const refs=featuresOf(spec).filter(f=>f.sourceIds.includes(source.id)).map(f=>f.id)
    const content=[el('p',{class:'adm-mono'},source.id)]
    if (source.file) {
      const dimensions=source.mediaType==='application/pdf' ? source.pages+t(' 页') : source.size
      content.push(el('p',{},source.file+' · '+dimensions),el('code',{},source.sha256))
    }
    else {
      const original=canonicalSources.find(item=>item.id===source.id)
      const title=el('input',{value:original.title,required:true,lang:'zh-Hans'})
      const decision=el('textarea',{rows:3,required:true,lang:'zh-Hans'},original.decision)
      const {form,actions}=editor(()=>({op:'set-source',id:source.id,changes:{title:title.value.trim(),decision:decision.value.trim()}}),onSave)
      form.append(el('fieldset',{disabled:!session.writable || isStale()},field(t('来源名称'),title),field(t('决定内容'),decision)),actions)
      content.push(el('p',{},source.decision),...([sourceNote(),form].filter(Boolean)))
    }
    content.push(featureLinks(spec,refs))
    return el('details',{class:'adm-panel'},el('summary',{},source.title),...content)
  })
}
