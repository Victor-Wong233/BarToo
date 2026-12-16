import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, open, readFile, rename, rm } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(import.meta.url)
const project = resolve(dirname(here), '..')
const sha256 = data => createHash('sha256').update(data).digest('hex')
const digest = /^[a-f0-9]{64}$/
const identifier = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/
const versionNumber = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
const featureFields = ['title', 'status', 'sourceIds', 'description', 'checks']
const optionalOwners = {appearance:'hardware.screen', locales:'settings.language', watchfaces:'module.clock', wireframeLayout:'hardware.wireframe', mobileDisplays:'hardware.mobile-preview'}
const standardIds = ['typography', 'color', 'components', 'icons', 'feedback', 'layout', 'motion', 'input-focus',
  'states', 'localization', 'assets', 'device-data', 'validation', 'spatial-atlas']
const jsonBytes = value => Buffer.from(JSON.stringify(value, null, 2) + '\n')
const describe = (value, label) => assert(typeof value === 'string' && value.trim(), label + ' 应为非空文字')

function shape(object, required, optional = [], label = '对象') {
  assert(object && typeof object === 'object' && !Array.isArray(object), label + ' 应为对象')
  for (const key of required) assert(Object.hasOwn(object, key), label + ' 缺少 ' + key)
  for (const key of Object.keys(object)) {
    assert(required.includes(key) || optional.includes(key), label + ' 不支持字段 ' + key)
  }
}

function items(list, label) {
  assert(Array.isArray(list) && list.length, label + ' 应为非空数组')
  return list
}

function distinct(list, label) {
  assert.equal(new Set(list).size, list.length, label + ' 有重复项')
}

function strings(list, label) {
  for (const value of items(list, label)) describe(value, label)
  distinct(list, label)
}

function validateId(value) {
  assert(typeof value === 'string' && identifier.test(value), 'ID 格式有误')
}

function positive(value, name) {
  assert(Number.isSafeInteger(value) && value > 0, name + ' 应为正整数')
}

function validateOperationMap(root, features) {
  const ids = new Set()
  function visit(node) {
    shape(node, ['id', 'label'], ['featureId', 'kind', 'children'], '操作路径节点')
    validateId(node.id)
    assert(!ids.has(node.id), '操作路径 ID 重复：' + node.id)
    ids.add(node.id)
    describe(node.label, node.id + ' 节点名称')
    if (Object.hasOwn(node, 'kind')) {
      assert(['action', 'feedback', 'state'].includes(node.kind), '未知操作路径节点类型：' + node.kind)
    }
    if (Object.hasOwn(node, 'featureId')) {
      assert(features.has(node.featureId), node.id + ' 引用的功能不存在：' + node.featureId)
    }
    const children = Object.hasOwn(node, 'children') ? node.children : []
    assert(Array.isArray(children), node.id + ' 子节点应为数组')
    assert(children.length || node.featureId, node.id + ' 路径末端须关联功能 ID')
    children.forEach(visit)
  }
  assert.equal(root?.id, 'bartoo', '整机操作路径从 bartoo 根节点开始')
  visit(root)
}

