import { readFileSync, writeFileSync } from 'node:fs'
import { projectSpec, sourceHash } from '../src/developer-i18n.js'

const data = new URL('../src/developer.en.json', import.meta.url)
const spec = JSON.parse(readFileSync(new URL('../public/spec/features.json', import.meta.url), 'utf8'))
const catalog = JSON.parse(readFileSync(data, 'utf8'))
const fields = new Map()
projectSpec(spec, 'en', (key, source) => { fields.set(key, source); return source })

const [action, id, file] = process.argv.slice(2)
if (action === '--set') {
  if (!fields.has(id) || !file) throw Error('Use --set <field-id> <English text file> with an existing field ID.')
  const en = readFileSync(file, 'utf8').trim()
  if (!en) throw Error('The English translation is empty.')
  catalog[id] = { sourceHash:sourceHash(fields.get(id)), en }
  writeFileSync(data, JSON.stringify(catalog, null, 2) + '\n')
} else if (action) {
  throw Error('Usage: node scripts/check-developer-language.mjs [--set <field-id> <English text file>]')
}

const failures = []
for (const [key, source] of fields) {
  const item = catalog[key]
  if (!item?.en?.trim() || sourceHash(source) !== item.sourceHash) failures.push(key + ' — translation needs review')
}
for (const key of Object.keys(catalog)) if (!fields.has(key)) failures.push(key + ' — removed source field')
if (failures.length) {
  console.error(failures.join('\n'))
  process.exitCode = 1
} else {
  console.log(fields.size + ' developer text fields match the reviewed English catalog.')
}
