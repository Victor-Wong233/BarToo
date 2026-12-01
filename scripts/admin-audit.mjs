import { createHash, randomUUID } from 'node:crypto'
import { execFile } from 'node:child_process'
import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'
import { createPixelFont } from '../src/device/pixel-font.js'
import { run as specCommand } from './spec.mjs'

const exec = promisify(execFile)
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const inputDirs = ['src', 'public', 'specs', 'mobile', 'scripts', 'tests', 'docs', 'reference']
const inputFiles = ['index.html', 'vite.config.js', 'package.json', 'package-lock.json']
const suites = ['controls-review', 'device-config', 'device-wireflow', 'device-words', 'pixel-font', 'spec', 'spec-admin', 'workbench']
const savedFile = root => join(root, '.bartoo', 'admin-audit', 'latest.json')

async function filesBelow(root, dir) {
  const entries = await readdir(join(root, dir), { withFileTypes: true }).catch(error => {
    if (error.code === 'ENOENT') return []
    throw error
  })
  const files = []
  for (const entry of entries) {
    const file = dir + '/' + entry.name
    if (entry.isDirectory()) files.push(...await filesBelow(root, file))
    else if (entry.isFile()) files.push(file)
  }
  return files
}

export async function auditFingerprint(root) {
  const files = [...inputFiles, ...(await Promise.all(inputDirs.map(dir => filesBelow(root, dir)))).flat()].sort()
  const digest = createHash('sha256'), hashes = {}
  for (const file of files) {
    const bytes = await readFile(join(root, file)).catch(error => {
      if (error.code === 'ENOENT') return null
      throw error
    })
    if (!bytes) continue
    hashes[file] = sha(bytes)
    digest.update(file + '\0' + hashes[file] + '\n')
  }
  return { sha256: digest.digest('hex'), files: Object.keys(hashes).length, hashes }
}

export function browserEvidenceState(evidence, fingerprint) {
  if (evidence.workspaceSha256) return evidence.workspaceSha256 === fingerprint.sha256 ? 'matched' : 'stale'
  const pairs = [
    [evidence.map?.sha256, 'public/spec/features.json'], [evidence.modelSha256, 'src/device/model.js'],
    [evidence.verifierSha256, 'scripts/verify-release.mjs'], [evidence.canvasVerifierSha256, 'scripts/check-map-canvas.mjs']
  ]
  return pairs.some(([value, path]) => value && value !== fingerprint.hashes[path]) ? 'stale' : 'partial'
}

async function findBrowserEvidence(root, fingerprint) {
  const files = (await Promise.all(['.bartoo/qa', 'delivery'].map(dir => filesBelow(root, dir)))).flat()
  let latest
  for (const path of files.filter(file => file.endsWith('.json'))) {
    const target = join(root, path)
    let report
    try {
      if ((await stat(target)).size > 2_000_000) continue
      report = JSON.parse(await readFile(target, 'utf8'))
    } catch { continue }
    if (!Array.isArray(report?.steps) || !report.steps.every(step => typeof step?.name === 'string') ||
        !['pass', 'fail'].includes(report.status) || !report.map?.sha256 ||
        !Number.isFinite(Date.parse(report.finished))) continue
    if (latest && Date.parse(latest.finished) >= Date.parse(report.finished)) continue
    latest = {
      path, finished: report.finished, mode: report.mode, status: report.status,
      duration: report.soakMs, cycles: report.cycles, version: report.map.version, failure:report.failure,
      binding: browserEvidenceState(report, fingerprint),
      workspaceSha256: report.workspaceSha256, mapSha256: report.map.sha256,
      steps: report.steps.map(({name, status}) => ({name, status}))
    }
  }
  return latest ?? null
}

async function saveReport(root, report) {
  const file = savedFile(root), temp = file + '.' + randomUUID() + '.tmp'
  await mkdir(dirname(file), { recursive: true })
  try {
    await writeFile(temp, JSON.stringify(report, null, 2) + '\n', {flag:'wx'})
    await rename(temp, file)
  } finally { await rm(temp, {force:true}) }
}

