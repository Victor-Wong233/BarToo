import { t } from './admin-i18n.js'
import { el, field, link } from './admin-dom.js'
import { editor, sourceNote } from './admin-editors.js'
import { session, featuresOf, effectiveSpec, isStale } from './admin-session.js'
import { operationRoot } from './workbench.js'

const input = (hint,attrs={})=>el('input',{required:true,placeholder:hint,...attrs})
const identifier = hint=>input(hint,{pattern:'[a-z][a-z0-9]*([.-][a-z0-9]+)*',title:t('小写字母开头，可包含数字、短横线与点')})
const options=items=>items.map(([value,title])=>el('option',{value},title))
function formBox(title,fields,build,onSave) {
  const {form,actions}=editor(build,onSave,t('加入变更草稿'))
  const hint=sourceNote()
  if (hint) form.append(hint)
  form.append(el('fieldset',{disabled:!session.writable || isStale()},fields),actions)
  return el('details',{class:'adm-panel'},el('summary',{},title),form)
}
export function sourceRegistration(onSave) {
  const id=identifier(t('例如 product-review-20261126')), name=input(t('例如 VOL 静音行为确认'))
  const decision=el('textarea',{required:true,rows:3})
  return formBox(t('登记项目决定'),[field(t('来源 ID'),id),field(t('来源名称'),name),field(t('决定内容'),decision)],()=>{
    if (effectiveSpec().sources.some(s=>s.id===id.value)) throw new Error(t('来源 ID 已存在，可在来源索引编辑。'))
    return {op:'add-source',source:{id:id.value,title:name.value.trim(),decision:decision.value.trim()}}
  },onSave)
}
export function featureRegistration(spec,onSave) {
  const group=el('select',{},options(spec.groups.map(g=>[g.id,g.title])))
  const id=identifier(t('例如 control.example')), name=input(t('功能名称'))
  const description=el('textarea',{required:true,rows:3})
  const checks=el('textarea',{required:true,rows:3})
  const source=el('select',{},options(spec.sources.map(s=>[s.id,s.title])))
  const status=el('select',{},options([['proposed',t('原型假设')],['pending',t('待产品确认')],['documented',t('资料明确')]]))
  return formBox(t('登记功能节点'),[field(t('功能分组'),group),field(t('功能 ID'),id),field(t('名称'),name),field(t('功能规则'),description),
    field(t('依据状态'),status),field(t('来源'),source),field(t('验收条件（每行一项）'),checks),link(t('登记后可在图谱中连接操作路径 →'),'#layout')],()=>{
    if (featuresOf(effectiveSpec()).some(f=>f.id===id.value)) throw new Error(t('功能 ID 已存在，请编辑现有功能。'))
    return {op:'add-feature',groupId:group.value,feature:{id:id.value,title:name.value.trim(),description:description.value.trim(),
      status:status.value,sourceIds:[source.value],checks:checks.value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)}}
  },onSave)
}
export function pathRegistration(spec,onSave) {
  const rows=[]
  function walk(node,trail) {
    const label=[...trail,node.label]
    rows.push([node.id,label.join(' › ')])
    for (const child of node.children ?? []) walk(child,label)
  }
  walk(operationRoot(spec),[])
  const parent=el('select',{},options(rows))
  const id=identifier(t('例如 volume-quick-tap'))
  const name=input(t('例如 短按 VOL'))
  const kind=el('select',{},options([['action',t('操作')],['feedback',t('屏幕反馈')],['state',t('设备状态')]]))
  const feature=el('select',{},options(featuresOf(spec).map(f=>[f.id,f.title+' · '+f.id])))
  return formBox(t('连接新的操作或屏幕反馈'),[field(t('上一级路径'),parent),field(t('路径节点 ID'),id),field(t('操作或反馈名称'),name),
    field(t('节点类型'),kind),field(t('对应功能'),feature)],()=>{
    const root=operationRoot(effectiveSpec())
    let target,duplicate=false
    function visit(n) {
      if (n.id===parent.value) target=n
      if (n.id===id.value) duplicate=true
      n.children?.forEach(visit)
    }
    visit(root)
    if (!target || duplicate) throw new Error(duplicate ? t('路径节点 ID 已存在。') : t('上一级路径已改变，请重新选择。'))
    const child={id:id.value,label:name.value.trim(),kind:kind.value,featureId:feature.value}
    target.children ??= []
    target.children.push(child)
    return {op:'set-operation-map',value:root}
  },onSave)
}
