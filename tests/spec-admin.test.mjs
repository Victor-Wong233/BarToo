import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createServer, get } from 'node:http'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'
import { createSpecAdminMiddleware } from '../scripts/spec-admin.mjs'
import { validateSpec } from '../scripts/spec.mjs'

async function sandbox(t) {
  const root = await mkdtemp(join(tmpdir(), 'bartoo-admin-test-'))
  const file = join(root, 'public', 'spec', 'features.json')
  const bytes = await readFile(new URL('../public/spec/features.json', import.meta.url))
  const original = Buffer.concat([bytes, Buffer.from(' \r\n')])
  await mkdir(dirname(file), {recursive: true})
  await writeFile(file, original)
  const changes = []
  const middleware = createSpecAdminMiddleware({root, onWrite: result => changes.push(result)})
  const server = createServer((req, res) => middleware(req, res, () => res.writeHead(404).end()))
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const url = 'http://127.0.0.1:' + server.address().port + '/__spec-admin/'
  t.after(async () => {
    await new Promise(resolve => server.close(resolve))
    assert.equal(dirname(resolve(root)), resolve(tmpdir()))
    await rm(root, {recursive:true, force:true})
  })
  const post = (path, body, headers) => fetch(url + path, {method:'POST',
    headers:{'Content-Type':'application/json', ...headers}, body:JSON.stringify(body)})
  const snapshot = async () => (await fetch(url + 'snapshot')).json()
  return {root, url, file, original, changes, post, snapshot}
}

function nextPatch(state, operations) {
  const [major, minor, patch] = state.version.split('.')
  return {baseVersion:state.version, baseSha256:state.sha256, version:[major,minor,BigInt(patch)+1n].join('.'), operations}
}

test('预演与写入绑定同一批参数，检测并发，兼容旧历史并可逐字节撤回', async t => {
  const {root, file, original, changes, snapshot, post} = await sandbox(t)
  const initial = await snapshot()
  assert.equal(initial.canRollback, false)
  const patch = nextPatch(initial, [
    {op:'set-standard', id:'typography', value:'## 现用字库\n\n正文已由测试修订。'},
    {op:'set-source', id:'ui', changes:{title:'测试中的资料修订'}}
  ])
  assert.equal((await post('apply', patch)).status, 409)
  const preview = await (await post('preview', patch)).json()
  assert.equal(preview.mode, 'preview')
  assert.deepEqual(await readFile(file), original)
  assert.equal((await post('apply', {...patch, operations:patch.operations.slice(1)})).status, 409)
  const writes = await Promise.all([post('apply',patch), post('apply',patch)])
  assert.deepEqual(writes.map(r => r.status).sort(), [200,409])
  assert.equal(changes.length, 1)
  let updated = await snapshot()
  assert.equal(updated.sha256, preview.sha256)
  assert.equal(updated.spec.standardTexts.typography, patch.operations[0].value)
  assert.equal(updated.canRollback, true)
  assert.deepEqual(new Set(updated.history[0].changed), new Set(['standard.typography','ui']))
  assert.equal((await post('preview', patch)).status, 409)
  const history = join(root, '.bartoo', 'spec-history', updated.sha256 + '.json')
  const legacy = JSON.parse(await readFile(history, 'utf8'))
  delete legacy.at
  await writeFile(history, JSON.stringify(legacy))
  updated = await snapshot()
  assert.equal(updated.history[0].from, initial.version)
  assert.equal(updated.history[0].at, undefined)
  assert.equal((await post('rollback', {sha256:updated.sha256, write:true})).status, 409)
  const undo = await (await post('rollback', {sha256:updated.sha256, write:false})).json()
  assert.equal(undo.sha256, initial.sha256)
  const alternate = Buffer.concat([original, Buffer.from('\n')])
  await writeFile(history, JSON.stringify({...legacy,
    before:createHash('sha256').update(alternate).digest('hex'), previous:alternate.toString('base64')}))
  assert.equal((await post('rollback', {sha256:updated.sha256, write:true})).status, 409)
  assert.equal((await snapshot()).sha256, updated.sha256)
  await writeFile(history, JSON.stringify(legacy))
  const result = await (await post('rollback', {sha256:updated.sha256, write:true})).json()
  assert.equal(result.mode, 'written')
  assert.deepEqual(await readFile(file), original)
  assert.equal((await snapshot()).canRollback, false)
  assert.equal(changes.length, 2)
})

