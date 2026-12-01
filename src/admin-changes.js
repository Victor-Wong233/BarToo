import { t, adminLocale } from './admin-i18n.js'
import { adminCatalog } from './admin-catalog.js'
import { el, button, field, link, note } from './admin-dom.js'
import { panel, parameterGroups } from './admin-editors.js'
import { session, featuresOf, targetOf, valueOf, isStale, nextVersion, setVersion, drop, patch, preview, apply, rollback, refresh } from './admin-session.js'
import { translateField } from './developer-i18n.js'
import { operationRoot } from './workbench.js'

const kinds = {'set-standard':t('规范正文'), 'set-feature':t('功能节点'), 'set-source':t('资料来源'), 'set-behavior':t('设备参数'),
  'add-source':t('登记来源'), 'add-feature':t('登记功能'), 'set-operation-map':t('操作与反馈路径')}
const fmt = value => typeof value === 'string' ? value : value === undefined ? t('尚无此项') : JSON.stringify(value, null, 2)
const digest = value => el('code', {class:'adm-mono'}, value)

function exportDraft() {
  const content = new Blob([JSON.stringify(patch(), null, 2) + '\n'], {type:'application/json;charset=utf-8'})
  const url = URL.createObjectURL(content)
  const download = link(t('下载'), url)
  download.download = 'BarToo-spec-' + session.draft.version.replace(/[^a-zA-Z0-9.-]/g, '_').slice(0, 64) + '.json'
  document.body.append(download)
  download.click()
  download.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function pathRecords(root) {
  const records = new Map()
  function collect(node, labels, parent) {
    const path = [...labels, node.label]
    records.set(node.id, {path:path.join(' → '), kind:node.kind, feature:node.featureId, parent,
      children:(node.children ?? []).map(child => child.id)})
    for (const child of node.children ?? []) collect(child, path, node.id)
  }
  collect(root, [], null)
  return records
}

function pathDiff(entry, spec) {
  const before = pathRecords(entry.old ?? operationRoot({...spec, operationMap:undefined}))
  const after = pathRecords(entry.op.value)
  const rows = []
  for (const id of new Set([...before.keys(), ...after.keys()])) {
    const a = before.get(id), b = after.get(id)
    let reordered = false
    if (a && b) {
      const oldOrder = a.children.filter(key => b.children.includes(key))
      const newOrder = b.children.filter(key => a.children.includes(key))
      reordered = oldOrder.some((key, i) => key !== newOrder[i])
    }
    if (!a || !b || a.path !== b.path || a.kind !== b.kind || a.feature !== b.feature || a.parent !== b.parent || reordered)
      rows.push({id, before:a, after:b, reordered})
  }
  return rows
}

function impacts(entries, spec) {
  const features = [...featuresOf(spec), ...entries.filter(({op}) => op.op === 'add-feature').map(({op}) => op.feature)]
  const definitions = [...spec.sources, ...entries.filter(({op}) => op.op === 'add-source').map(({op}) => op.source)]
  const ids = new Set(), categories = new Set(), sources = new Set()
  function relatedFeature(id) {
    if (!id) return
    ids.add(id)
    for (const entry of adminCatalog) if (entry.featureIds.includes(id)) categories.add(entry.id)
  }
  for (const entry of entries) {
    const {op} = entry
    if (op.op === 'set-standard') {
      categories.add(op.id)
      for (const id of adminCatalog.find(entry => entry.id === op.id)?.featureIds ?? []) ids.add(id)
    } else if (op.op === 'set-feature' || op.op === 'add-feature') {
      relatedFeature(targetOf(op))
      for (const id of valueOf(op).sourceIds ?? []) sources.add(id)
    } else if (op.op === 'set-source' || op.op === 'add-source') {
      const id = targetOf(op)
      sources.add(id)
      for (const feature of features) if (feature.sourceIds.includes(id)) relatedFeature(feature.id)
    } else if (op.op === 'set-operation-map') {
      categories.add('spatial-atlas')
      for (const row of pathDiff(entry, spec)) {
        relatedFeature(row.before?.feature)
        relatedFeature(row.after?.feature)
      }
    } else if (op.op === 'set-behavior') {
      const path = op.path.slice('behavior.'.length)
      relatedFeature(spec.behaviorOwners[path.split('.')[0]])
      for (const [category, paths] of Object.entries(parameterGroups)) {
        if (paths.some(part => path === part || path.startsWith(part + '.') || part.startsWith(path + '.'))) categories.add(category)
      }
    }
  }
  for (const {id,sourceIds} of features) if (ids.has(id)) for (const source of sourceIds) sources.add(source)
  const rows = [
    [t('功能'), features.filter(f => ids.has(f.id)).map(f => isStale() && !featuresOf(spec).some(item => item.id === f.id)
      ? el('span', {title:f.id}, translateField(f.id+'.title',f.title)) : link(translateField(f.id+'.title',f.title), '#feature/' + f.id))],
    [t('规范类别'), adminCatalog.filter(item => categories.has(item.id)).map(item => link(item.title, '#rule/' + item.id))],
    [t('资料来源'), definitions.filter(s => sources.has(s.id)).map(s => el('span', {title:s.id}, translateField('source.'+s.id+'.title',s.title)))]
  ]
  return el('details', {class:'adm-impact'}, el('summary', {}, t('查看关联功能、类别与来源')),
    rows.map(([label, items]) => el('div', {}, el('h3', {}, label), items.length ? el('div', {class:'adm-tags'}, items) : note(t('无关联记录')))))
}

function changes(entry, index, spec, stale, render) {
  const {op, old} = entry
  const target = targetOf(op)
  const feature = featuresOf(spec).find(f => f.id === target)
  const source = spec.sources.find(s => s.id === target)
  const rule = adminCatalog.find(item => item.id === op.id)
  const remove = button(t('移除此项'), () => { drop(index); render() })
  remove.disabled = !session.writable
  const diff = el('div', {class:'adm-diff'})
  function column(title, value) { return el('div', {}, el('h4', {}, title), el('pre', {}, fmt(value))) }
  if (op.op === 'set-operation-map') {
    const current = stale ? pathRecords(operationRoot(spec)) : null
    const rows = pathDiff(entry, spec)
    function display(row, value) {
      if (!value) return t('无此路径')
      const type = {action:t('操作'), feedback:t('屏幕反馈'), state:t('设备状态')}[value.kind]
      const fields = [value.path, type, value.feature]
      if (row.reordered) fields.push(t('子节点顺序　') + value.children.join('、'))
      return fields.filter(Boolean).join('\n')
    }
    const blocks = rows.map(row => el('div', {class:'adm-path-change'},
      el('h4', {}, (row.before ? row.after ? t('修改') : t('移除') : t('新增')) + ' · ' + row.id),
      el('div', {class:'adm-diff'}, column(t('草稿基线'), display(row, row.before)), column(t('候选内容'), display(row, row.after)),
        current ? column(t('当前工作区'), display(row, current.get(row.id))) : null)))
    return el('details', {class:'adm-change', open:index === 0}, el('summary', {}, t('操作与反馈路径 · ') + rows.length + t(' 处变更')), ...blocks, remove)
  }
  diff.append(column(t('草稿基线'), old), column(t('候选内容'), valueOf(op)))
  if (stale) {
    let current
    if (op.changes) {
      const subject = op.op === 'set-feature' ? feature : source
      if (subject) current = Object.fromEntries(Object.keys(op.changes).map(key => [key, subject[key]]))
    } else if (op.op === 'set-standard') current = spec.standardTexts?.[op.id]
    else if (op.op === 'set-behavior') current = op.path.split('.').reduce((item, key) => item?.[key], spec)
    else if (op.op === 'add-feature') current = feature
    else if (op.op === 'add-source') current = source
    diff.append(column(t('当前工作区'), current))
  }
  const featureRecord=feature ?? op.feature, sourceRecord=source ?? op.source
  const name=rule?.title || (featureRecord && translateField(featureRecord.id+'.title',featureRecord.title)) ||
    (sourceRecord && translateField('source.'+sourceRecord.id+'.title',sourceRecord.title)) || target
  const group = op.groupId && spec.groups.find(item => item.id === op.groupId)
  return el('details', {class:'adm-change', open:index === 0}, el('summary', {}, kinds[op.op] + ' · ' + name),
    el('p', {class:'adm-mono'}, target), group ? note(t('功能分组　') + group.title) : null, diff, remove)
}

function versionIsNewer(value, baseline) {
  if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(value)) return false
  const proposed = value.split('.').map(BigInt), current = baseline.split('.').map(BigInt)
  const index = proposed.findIndex((part, i) => part !== current[i])
  return index !== -1 && proposed[index] > current[index]
}

