import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import test from 'node:test'
import { auditFingerprint, browserEvidenceState, createAdminAuditMiddleware } from '../scripts/admin-audit.mjs'

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'bartoo-quality-'))
  t.after(async () => {
    assert.equal(dirname(resolve(dir)), resolve(tmpdir()))
    assert.ok(basename(dir).startsWith('bartoo-quality-'))
    await rm(dir, {recursive:true, force:true})
  })
  async function put(path, bytes) {
    const file = join(dir, path)
    await mkdir(dirname(file), {recursive:true})
    await writeFile(file, bytes)
  }
  return {dir, put}
}

test('工作区指纹涵盖实现、规范和测试，排除自审产生的证据', async t => {
  const {dir, put} = await fixture(t)
  await put('public/spec/features.json', '{}')
  await put('src/nested/screen.js', 'A')
  const first = await auditFingerprint(dir)
  assert.equal(first.files, 2)
  await put('.bartoo/admin-audit/latest.json', '{}')
  assert.equal((await auditFingerprint(dir)).sha256, first.sha256)
  await put('src/nested/screen.js', 'B')
  const second = await auditFingerprint(dir)
  assert.notEqual(second.sha256, first.sha256)
  await put('tests/display.test.mjs', '')
  assert.notEqual((await auditFingerprint(dir)).sha256, second.sha256)
  assert.equal(browserEvidenceState({workspaceSha256:first.sha256}, second), 'stale')
  assert.equal(browserEvidenceState({workspaceSha256:second.sha256}, second), 'matched')
  assert.equal(browserEvidenceState({map:{sha256:second.hashes['public/spec/features.json']}}, second), 'partial')
  assert.equal(browserEvidenceState({map:{sha256:'bad'}}, second), 'stale')
})

test('共享并发自审、保存结果、识别过期证据以及限制请求参数', async t => {
  const {dir, put} = await fixture(t)
  const handler = createAdminAuditMiddleware({root:dir})
  const server = createServer((req, res) => handler(req, res, () => res.writeHead(404).end()))
  await new Promise(done => server.listen(0, '127.0.0.1', done))
  try {
    const url = 'http://127.0.0.1:' + server.address().port + '/__spec-admin/audit'
    const post = (body, type = 'application/json') => fetch(url, {method:'POST', headers:{'content-type':type}, body})
    assert.equal((await (await fetch(url)).json()).report, null)
    assert.equal((await fetch(url, {method:'PUT'})).status, 405)
    assert.equal((await post('{}', 'text/plain')).status, 415)
    assert.equal((await post('{')).status, 400)
    assert.equal((await post('{"path":"custom"}')).status, 400)
    assert.equal((await post('z'.repeat(1025))).status, 413)
    const [left, right] = await Promise.all([post('{}'), post('{}')])
    const a = await left.json(), b = await right.json()
    assert.equal(left.status, 200)
    assert.equal(right.status, 200)
    assert.equal(a.report.id, b.report.id)
    assert.equal(a.report.status, 'fail')
    assert.equal(a.stale, false)
    const disk = JSON.parse(await readFile(join(dir, '.bartoo/admin-audit/latest.json'), 'utf8'))
    assert.deepEqual(disk, a.report)
    await put('public/spec/features.json', '{}')
    const fullHash = (await auditFingerprint(dir)).sha256
    const candidate = {status:'pass', map:{sha256:'abc'}, steps:[{name:'browser',status:'pass'}],
      mode:'single-cycle', finished:'2026-11-20T00:00:00Z', workspaceSha256:fullHash}
    await put('.bartoo/qa/a.json', JSON.stringify(candidate))
    await put('delivery/historical.json', JSON.stringify({...candidate, finished:'2025-01-01T00:00:00Z'}))
    await put('.bartoo/qa/broken.json', '{broken')
    const updated = await (await fetch(url)).json()
    assert.equal(updated.stale, true)
    assert.equal(updated.browser.path, '.bartoo/qa/a.json')
    assert.equal(updated.browser.binding, 'matched')
    await put('src/colors.css', '/* change */')
    assert.equal((await (await fetch(url)).json()).browser.binding, 'stale')
  } finally {
    await new Promise(done => server.close(done))
  }
})