test('规范服务校验本机来源、提交格式、损坏历史与批次中无效的正文', async t => {
  const {root, url, file, original, snapshot, post} = await sandbox(t)
  assert.equal((await fetch(url+'snapshot', {headers:{Origin:'https://example.com'}})).status, 403)
  assert.equal((await fetch(url+'snapshot', {headers:{'Sec-Fetch-Site':'cross-site'}})).status, 403)
  const foreignHost = await new Promise((resolve, reject) => {
    get(url + 'snapshot', {headers:{Host:'other.local'}}, response => {
      response.resume()
      resolve(response.statusCode)
    }).on('error', reject)
  })
  assert.equal(foreignHost, 403)
  assert.equal((await fetch(url+'unknown')).status, 404)
  assert.equal((await fetch(url+'apply')).status, 405)
  assert.equal((await post('preview', {}, {'Content-Type':'text/plain'})).status, 415)
  assert.equal((await post('preview', {text:'x'.repeat(4*1024*1024)})).status, 413)
  const state = await snapshot()
  for (const [id, value] of [['unknown','文本'], ['color','  ']]) {
    assert.equal((await post('preview', nextPatch(state, [{op:'set-standard',id,value}]))).status, 400)
  }
  const appearance = {accent:'#123456', text:'#ABCDEF', muted:'#111111', selection:'#384654'}
  const legacy = structuredClone(state.spec)
  delete legacy.behavior.appearance
  delete legacy.behaviorOwners.appearance
  validateSpec(legacy)
  legacy.behavior.appearance = appearance
  assert.throws(() => validateSpec(legacy))
  legacy.behaviorOwners.appearance = 'hardware.screen'
  validateSpec(legacy)
  assert.equal((await post('preview', nextPatch(state,[{op:'set-behavior',path:'behavior.appearance',value:{...appearance,accent:'#fff'}}]))).status, 400)
  assert.deepEqual(await readFile(file), original)
  const history = join(root, '.bartoo','spec-history')
  await mkdir(history,{recursive:true})
  await writeFile(join(history,state.sha256+'.json'), '{}')
  const broken = await snapshot()
  assert.equal(broken.canRollback,false)
  assert.match(broken.historyWarning,/历史副本/)
  assert.equal((await post('rollback',{sha256:state.sha256,write:false})).status,409)
})

test('旧规范可一次声明颜色归属与正文，撤回后恢复原始无字段格式', async t => {
  const {snapshot,post,file} = await sandbox(t)
  const {spec} = await snapshot()
  delete spec.standardTexts
  delete spec.behavior.appearance
  delete spec.behaviorOwners.appearance
  const bytes = JSON.stringify(spec, null, 2) + '\r\n'
  await writeFile(file, bytes)
  const state = await snapshot()
  const color = {accent:'#aa0011', text:'#fbfbfb', muted:'#999999', selection:'#363636'}
  const patch = nextPatch(state, [
    {op:'set-behavior',path:'behavior.appearance',value:color},
    {op:'set-standard',id:'color',value:'示例色表'}
  ])
  assert.equal((await post('preview',patch)).status,200)
  assert.equal((await post('apply',patch)).status,200)
  const updated = await snapshot()
  assert.equal(updated.spec.behaviorOwners.appearance,'hardware.screen')
  assert.deepEqual(updated.spec.behavior.appearance,color)
  assert.equal(updated.spec.standardTexts.color,'示例色表')
  assert.equal((await post('rollback',{sha256:updated.sha256,write:false})).status,200)
  assert.equal((await post('rollback',{sha256:updated.sha256,write:true})).status,200)
  assert.equal(await readFile(file,'utf8'),bytes)
})