export async function runAdminAudit(root) {
  const initial = await auditFingerprint(root)
  const report = { id: randomUUID(), started: new Date().toISOString(), fingerprint: initial.sha256,
    fileCount: initial.files, specSha256: initial.hashes['public/spec/features.json'], checks: [] }
  async function check(name, action) {
    try { report.checks.push({name, status:'pass', ...await action()}) }
    catch (error) { report.checks.push({name, status:'fail', detail:String(error.message).slice(-1700)}) }
  }
  await check('功能规范与操作图谱', async () => {
    const spec = await specCommand(['check'], root)
    report.version = spec.version
    return {detail:`规范 ${spec.version}，${spec.features} 个功能节点，${spec.checks} 条验收项，${spec.sources} 项来源。`,
      detailEn:`Specification ${spec.version} contains ${spec.features} features, ${spec.checks} acceptance criteria and ${spec.sources} sources.`}
  })
  await check('设备模型、工作台与规范工具回归', async () => {
    // Run only the local, deterministic domain suites. Management integration tests may themselves invoke an audit.
    const tests = suites.map(name => 'tests/' + name + '.test.mjs')
    let output
    try {
      output = (await exec(process.execPath, ['--test', '--test-reporter=tap', ...tests], {
        cwd:root, windowsHide:true, timeout:30000, maxBuffer:1024*1024
      })).stdout
    } catch (error) {
      const failed = String(error.stdout ?? '').split(/\r?\n/).filter(line => line.startsWith('not ok')).slice(0, 8)
      throw new Error(failed.join('\n') || String(error.stderr || error.message).slice(-1500))
    }
    const passed = /^# pass (\d+)/m.exec(output)
    if (!passed || !Number(passed[1])) throw new Error('测试进程未报告通过的用例')
    return {detail:`${suites.length} 组固定测试，${passed[1]} 项通过。覆盖旋钮反馈、设备配置、字库、规范工具、管理后台和工作台草稿。`,
      detailEn:`${passed[1]} tests passed in ${suites.length} suites covering knobs, profiles, fonts, the specification tools, admin and drafts.`}
  })
  await check('设备点阵字库与工作台字体文件', async () => {
    const bin = 'public/fonts/bartoo-pixel-16.bin', web = 'public/fonts/bartoo-pixel.woff2'
    const [raw, woff] = await Promise.all([bin, web].map(file => readFile(join(root,file))))
    if (!createPixelFont(raw).getGlyph('中') || woff.length < 48 || woff.toString('ascii',0,4) !== 'wOF2' ||
        woff.readUInt32BE(8) !== woff.length) throw new Error('中文字形或 WOFF2 文件结构不完整')
    return {detail:`16 × 16 源字库与 WOFF2 文件头通过校验。BIN SHA-256 ${sha(raw)}；WOFF2 SHA-256 ${sha(woff)}。`,
      detailEn:`Verified the native strike and WOFF2 header. BIN SHA-256 ${sha(raw)}. WOFF2 SHA-256 ${sha(woff)}.`}
  })
  const final = await auditFingerprint(root)
  report.checks.push({name:'运行期间工作区一致性', status:initial.sha256 === final.sha256 ? 'pass' : 'fail',
    detailEn:initial.sha256 === final.sha256 ? 'Specification, implementation, tests and assets match.' : 'Inputs changed during the audit. Run it again.',
    detail:initial.sha256 === final.sha256 ? '规范、实现、测试与资源指纹一致。' : '自审期间输入已改变，请重新运行。'})
  report.status = report.checks.every(item => item.status === 'pass') ? 'pass' : 'fail'
  report.finished = new Date().toISOString()
  await saveReport(root, report)
  return report
}

function requestError(statusCode, message) { return Object.assign(new Error(message), {statusCode}) }

async function readEmptyBody(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) throw requestError(415, '自审请求需要使用 JSON')
  if (Number(req.headers['content-length']) > 1024) {
    req.resume()
    throw requestError(413, '请求超出长度限制')
  }
  const chunks = []
  let size = 0
  for await (const chunk of req.iterator({destroyOnReturn:false})) {
    size += chunk.length
    if (size > 1024) {
      req.resume()
      throw requestError(413, '请求超出长度限制')
    }
    chunks.push(chunk)
  }
  const payload = Buffer.concat(chunks).toString('utf8')
  let value
  try { value = JSON.parse(payload) } catch { throw requestError(400, '无效的 JSON') }
  if (!value || Array.isArray(value) || typeof value !== 'object' || Object.keys(value).length) throw requestError(400, '自审只接受空对象')
}

export function createAdminAuditMiddleware({root}) {
  let running = null
  return async (req, res, next) => {
    if (req.url?.split('?')[0] !== '/__spec-admin/audit') return next()
    const send = (status, value) => {
      res.writeHead(status, {'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'})
      res.end(JSON.stringify(value))
    }
    try {
      if (!['GET','POST'].includes(req.method)) return send(405, {error:'不支持该请求方式'})
      if (req.method === 'POST') {
        await readEmptyBody(req)
        running ??= runAdminAudit(root).finally(() => { running = null })
        await running
      }
      const fingerprint = await auditFingerprint(root)
      const saved = await readFile(savedFile(root),'utf8').catch(error => {
        if (error.code === 'ENOENT') return null
        throw error
      })
      const report = saved && JSON.parse(saved)
      send(200, {local:true, running:!!running, fingerprint:fingerprint.sha256, stale:!!report && report.fingerprint !== fingerprint.sha256,
        report, browser:await findBrowserEvidence(root, fingerprint)})
    } catch (error) { send(error.statusCode || 500, {error:String(error.message).slice(0,600)}) }
  }
}
