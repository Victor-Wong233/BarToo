import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { projectSpec } from '../src/developer-i18n.js'
import { toOutline } from '../src/outline.js'

const source = JSON.parse(readFileSync(new URL('../public/spec/features.json', import.meta.url), 'utf8'))
const feature = (spec, id) => spec.groups.flatMap(group => group.features).find(item => item.id === id)

test('reviewed English stays linked to the same features, checks and operation IDs', () => {
  const en = projectSpec(source, 'en')
  const ids = spec => spec.groups.flatMap(g => g.features.map(f => [f.id, f.checks.length]))
  assert.deepEqual(ids(en), ids(source))
  const face = feature(en, 'hardware.face')
  assert.match(face.description, /78%/)
  assert.match(face.description, /three flat keys/i)
  assert.match(face.description, /round vermilion source key/)
  const opml = toOutline(en, 'en')
  assert.doesNotMatch(opml, /\p{Script=Han}|Translation needs review/u)
  assert.match(opml, /_opId="controls.volume.rotate.meter"/)
  assert.deepEqual(projectSpec(source,'de'), en)
  assert.deepEqual(projectSpec(source,'zh-Hans'), source)
})

test('changed source fields show their new text with a translation review notice', () => {
  const edited = structuredClone(source)
  const original = feature(edited,'hardware.face')
  original.description = '已调整外壳'
  original.checks.push('新增验收')
  const face = feature(projectSpec(edited,'en'),'hardware.face')
  assert.equal(face.description, '[Translation needs review] 已调整外壳')
  assert.equal(face.checks.at(-1), '[Translation needs review] 新增验收')
  assert.doesNotMatch(face.title, /needs review/)
  assert.equal(original.description,'已调整外壳')
})
