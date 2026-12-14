import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { checkKey, findFeatures, findMapResults, flatten, operationRoot, readSaved, suggestions, readDiscussionQuestions } from '../src/workbench.js'

const spec = JSON.parse(await readFile(new URL('../public/spec/features.json', import.meta.url)))
const features = flatten(spec)
const volume = features.find(f => f.id === 'control.volume')

test('讨论稿中的未决选择关联有效功能，已确认选择退出提问区',async()=>{
  const document=await readFile(new URL('../docs/interaction-decisions.md',import.meta.url),'utf8')
  const questions=readDiscussionQuestions(document)
  assert.equal(new Set(questions.map(q=>q.id)).size,questions.length)
  assert(!questions.some(q=>['D01','D02','D03'].includes(q.id)))
  for(const q of questions){
    assert.ok(q.current && q.recommended && q.alternative,q.id)
    assert.notEqual(q.recommended,q.alternative)
    assert(q.featureIds.length && q.featureIds.every(id=>features.some(f=>f.id===id)),q.id)
  }
  assert.equal(readDiscussionQuestions('### 已确认 D01 回签\n- 关联：`nav.onboarding`').length,0)
})

test('search works across ids, group and Chinese rule text', () => {
  assert(findFeatures(features, 'control.volume 音量').some(f => f.id === volume.id))
  assert.equal(findFeatures(features, 'xz-no-results').length, 0)
})
test('map search resolves a branch in its context and preserves direct rule lookups', () => {
  const root = operationRoot(spec)
  const rotation = findMapResults(root, features, 'vol 转动')
  assert(rotation.some(match => match.nodeId === 'controls.volume.rotate' && match.context.includes('实体按键与旋钮')))
  assert(rotation.some(match => match.nodeId === 'controls.volume.hold.progress'))
  const exact = findMapResults(root, features, 'CONTROL.VOLUME')
  assert.equal(exact.length, 1)
  assert.equal(exact[0].featureId, 'control.volume')
  assert(findMapResults(root, features, 'review.drafts').some(match => match.featureId === 'review.drafts'))
})
test('older specifications without operation paths keep their feature navigation', () => {
  const legacy = operationRoot({ groups: spec.groups })
  assert.deepEqual(legacy.children.map(node => node.id), spec.groups.map(group => group.id))
  assert(legacy.children.flatMap(group => group.children).some(node => node.featureId === volume.id))
})
test('draft suggestions respond to typed intent and do not repeat accepted advice', () => {
  const first = suggestions('蓝牙重连', volume)
  assert(first.some(t => t.includes('重连')))
  assert(suggestions('蓝牙重连 ' + first[0], volume).every(t => t !== first[0]))
})
test('changed acceptance text, feature specification and model rules invalidate manual results', () => {
  const before = checkKey(volume, volume.checks[0], spec.behavior)
  assert.notEqual(before, checkKey({ ...volume, description: '新说明' }, volume.checks[0], spec.behavior))
  assert.notEqual(before, checkKey(volume, volume.checks[0], { ...spec.behavior, powerHoldMs: 1200 }))
})
test('broken or inaccessible browser storage permits a fresh session', () => {
  for (const storage of [null, { getItem: () => '{' }, { getItem: () => '{}' }])
    assert.deepEqual(readSaved(storage, 'key', []), [])
})

