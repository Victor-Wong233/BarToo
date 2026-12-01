import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstat, readFile, readdir } from 'node:fs/promises'
import { extname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const excluded = new Set(['node_modules', '.git', '.bartoo', 'dist', '__pycache__', 'test-results', 'playwright-report'])
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const policy = process.env.BARTOO_AUDIT_POLICY
  ? JSON.parse(await readFile(resolve(process.env.BARTOO_AUDIT_POLICY), 'utf8')) : {}
const words = (policy.terms || []).map(s => s.toLowerCase())
const hashes = new Set(policy.hashes || [])
const failures = []
let files = 0, diagrams = 0, screenshots = 0
function inspectText(text, name) {
  const lower = text.toLowerCase()
  if (words.some(term => lower.includes(term))) failures.push(name + ' — restricted reference')
  if (/(?:[A-Z]:[\\/](?:Users|Documents and Settings)[\\/]|-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----)/i.test(text))
    failures.push(name + ' — local identity or credential')
}
function inspectPng(bytes, name) {
  assert.equal(bytes.readUInt32BE(0), 0x89504e47, name)
  let pos = 8, finished = false
  while (pos + 12 <= bytes.length) {
    const size = bytes.readUInt32BE(pos), tag = bytes.toString('ascii', pos + 4, pos + 8)
    assert(pos + size + 12 <= bytes.length, name + ' invalid PNG chunk')
    if (['eXIf','tEXt','zTXt','iTXt','tIME'].includes(tag)) failures.push(name + ' — embedded PNG metadata')
    pos += size + 12
    if (tag === 'IEND') { finished = true; break }
  }
  assert(finished && pos === bytes.length, name + ' invalid PNG ending')
}
async function walk(directory, built = false) {
  for (const entry of await readdir(directory, {withFileTypes:true})) {
    if (!built && directory === root && excluded.has(entry.name)) continue
    const path = join(directory, entry.name), name = relative(root, path).replaceAll('\\','/')
    if (entry.isSymbolicLink()) { failures.push(name + ' — symlink'); continue }
    inspectText(name, name)
    if (entry.isDirectory()) { await walk(path, built); continue }
    const bytes = await readFile(path), ext = extname(name).toLowerCase()
    files++
    if (hashes.has(hash(bytes))) failures.push(name + ' — excluded asset digest')
    if (['.pdf','.doc','.docx','.psd','.zip','.jpg','.jpeg','.webp','.ttf','.otf','.map','.env','.log'].includes(ext) || /(^|\/)(?:\.env(?:\.|$)|\.DS_Store$)/.test(name))
      failures.push(name + ' — review required before distributing this file type')
    if (ext === '.png') { inspectPng(bytes, name); screenshots++; continue }
    if (ext === '.woff2' || ext === '.bin') continue
    const content = bytes.toString('utf8')
    inspectText(content,name)
    if (ext === '.svg') {
      diagrams++
      if (/<(?:metadata|image|script)\b|(?:https?:|data:)\/\/[^"']*\.(?:png|jpg)/i.test(content)) failures.push(name + ' — embedded or external SVG content')
    }
  }
}
assert.deepEqual(await readFile(join(root, 'LICENSE')), await readFile(join(root, 'public/licenses/BarToo.txt')), 'Distribution license differs from source')
await walk(root)
const dist = join(root, 'dist')
if ((await lstat(dist).catch(() => null))?.isDirectory()) await walk(dist, true)
const spec = JSON.parse(await readFile(join(root, 'public/spec/features.json'), 'utf8'))
for (const source of spec.sources.filter(source => source.file)) {
  assert.equal(hash(await readFile(join(root,'public',source.file))),source.sha256, 'Diagram source digest: ' + source.id)
}
if (failures.length) { console.error([...new Set(failures)].join('\n')); process.exitCode = 1 }
else console.log(JSON.stringify({ status:'pass', files, svg:diagrams, png:screenshots, externalPolicy:Boolean(process.env.BARTOO_AUDIT_POLICY) }))
