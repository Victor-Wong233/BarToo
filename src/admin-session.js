import { t } from './admin-i18n.js'
const draftKey = 'bartoo.spec-admin.v1'
const same = (left,right) => JSON.stringify(left) === JSON.stringify(right)
export const featuresOf = spec => spec.groups.flatMap(group => group.features)
export const targetOf = op => op.path ?? op.id ?? op.feature?.id ?? op.source?.id ?? 'operationMap'
export const valueOf = op => op.changes ?? op.feature ?? op.source ?? op.value
export const session = {live:null, writable:false, draft:null, checked:null, rollback:null, notice:''}

export async function api(route, body) {
  const response = await fetch('/__spec-admin/' + route, {
    cache:'no-store', ...(body === undefined ? {} : {
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
    })
  })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || t('请求失败（') + response.status + '）')
  return result
}
function save() {
  try {
    if (session.draft) localStorage.setItem(draftKey,JSON.stringify(session.draft))
    else localStorage.removeItem(draftKey)
  } catch { session.notice = t('浏览器无法保存草稿。关闭本页前请导出候选。') }
}
export function readDraft() {
  try {
    const draft = JSON.parse(localStorage.getItem(draftKey))
    session.draft = draft?.entries?.length && draft.baseSha256 && draft.baseVersion ? draft : null
  } catch { session.notice=t('上次保存的草稿无法读取。') }
}
export function observeDraft(onChange) {
  window.addEventListener('storage',event=>{
    if (!session.writable || (event.key !== draftKey && event.key !== null)) return
    readDraft()
    session.checked=null
    session.rollback=null
    onChange()
  })
}
export async function refresh(initial = false) {
  if (import.meta.env.DEV) {
    try {
      const next = await api('snapshot')
      if (!next.spec || !next.sha256) throw new Error(t('本地快照无效'))
      session.live = next
      session.writable = true
    } catch (error) {
      if (!initial) throw error
    }
  }
  if (!session.live) {
    const response = await fetch('../spec/features.json',{cache:'no-store'})
    if (!response.ok) throw new Error(t('无法读取功能规范'))
    const spec = await response.json()
    session.live = {spec,version:spec.version,history:[]}
  }
  if (initial && session.writable) readDraft()
  if (session.draft?.expected && session.draft.expected === session.live.sha256) {
    session.draft = null
    session.notice=t('已将预演的候选应用到工作区。')
    save()
  }
  session.checked = null
  session.rollback = null
}
function subject(spec,op) {
  if (op.op === 'set-operation-map') return spec.operationMap
  if (op.op === 'set-standard') return spec.standardTexts?.[op.id]
  if (op.op === 'set-feature') return featuresOf(spec).find(item => item.id === op.id)
  if (op.op === 'set-source') return spec.sources.find(item => item.id === op.id)
  if (op.op === 'set-behavior') return op.path.split('.').reduce((item,key)=>item?.[key],spec)
}
export function isStale() {
  return Boolean(session.draft && session.draft.baseSha256 !== session.live.sha256)
}
export function effectiveSpec() {
  const spec = structuredClone(session.live.spec)
  if (isStale()) return spec
  for (const {op} of session.draft?.entries ?? []) {
    if (op.op === 'set-standard') (spec.standardTexts ??= {})[op.id] = op.value
    else if (op.op === 'add-source') spec.sources.push(structuredClone(op.source))
    else if (op.op === 'add-feature') spec.groups.find(g=>g.id===op.groupId)?.features.push(structuredClone(op.feature))
    else if (op.op === 'set-operation-map') spec.operationMap=structuredClone(op.value)
    else if (op.op === 'set-behavior') {
      const keys = op.path.split('.')
      const last = keys.pop()
      keys.reduce((item,key)=>item[key],spec)[last] = op.value
    } else {
      const entry=subject(spec,op)
      if (entry) Object.assign(entry,op.changes)
    }
  }
  return spec
}
function invalidate() {
  if (session.draft) delete session.draft.expected
  session.checked=null
  session.rollback=null
  save()
}
export function nextVersion() {
  const parts = session.live.version.split('.')
  parts[2]=String(Number(parts[2])+1)
  return parts.join('.')
}
export function stage(op) {
  if (!session.writable || isStale()) throw new Error(t('请先在变更中心核对草稿与当前版本。'))
  const draft = session.draft ?? {baseSha256:session.live.sha256, baseVersion:session.live.version,
    version:nextVersion(), entries:[]}
  // Editing a newly registered record updates the original addition in place.
  if (op.changes && !subject(session.live.spec,op)) {
    const key=op.op==='set-feature'?'feature':'source'
    const added=draft.entries.find(entry=>entry.op.op==='add-'+key && entry.op[key].id===op.id)
    if (!added) throw new Error(t('找不到对应的草稿记录。'))
    Object.assign(added.op[key],op.changes)
    invalidate()
    return
  }
  const idx = draft.entries.findIndex(entry=>entry.op.op === op.op && targetOf(entry.op) === targetOf(op))
  const baseline = subject(session.live.spec,op)
  let old
  if (op.changes) {
    const combined = {...draft.entries[idx]?.op.changes,...op.changes}
    op.changes = Object.fromEntries(Object.entries(combined).filter(([key,value])=>!same(baseline[key],value)))
    old = Object.fromEntries(Object.keys(op.changes).map(key=>[key,baseline[key]]))
  } else old=baseline
  if (idx !== -1) draft.entries.splice(idx,1)
  if (op.changes ? Object.keys(op.changes).length : !same(old,valueOf(op))) draft.entries.push({op,old})
  session.draft = draft.entries.length ? draft : null
  invalidate()
}
export function drop(index) {
  session.draft.entries.splice(index,1)
  if (!session.draft.entries.length) session.draft=null
  invalidate()
}
export function setVersion(version) {
  session.draft.version=version.trim()
  invalidate()
}
export function patch() {
  const {baseVersion,baseSha256,version,entries}=session.draft
  return {baseVersion,baseSha256,version,operations:entries.map(item=>item.op)}
}
export async function preview() {
  session.checked = await api('preview',patch())
  session.draft.expected = session.checked.sha256
  save()
}
export async function apply() {
  if (!session.checked || isStale()) throw new Error(t('请重新预演当前草稿。'))
  await api('apply',patch())
  await refresh()
}
export async function rollback(write) {
  if (write && !session.rollback) throw new Error(t('请先预演撤回。'))
  session.rollback=await api('rollback',{sha256:session.live.sha256,write})
  if (write) await refresh()
}