function validateBehavior(behavior, owners, features) {
  const sections = ['moduleOrder', 'screen', 'powerHoldMs', 'overlayMs', 'model', 'soundPresets']
  shape(behavior, sections, Object.keys(optionalOwners))
  shape(owners, sections, Object.keys(optionalOwners))
  for (const [key,owner] of Object.entries(optionalOwners)) {
    assert(Object.hasOwn(behavior,key) === Object.hasOwn(owners,key), key + ' 参数需要对应的归属节点')
    if (Object.hasOwn(behavior,key)) assert.equal(owners[key],owner,key + ' 归属 ' + owner)
  }
  if (Object.hasOwn(behavior, 'mobileDisplays')) {
    const displays = items(behavior.mobileDisplays, '手机机型')
    for (const display of displays) {
      shape(display, ['id', 'title', 'ppi'], ['widthPx', 'heightPx'], '手机机型')
      validateId(display.id)
      describe(display.title, '机型名称')
      positive(display.ppi, '每英寸像素数')
      if (Object.hasOwn(display, 'widthPx') || Object.hasOwn(display, 'heightPx')) {
        positive(display.widthPx, '原生屏幕宽度')
        positive(display.heightPx, '原生屏幕高度')
        assert(display.heightPx >= display.widthPx, '机型屏幕宽高按竖屏登记')
      }
    }
    distinct(displays.map(display => display.id), '手机机型 ID')
  }
  for (const [key,label] of [['locales','label'],['watchfaces','title']]) {
    if (!Object.hasOwn(behavior,key)) continue
    const rows = items(behavior[key],key)
    for (const row of rows) {
      shape(row,['id',label],[],key)
      if (key === 'locales') {
        let canonical
        try { canonical = Intl.getCanonicalLocales(row.id)[0] } catch { /* Invalid BCP 47 tag. */ }
        assert(typeof row.id === 'string' && canonical === row.id, '语言 ID 需使用规范的语言标签')
      } else validateId(row.id)
      describe(row[label],key + ' 显示名称')
    }
    distinct(rows.map(row=>row.id),key + ' ID')
  }
  if (Object.hasOwn(behavior,'wireframeLayout')) {
    const layout=behavior.wireframeLayout
    const lengths=['headerHeight','backWidth','actionWidth','contentX','contentY','rowHeight','gridRowHeight','gridCellWidth','gridColumnGap']
    shape(layout,[...lengths,'rowGap','templates'],[],'草图标准框')
    for (const field of lengths) positive(layout[field],field)
    assert(Number.isSafeInteger(layout.rowGap) && layout.rowGap >= 0,'rowGap 应为非负整数')
    assert(layout.rowHeight >= 32 && layout.gridRowHeight >= 32,'列表行与宫格行需至少 32 px 触区')
    assert(layout.backWidth+layout.actionWidth < behavior.screen.width && layout.headerHeight <= layout.contentY &&
      layout.contentY + 2*layout.rowHeight + layout.rowGap <= behavior.screen.height &&
      2*(layout.gridCellWidth + layout.contentX) + layout.gridColumnGap <= behavior.screen.width,'草图标准框超出画布')
    for (const template of items(layout.templates,'草图模板')) {
      shape(template,['id','title','featureIds'],[],'草图模板')
      validateId(template.id)
      describe(template.title,'模板名称')
      strings(template.featureIds,'适用功能')
      for (const id of template.featureIds) assert(features.has(id),'模板引用的功能不存在：' + id)
    }
    distinct(layout.templates.map(row=>row.id),'草图模板 ID')
  }
  if (Object.hasOwn(behavior, 'appearance')) {
    shape(behavior.appearance, ['accent', 'text', 'muted', 'selection'], [], '屏显颜色')
    for (const value of Object.values(behavior.appearance)) {
      assert(typeof value === 'string' && /^#[a-f\d]{6}$/i.test(value), '屏显颜色需要 #RRGGBB 格式')
    }
  }
  for (const id of Object.values(owners)) assert(features.has(id), '行为参数归属节点不存在：' + id)
  shape(behavior.moduleOrder, ['lyrics-enabled', 'basic'])
  for (const order of Object.values(behavior.moduleOrder)) {
    strings(order, '模块顺序')
    for (const id of order) assert(id.startsWith('module.') && features.has(id), '模块节点不存在：' + id)
  }
  shape(behavior.screen, ['width', 'height'], ['diagonalInches'])
  positive(behavior.screen.width, '屏幕宽度')
  positive(behavior.screen.height, '屏幕高度')
  if (Object.hasOwn(behavior.screen, 'diagonalInches')) {
    const diagonal = behavior.screen.diagonalInches
    assert(Number.isFinite(diagonal) && diagonal > 0, '屏幕有效对角线应为正数（英寸）')
  }
  positive(behavior.powerHoldMs, '待机长按时长')
  positive(behavior.overlayMs, '提示时长')
  strings(behavior.soundPresets, '声音预设')
  const model = behavior.model
  shape(model, ['wrapModules', 'detentsPerTurn', 'volumeMax', 'volumeStep', 'lightStep', 'rangeMin', 'rangeMax', 'photoIntervalMs'])
  assert.equal(typeof model.wrapModules, 'boolean', 'wrapModules 应为布尔值')
  positive(model.photoIntervalMs, '轮播间隔')
  positive(model.detentsPerTurn, '旋钮每圈格数')
  positive(model.volumeMax, '音量最大档位')
  positive(model.volumeStep, '音量步长')
  positive(model.lightStep, '灯光步长')
  assert(Number.isSafeInteger(model.rangeMin) && Number.isSafeInteger(model.rangeMax) &&
    model.rangeMin < model.rangeMax, '灯带亮度范围有误')
  assert(model.volumeStep <= model.volumeMax, '音量步长超过音量范围')
  assert(model.lightStep <= model.rangeMax - model.rangeMin, '灯光步长超过灯带亮度范围')
}

export function validateSpec(spec) {
  shape(spec, ['version', 'title', 'sources', 'behavior', 'behaviorOwners', 'groups'], ['operationMap', 'standardTexts'])
  if (Object.hasOwn(spec, 'standardTexts')) {
    shape(spec.standardTexts, [], standardIds, '规范正文')
    for (const [id, body] of Object.entries(spec.standardTexts)) describe(body, '规范正文 ' + id)
  }
  assert(typeof spec.version === 'string' && versionNumber.test(spec.version), '版本应为 x.y.z')
  describe(spec.title, '项目标题')
  const sourceIds = new Set()
  for (const source of items(spec.sources, '来源')) {
    const projectDecision = Object.hasOwn(source, 'decision')
    const pdf = source.mediaType === 'application/pdf'
    shape(source, projectDecision ? ['id', 'title', 'decision'] : ['id', 'title', 'file', 'sha256', ...(pdf ? ['mediaType','pages'] : ['size'])])
    validateId(source.id)
    assert(!sourceIds.has(source.id), '来源 ID 重复：' + source.id)
    sourceIds.add(source.id)
    describe(source.title, '来源标题')
    if (projectDecision) {
      describe(source.decision, '总对话决定')
      continue
    }
    describe(source.file, '来源文件')
    assert(/^(?:[a-zA-Z0-9_-]+\/)*[^/\\:%?#]+$/.test(source.file) && !source.file.split('/').some(part => part === '.' || part === '..'), '来源应使用安全的相对文件路径')
    assert(digest.test(source.sha256), '来源摘要有误')
    if (pdf) {
      assert(/\.pdf$/i.test(source.file),'PDF 资料需使用 PDF 文件名')
      positive(source.pages,'PDF 页数')
    } else assert(typeof source.size === 'string' && /^[1-9]\d*×[1-9]\d*$/.test(source.size), '来源图片尺寸有误')
  }
  const groups = new Set()
  const features = new Map()
  for (const group of items(spec.groups, '分组')) {
    shape(group, ['id', 'title', 'features'])
    validateId(group.id)
    assert(!groups.has(group.id), '分组重复：' + group.id)
    groups.add(group.id)
    describe(group.title, '分组标题')
    for (const feature of items(group.features, '功能节点')) {
      shape(feature, ['id', ...featureFields], ['scope'])
      validateId(feature.id)
      assert(!features.has(feature.id), '功能 ID 重复：' + feature.id)
      features.set(feature.id, { groupId: group.id, feature })
      describe(feature.title, feature.id + ' 标题')
      describe(feature.description, feature.id + ' 说明')
      if (Object.hasOwn(feature, 'scope')) describe(feature.scope, 'scope')
      assert(['documented', 'proposed', 'pending'].includes(feature.status), '无效的状态：' + feature.status)
      strings(feature.sourceIds, feature.id + ' 资料来源')
      for (const id of feature.sourceIds) assert(sourceIds.has(id), '来源不存在：' + id)
      strings(feature.checks, feature.id + ' 验收项')
    }
  }
  validateBehavior(spec.behavior, spec.behaviorOwners, features)
  if (Object.hasOwn(spec, 'operationMap')) validateOperationMap(spec.operationMap, features)
  return features
}

function behaviorPath(spec, path) {
  assert(typeof path === 'string' && path.startsWith('behavior.'), '行为路径必须从 behavior. 开始')
  const keys = path.slice(9).split('.')
  let object = spec.behavior
  let parent
  for (const key of keys) {
    assert(object && typeof object === 'object' && !Array.isArray(object) && Object.hasOwn(object, key), '未知参数：' + path)
    parent = object
    object = object[key]
  }
  return { parent, key: keys.at(-1), value: object, owner: spec.behaviorOwners[keys[0]] }
}

export function impact(spec, target) {
  const features = validateSpec(spec)
  const path = target.startsWith('behavior.') ? behaviorPath(spec, target) : undefined
  const id = path ? path.owner : target
  assert(features.has(id), '未知功能：' + id)
  const { groupId, feature } = features.get(id)
  const parameters = Object.entries(spec.behaviorOwners)
    .filter(([, owner]) => owner === id)
    .map(([name]) => ({ path: 'behavior.' + name, value: spec.behavior[name] }))
  const referencedBy = Object.entries(spec.behavior.moduleOrder)
    .filter(([, order]) => order.includes(id))
    .map(([region]) => 'behavior.moduleOrder.' + region)
  const result = { target, groupId, feature, parameters, referencedBy, ...(path ? { value: path.value } : {}) }
  if (spec.operationMap) {
    const operationPaths = []
    function collect(node, parents) {
      const labels = [...parents, node.label]
      if (node.featureId === id) operationPaths.push({ nodeId: node.id, path: labels.join(' → ') })
      for (const child of node.children ?? []) collect(child, labels)
    }
    collect(spec.operationMap, [])
    result.operationPaths = operationPaths
  }
  return result
}

function nextVersion(old, next) {
  assert(typeof next === 'string' && versionNumber.test(next), '目标版本应为 x.y.z')
  const a = old.split('.').map(BigInt)
  const b = next.split('.').map(BigInt)
  const first = a.findIndex((n, i) => n !== b[i])
  assert(first >= 0 && b[first] > a[first], '新版本必须高于当前版本')
}

function prepare(spec, inputBytes, patch) {
  shape(patch, ['baseVersion', 'baseSha256', 'version', 'operations'], [], '补丁')
  if (patch.baseVersion !== spec.version || patch.baseSha256 !== sha256(inputBytes)) throw conflict('补丁基线已变，请重新 check')
  nextVersion(spec.version, patch.version)
  const next = structuredClone(spec)
  const features = validateSpec(next)
  const changed = new Set()
  for (const op of items(patch.operations, '操作')) {
    switch (op?.op) {
      case 'set-standard': {
        shape(op, ['op', 'id', 'value'])
        assert(standardIds.includes(op.id), '未知规范类别：' + op.id)
        describe(op.value, '规范正文 ' + op.id)
        next.standardTexts ??= {}
        next.standardTexts[op.id] = op.value
        changed.add('standard.' + op.id)
        break
      }
      case 'set-operation-map': {
        shape(op, ['op', 'value'])
        next.operationMap = op.value
        changed.add('operationMap')
        break
      }
      case 'add-source': {
        shape(op, ['op', 'source'])
        next.sources.push(op.source)
        changed.add(op.source.id)
        break
      }
      case 'set-source': {
        shape(op, ['op', 'id', 'changes'])
        const source = next.sources.find(entry => entry.id === op.id)
        assert(source, '未知来源：' + op.id)
        shape(op.changes, [], Object.keys(source).filter(key => key !== 'id'), '来源修改')
        assert(Object.keys(op.changes).length, '来源修改为空')
        Object.assign(source, op.changes)
        changed.add(op.id)
        break
      }
      case 'set-feature': {
        shape(op, ['op', 'id', 'changes'])
        assert(features.has(op.id), '未知功能：' + op.id)
        shape(op.changes, [], [...featureFields, 'scope'], '节点修改')
        assert(Object.keys(op.changes).length, '节点修改为空')
        Object.assign(features.get(op.id).feature, op.changes)
        changed.add(op.id)
        break
      }
      case 'add-feature': {
        shape(op, ['op', 'groupId', 'feature'])
        const group = next.groups.find(item => item.id === op.groupId)
        assert(group, '未知分组：' + op.groupId)
        assert(op.feature && !features.has(op.feature.id), '新增功能格式错误或 ID 重复')
        group.features.push(op.feature)
        features.set(op.feature.id, { groupId: group.id, feature: op.feature })
        changed.add(op.feature.id)
        break
      }
      case 'set-behavior': {
        shape(op, ['op', 'path', 'value'])
        const key = typeof op.path === 'string' && op.path.startsWith('behavior.') ? op.path.slice(9) : ''
        if (Object.hasOwn(optionalOwners,key) && !Object.hasOwn(next.behavior,key)) {
          next.behavior[key] = op.value
          next.behaviorOwners[key] = optionalOwners[key]
          changed.add(optionalOwners[key])
          break
        }
        const entry = behaviorPath(next, op.path)
        entry.parent[entry.key] = op.value
        changed.add(entry.owner)
        break
      }
      default:
        throw new Error('未知操作：' + op?.op)
    }
  }
  validateSpec(next)
  assert(JSON.stringify(next) !== JSON.stringify(spec), '补丁没有内容变化')
  next.version = patch.version
  return { bytes: jsonBytes(next), changed: [...changed], version: next.version }
}

async function atomicWrite(file, bytes) {
  const temp = file + '.' + randomUUID() + '.tmp'
  const handle = await open(temp, 'wx')
  try {
    try {
      await handle.writeFile(bytes)
      await handle.sync()
    } finally {
      await handle.close()
    }
    await rename(temp, file)
  } finally {
    await rm(temp, { force: true })
  }
}

// The lock serializes all writers using this CLI. The extra digest check detects manual edits
// made while the candidate and its undo record are being prepared.
async function locked(folder, work) {
  await mkdir(folder, { recursive: true })
  const path = join(folder, 'write.lock')
  const lock = await open(path, 'wx').catch(error => {
    if (error.code === 'EEXIST') throw conflict('导图写锁已存在，请检查是否有写入正在执行')
    throw error
  })
  try { return await work() }
  finally { await lock.close(); await rm(path) }
}

function conflict(message) {
  return Object.assign(new Error(message), {status: 409})
}

async function readSpec(root) {
  const file = join(root, 'public', 'spec', 'features.json')
  const bytes = await readFile(file)
  const spec = JSON.parse(bytes)
  const features = validateSpec(spec)
  return {file, bytes, spec, features, sha256: sha256(bytes)}
}

function summary(state) {
  const {spec, features} = state
  return {
    version: spec.version, sha256: state.sha256, sources: spec.sources.length, groups: spec.groups.length,
    features: features.size, checks: [...features.values()].reduce((n, entry) => n + entry.feature.checks.length, 0)
  }
}

async function predecessor(history, current) {
  let raw
  try {
    raw = await readFile(join(history, current + '.json'), 'utf8')
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
  try {
    const record = JSON.parse(raw)
    const bytes = Buffer.from(record.previous, 'base64')
    assert(record.after === current && record.before === sha256(bytes))
    const spec = JSON.parse(bytes)
    validateSpec(spec)
    return {record, bytes, spec}
  } catch {
    throw conflict('历史副本摘要或格式不匹配，无法撤回这一步')
  }
}

// Older CLI undo records keep the previous bytes but have no change list.
// Reconstruct the actual affected nodes without relying on filenames or mtimes.
function changedBetween(before, after) {
  const changed = new Set()
  function compareIds(oldItems, newItems) {
    const oldValues = new Map(oldItems.map(item => [item.id, JSON.stringify(item)]))
    const newValues = new Map(newItems.map(item => [item.id, JSON.stringify(item)]))
    for (const id of new Set([...oldValues.keys(), ...newValues.keys()])) {
      if (oldValues.get(id) !== newValues.get(id)) changed.add(id)
    }
  }
  compareIds(before.sources, after.sources)
  compareIds(before.groups.flatMap(group => group.features), after.groups.flatMap(group => group.features))
  for (const key of Object.keys({...before.behavior, ...after.behavior})) {
    if (JSON.stringify(before.behavior[key]) !== JSON.stringify(after.behavior[key])) {
      changed.add(after.behaviorOwners[key] ?? before.behaviorOwners[key])
    }
  }
  if (JSON.stringify(before.operationMap) !== JSON.stringify(after.operationMap)) changed.add('operationMap')
  for (const id of standardIds) {
    if (before.standardTexts?.[id] !== after.standardTexts?.[id]) changed.add('standard.' + id)
  }
  return [...changed]
}

export async function adminSnapshot(root = project) {
  const current = await readSpec(root)
  const history = []
  const visited = new Set()
  let after = current.spec, hash = current.sha256, historyWarning
  try {
    while (!visited.has(hash)) {
      visited.add(hash)
      const entry = await predecessor(join(root, '.bartoo', 'spec-history'), hash)
      if (!entry) break
      const {spec: before, record} = entry
      history.push({
        from: before.version, version: after.version, baseSha256: record.before, sha256: hash,
        changed: changedBetween(before, after), ...(record.at ? {at: record.at} : {})
      })
      after = before
      hash = record.before
    }
  } catch (error) {
    if (error.status !== 409) throw error
    historyWarning = error.message
  }
  return {...summary(current), spec: current.spec, history, canRollback: history.length > 0,
    ...(historyWarning ? {historyWarning} : {})}
}

// CLI and development API share the same optimistic baseline, lock and undo chain.
export async function editSpec(root, command, target, write = false, expectedSha256) {
  assert(['apply', 'rollback'].includes(command), '未知规范修改操作')
  const history = join(root, '.bartoo', 'spec-history')
  async function execute() {
    const {file, bytes, spec, sha256: current} = await readSpec(root)
    let result
    if (command === 'apply') {
      result = prepare(spec, bytes, target)
    } else {
      if (typeof target !== 'string' || !digest.test(target) || target !== current) throw conflict('回滚摘要与当前文件不一致')
      const previous = await predecessor(history, current)
      if (!previous) throw conflict('当前版本没有可撤回的历史副本')
      result = {bytes: previous.bytes, version: previous.spec.version, changed: changedBetween(previous.spec, spec)}
    }
    const nextHash = sha256(result.bytes)
    if (expectedSha256 !== undefined && expectedSha256 !== nextHash) throw conflict('候选内容已变，请重新预演')
    if (write) {
      if (command === 'apply') {
        const record = {after: nextHash, before: current, previous: bytes.toString('base64'), at: new Date().toISOString()}
        await atomicWrite(join(history, nextHash + '.json'), jsonBytes(record))
      }
      if (sha256(await readFile(file)) !== current) throw conflict('写入前导图发生变化，操作已取消')
      await atomicWrite(file, result.bytes)
    }
    return {mode: write ? 'written' : 'preview', command, from: spec.version, version: result.version,
      baseSha256: current, sha256: nextHash, changed: result.changed}
  }
  return write ? locked(history, execute) : execute()
}

export async function run(args, root = project) {
  const [command, target, flag] = args
  if (command === 'check') {
    assert(args.length === 1, 'check 无参数')
    return summary(await readSpec(root))
  }
  if (command === 'impact') {
    assert(args.length === 2 && target, 'impact 需要节点或参数路径')
    return impact((await readSpec(root)).spec, target)
  }
  if (command !== 'apply' && command !== 'rollback') {
    throw new Error('用法：check | impact <id 或 behavior.xxx> | apply <补丁.json> [--write] | rollback <当前摘要> [--write]')
  }
  assert(target && (args.length === 2 || (args.length === 3 && flag === '--write')), '需要一个目标，可选 --write')
  const input = command === 'apply' ? JSON.parse(await readFile(resolve(target), 'utf8')) : target
  return editSpec(root, command, input, flag === '--write')
}

if (process.argv[1] && resolve(process.argv[1]) === here) {
  try { console.log(JSON.stringify(await run(process.argv.slice(2)), null, 2)) }
  catch (error) { console.error(error.message); process.exitCode = 1 }
}
