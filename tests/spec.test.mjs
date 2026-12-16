import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, writeFile, rm, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { impact, run, validateSpec } from '../scripts/spec.mjs'
import { toOutline } from '../src/outline.js'

const originalUrl = new URL('../public/spec/features.json', import.meta.url)
const fixture = () => readFile(originalUrl)
const sampleMap = {
  id: 'bartoo', label: 'BarToo 电竞音响', children: [{
    id: 'vol.turn', label: '转动 VOL', kind: 'action', children: [
      { id: 'volume.notice', label: '数值 & 音量条', featureId: 'control.volume', kind: 'feedback' }
    ]
  }]
}

async function sandbox(t) {
  const root = await mkdtemp(join(tmpdir(), 'bartoo-spec-test-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const folder = join(root, 'public', 'spec')
  const file = join(folder, 'features.json')
  const patchFile = join(root, 'patch.json')
  await mkdir(folder, { recursive: true })
  // Keep unusual whitespace to ensure rollback restores the exact bytes.
  const original = Buffer.concat([await fixture(), Buffer.from('  \r\n')])
  await writeFile(file, original)
  const base = await run(['check'], root)
  const candidate = JSON.parse(original)
  const patch = {
    baseVersion: base.version,
    baseSha256: base.sha256,
    version: base.version.split('.').map((part, i) => i === 2 ? String(BigInt(part) + 1n) : part).join('.'),
    operations: [
      { op: 'add-source', source: { id: 'test-decision', title: '测试决定', decision: '在测试中复核首尾边界。' } },
      { op: 'set-operation-map', value: sampleMap },
      { op: 'set-behavior', path: 'behavior.model.wrapModules', value: !candidate.behavior.model.wrapModules },
      { op: 'set-feature', id: 'prototype.fixtures', changes: { title: '演示场景与首末页' } },
      { op: 'add-feature', groupId: 'review', feature: { id: 'prototype.boundary', title: '首末页检查',
        status: 'proposed', sourceIds: ['ui', 'test-decision'], description: '按当前首末页配置复查滑动行为。', checks: ['连续滑动至最后一页。'] } }
    ]
  }
  await writeFile(patchFile, JSON.stringify(patch))
  return { root, file, original, patchFile, patch }
}

test('参数可定位归属节点，功能可反查参数及引用', async () => {
  const spec = JSON.parse(await fixture())
  assert.equal(impact(spec, 'behavior.model.wrapModules').feature.id, 'prototype.fixtures')
  assert.equal(impact(spec, 'prototype.fixtures').parameters[0].path, 'behavior.model')
  assert(impact(spec, 'module.clock').referencedBy.includes('behavior.moduleOrder.lyrics-enabled'))
  assert.throws(() => impact(spec, 'behavior.model.constructor'))
})

test('两枚无限旋钮共用每圈格数，音量与灯带分别校验各自的步长及上限', async () => {
  const spec = JSON.parse(await fixture())
  const model = spec.behavior.model
  assert.deepEqual([model.detentsPerTurn, model.volumeMax, model.volumeStep, model.lightStep], [20, 16, 1, 10])
  for (const key of ['detentsPerTurn', 'volumeMax']) {
    assert.equal(impact(spec, 'behavior.model.' + key).feature.id, 'prototype.fixtures')
    for (const value of [0, -1, 1.5, '1', null]) {
      const invalid = structuredClone(spec)
      invalid.behavior.model[key] = value
      assert.throws(() => validateSpec(invalid), /正整数/)
    }
  }
  model.volumeStep = 17
  assert.throws(() => validateSpec(spec), /音量步长/)
  Object.assign(model, { volumeStep: 1, volumeMax: 8, lightStep: 10 })
  validateSpec(spec)
  model.lightStep = 101
  assert.throws(() => validateSpec(spec), /灯光步长/)
})

test('屏幕有效对角线支持小数英寸，兼容仅含分辨率的旧规范', async () => {
  const spec = JSON.parse(await fixture())
  assert.equal(impact(spec, 'behavior.screen.diagonalInches').feature.id, 'hardware.screen')
  delete spec.behavior.screen.diagonalInches
  validateSpec(spec)
  for (const invalid of [0, -1.77, '1.77', null, NaN, Infinity]) {
    spec.behavior.screen.diagonalInches = invalid
    assert.throws(() => validateSpec(spec), /有效对角线/)
  }
})

test('手机机型目录支持独立校准标识，旧规范可以省略目录', async () => {
  const spec = JSON.parse(await fixture())
  assert.equal(impact(spec, 'behavior.mobileDisplays').feature.id, 'hardware.mobile-preview')
  const displays = spec.behavior.mobileDisplays
  displays.push({...displays[0]})
  assert.throws(() => validateSpec(spec), /重复/)
  displays.pop()
  displays[0].ppi = 0
  assert.throws(() => validateSpec(spec), /正整数/)
  delete spec.behavior.mobileDisplays
  delete spec.behaviorOwners.mobileDisplays
  validateSpec(spec)
})

test('设置一屏三行，灯光、均衡器和音源路径归入对应实体控件', async () => {
  const spec = JSON.parse(await fixture())
  const children = id => {
    const find = node => node.id === id ? node : node.children?.map(find).find(Boolean)
    return find(spec.operationMap).children
  }
  assert.deepEqual(children('modules.settings').map(row => row.featureId),
    ['settings.connection', 'settings.language', 'settings.system'])
  assert.deepEqual(children('modules.settings.bluetooth').map(row => row.id),
    ['modules.settings.bluetooth.auto', 'modules.settings.bluetooth.disconnect', 'modules.settings.bluetooth.forget'])
  assert.ok(children('modules.settings.about').some(row => row.id === 'modules.settings.reset'))
  const lights = impact(spec, 'settings.rgb').operationPaths
  assert.ok(lights.length && lights.every(row => row.nodeId.startsWith('controls.light.')))
  for (const [feature, path] of [['settings.sound', 'controls.eq.select'], ['control.source', 'controls.source.choose']]) {
    assert.ok(impact(spec, feature).operationPaths.some(row => row.nodeId === path))
  }
  const full = spec.behavior.wireframeLayout.templates.find(row => row.id === 'fullscreen')
  for (const id of ['control.light', 'settings.rgb', 'settings.sound', 'control.source']) {
    assert.ok(full.featureIds.includes(id), id)
  }
})

test('影响查询列出同一功能的所有操作路径并保留旧规格输出', async () => {
  const spec = JSON.parse(await fixture())
  delete spec.operationMap
  const oldResult = impact(spec, 'control.volume')
  assert.equal(Object.hasOwn(oldResult, 'operationPaths'), false)
  spec.operationMap = structuredClone(sampleMap)
  spec.operationMap.children[0].featureId = 'control.volume'
  spec.operationMap.children.push({
    id: 'settings', label: '设置', children: [{ id: 'settings-volume', label: '音量', featureId: 'control.volume' }]
  })
  const { operationPaths, ...rest } = impact(spec, 'control.volume')
  assert.deepEqual(rest, oldResult)
  assert.deepEqual(operationPaths, [
    { nodeId: 'vol.turn', path: 'BarToo 电竞音响 → 转动 VOL' },
    { nodeId: 'volume.notice', path: 'BarToo 电竞音响 → 转动 VOL → 数值 & 音量条' },
    { nodeId: 'settings-volume', path: 'BarToo 电竞音响 → 设置 → 音量' }
  ])
  assert.deepEqual(impact(spec, 'control.light').operationPaths, [])
})

test('PDF 来源与首启语言、表盘和草图采用关系可核查，兼容此前的规范', async () => {
  const original = JSON.parse(await fixture())
  const pdf = {id:'guide',title:'Example guide',file:'guide.pdf',mediaType:'application/pdf',sha256:'a'.repeat(64),pages:2}
  original.sources.push(pdf)
  assert.equal(pdf.pages,2)
  assert(impact(original,'behavior.locales').feature.id === 'settings.language')
  assert.equal(impact(original,'behavior.watchfaces').value.length,6)
  assert.equal(original.behavior.locales.length,19)
  assert.equal(original.behavior.locales[0].id,'en')
  assert.equal(original.behavior.locales.at(-1).id,'pl')
  assert.equal(impact(original,'behavior.wireframeLayout').feature.id,'hardware.wireframe')
  for (const mutate of [
    s=>{s.sources.find(x=>x.id===pdf.id).pages=0},
    s=>{s.sources.find(x=>x.id===pdf.id).size='595×843'},
    s=>{s.behavior.locales[0].id=s.behavior.locales[1].id},
    s=>{s.behavior.watchfaces[0].title=''},
    s=>{s.behavior.wireframeLayout.gridCellWidth=100},
    s=>{s.behavior.wireframeLayout.templates[0].featureIds=['unregistered']}
  ]) {
    const invalid=structuredClone(original)
    mutate(invalid)
    assert.throws(()=>validateSpec(invalid))
  }
  for (const key of ['locales','watchfaces','wireframeLayout']) {
    delete original.behavior[key]
    delete original.behaviorOwners[key]
  }
  validateSpec(original)
})

test('导图拒绝重复 ID、孤立来源和参数归属、无效检查项与未知字段', async () => {
  const bytes = await fixture()
  for (const corrupt of [
    s => { s.groups[0].features.push(s.groups[0].features[0]) },
    s => { s.groups[0].features[0].sourceIds = ['missing'] },
    s => { s.sources.push({ id: 'empty-decision', title: '测试决定', decision: '' }) },
    s => { s.sources[0].decision = '混用两种资料格式' },
    s => { s.behaviorOwners.screen = 'missing' },
    s => { s.groups[0].features[0].checks = [] },
    s => { s.behavior.overflow = true },
    s => { s.behavior.moduleOrder['lyrics-enabled'].push('module.bogus') },
    s => { s.behavior.model.rangeMin = s.behavior.model.rangeMax }
  ]) {
    const spec = JSON.parse(bytes)
    corrupt(spec)
    assert.throws(() => validateSpec(spec))
  }
})

test('批量修改可先预演，写入后可校验并按原字节撤销', async t => {
  const { root, file, original, patchFile } = await sandbox(t)
  const target = ['apply', patchFile]
  const preview = await run(target, root)
  assert.equal(preview.mode, 'preview')
  assert.deepEqual(await readFile(file), original)
  assert(!(await readdir(root)).includes('.bartoo'))
  const written = await run([...target, '--write'], root)
  assert.equal(written.sha256, preview.sha256)
  assert.equal((await run(['check'], root)).sha256, written.sha256)
  assert.deepEqual(JSON.parse(await readFile(file)).operationMap, sampleMap)
  assert.equal((await run(['impact', 'prototype.boundary'], root)).feature.title, '首末页检查')
  const rollback = ['rollback', written.sha256]
  const undoPreview = await run(rollback, root)
  assert.equal(undoPreview.sha256, written.baseSha256)
  assert.equal((await run(['check'], root)).sha256, written.sha256)
  await assert.rejects(run(['rollback', written.baseSha256, '--write'], root))
  await run([...rollback, '--write'], root)
  assert.deepEqual(await readFile(file), original)
})

test('操作路径全树 ID 唯一，每条末端回指功能，旧版规格仍可使用', async () => {
  const spec = JSON.parse(await fixture())
  delete spec.operationMap
  validateSpec(spec)
  for (const invalid of [
    { ...sampleMap, id: 'other' },
    { ...sampleMap, children: [sampleMap.children[0], sampleMap.children[0]] },
    { ...sampleMap, children: [{ id: 'BAD', label: '大写 ID', featureId: 'control.volume' }] },
    { ...sampleMap, children: [{ id: 'orphan', label: '没有功能', children: [] }] },
    { ...sampleMap, children: false },
    { ...sampleMap, featureId: 'unknown.feature' },
    { ...sampleMap, kind: 'branch' },
    { ...sampleMap, unknownField: true }
  ]) assert.throws(() => validateSpec({ ...spec, operationMap: invalid }))
  validateSpec({ ...spec, operationMap: sampleMap })
})

test('OPML 将操作与反馈接在同一条路径，功能规则和验收仍可导出', async () => {
  const spec = JSON.parse(await fixture())
  delete spec.operationMap
  const previous = toOutline(spec)
  assert(!previous.includes('_opId='))
  const xml = toOutline({ ...spec, operationMap: sampleMap })
  assert(xml.includes([
    '<outline text="BarToo 电竞音响" _opId="bartoo">',
    '  <outline text="转动 VOL" _opId="vol.turn" _kind="action">',
    '    <outline text="数值 &amp; 音量条" _opId="volume.notice" _kind="feedback" _note="control.volume"/>',
    '  </outline>'
  ].join('\n')))
  assert(xml.includes('<outline text="功能规则与验收" _section="features">'))
  assert.equal(xml.split('<outline text="验收条件">').length, previous.split('<outline text="验收条件">').length)
})

test('基线变化和无效批次不会部分应用', async t => {
  const { root, file, original, patch, patchFile } = await sandbox(t)
  const invoke = () => run(['apply', patchFile, '--write'], root)
  for (const invalid of [
    { ...patch, baseVersion: '100.3.2' },
    { ...patch, baseSha256: '0'.repeat(64) },
    { ...patch, operations: [] },
    { ...patch, operations: [...patch.operations, { op: 'remove-all' }] },
    { ...patch, operations: [{ op: 'set-feature', id: 'prototype.fixtures', changes: { id: 'new' } }] },
    { ...patch, operations: [{ op: 'set-behavior', path: 'behavior.model.missing', value: 1 }] },
    { ...patch, operations: [{ op: 'set-behavior', path: 'behavior.overlayMs', value: -1 }] },
    { ...patch, extra: true }
  ]) {
    await writeFile(patchFile, JSON.stringify(invalid))
    await assert.rejects(invoke())
    assert.deepEqual(await readFile(file), original)
  }
  await writeFile(patchFile, JSON.stringify(patch))
  const updated = JSON.parse(original)
  updated.title += ' B'
  await writeFile(file, JSON.stringify(updated))
  await assert.rejects(invoke(), /基线已变/)
  assert.equal(JSON.parse(await readFile(file)).title, updated.title)
})

test('同时提交同一补丁只会成功一次，损坏的历史无法覆盖当前规范', async t => {
  const { root, file, patchFile } = await sandbox(t)
  const apply = () => run(['apply', patchFile, '--write'], root)
  const results = await Promise.allSettled([apply(), apply()])
  const successes = results.filter(r => r.status === 'fulfilled')
  assert.equal(successes.length, 1)
  const { sha256 } = successes[0].value
  const before = await readFile(file)
  const path = join(root, '.bartoo', 'spec-history', sha256 + '.json')
  const record = JSON.parse(await readFile(path))
  record.previous = Buffer.from('{}').toString('base64')
  await writeFile(path, JSON.stringify(record))
  await assert.rejects(run(['rollback', sha256, '--write'], root), /历史副本/)
  assert.deepEqual(await readFile(file), before)
})