function result(value) {
  return el('div', {class:'adm-result'}, el('p', {}, value.from + ' → ' + value.version),
    note(t('涉及项目　') + value.changed.join('、')), el('details', {}, el('summary', {}, t('查看完整 SHA-256')),
      el('p', {}, t('原版本　'), digest(value.baseSha256)), el('p', {}, t('目标版本　'), digest(value.sha256))))
}

export function changesView({render, run}) {
  const {live, draft, writable} = session, stale = isStale()
  const action = (text, key, fn, message) => el('button', {type:'button', ['data-' + key]:'', 'on:click':() => run(fn, message)}, text)
  const previewButton = action(t('预演候选'), 'preview', preview, t('预演完成，请核对候选摘要后应用。'))
  const applyButton = action(t('应用已预演候选'), 'apply', apply, t('已写入工作区。'))
  applyButton.className = 'adm-primary'
  const undo = action(t('预演撤回最近一批'), 'rollback-preview', () => rollback(false), t('撤回预演完成，请核对要恢复的版本。'))
  const undoApply = action(t('确认撤回最近一批'), 'rollback-apply', () => rollback(true), t('已撤回最近一批变更。'))
  const reload = action(t('重新读取工作区'), 'refresh', refresh, t('已重新读取工作区。'))
  const version = el('input', {value:draft?.version || nextVersion(), disabled:!writable || stale || !draft,
    'data-candidate-version':'', autocomplete:'off', spellcheck:'false'})
  const versionHint = el('p', {class:'adm-muted', 'aria-live':'polite'})
  const checked = el('div', {'data-preview-result':''})
  const rollbackResult = el('div', {'data-rollback-result':''})
  function sync() {
    const valid = draft && versionIsNewer(draft.version, draft.baseVersion)
    versionHint.textContent = draft && !valid ? t('请输入高于基线的三段版本号，例如 ') + nextVersion() + '。' : ''
    previewButton.disabled = !writable || stale || !valid
    applyButton.disabled = previewButton.disabled || !session.checked
    checked.replaceChildren(...(session.checked ? [result(session.checked)] : []))
    undo.disabled = !writable || !live.canRollback
    undoApply.disabled = undo.disabled || !session.rollback
    rollbackResult.replaceChildren(...(session.rollback ? [result(session.rollback)] : []))
  }
  version.addEventListener('input', () => { setVersion(version.value); sync() })
  sync()
  reload.disabled = !writable

  const draftTools = el('div', {class:'adm-tools'})
  if (draft) draftTools.append(button(t('导出草稿 JSON'), exportDraft))
  if (draft && stale && writable) draftTools.append(button(t('移除过期草稿'), () => {
    for (let i = draft.entries.length - 1; i >= 0; i--) drop(i)
    render()
  }))
  draftTools.append(reload)
  const current = el('div', {}, note(t('当前工作区版本　') + live.version),
    live.sha256 ? el('details', {}, el('summary', {}, t('当前工作区摘要')), digest(live.sha256)) : null)
  const list = draft ? [
    note(t('基线版本　') + draft.baseVersion + t(' · 暂存 ') + draft.entries.length + t(' 项')),
    el('details', {}, el('summary', {}, t('草稿基线摘要')), digest(draft.baseSha256)),
    stale ? el('p', {role:'status'}, t('草稿已过期。展开差异可对照当前值；导出草稿后可以在当前版本重新编辑。')) : null,
    ...draft.entries.map((entry, i) => changes(entry, i, live.spec, stale, render)), impacts(draft.entries, live.spec)
  ] : [note(writable ? t('暂无草稿。从规范正文、设备参数、功能节点或来源页面暂存修改。') : t('当前为静态查阅。可在本机开发服务中编辑和预演。'))]
  const history = live.history ?? []
  const historyRows = history.map(record => el('details', {class:'adm-change'},
    el('summary', {}, record.from + ' → ' + record.version +
      (record.at ? ' · ' + new Date(record.at).toLocaleString(adminLocale(), {hour12:false}) : '')),
    result(record)))
  return el('div', {class:'adm-stack'},
    panel(t('当前候选'), current, ...list, draftTools, field(t('候选版本'), version), versionHint,
      el('div', {class:'adm-tools'}, previewButton, applyButton), checked),
    panel(t('撤回与历史'), live.historyWarning ? el('p', {role:'status'}, live.historyWarning) : null,
      history.length ? note(t('可逐批撤回到前一版本。') + (draft ? t('撤回后请重新核对现有草稿基线。') : '')) : note(writable ? t('当前版本没有可追溯的上一批变更。') : t('本机开发服务可读取版本历史。')),
      el('div', {class:'adm-tools'}, undo, undoApply), rollbackResult, ...historyRows))
}
