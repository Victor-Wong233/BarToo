import { readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

const root = new URL('../',import.meta.url)
const asset = await readFile(new URL('src/device/front-panel.svg',root),'utf8')
const start = '<!-- shared front panel -->', end = '<!-- end shared front panel -->'
const artwork = start+'\n<g transform="translate(48 179) scale(1.07619)">\n'+asset.trim()+'\n</g>\n'+end
const write = process.argv.includes('--write')
for (const name of ['controls.svg','controls.zh-Hans.svg']) {
  const path = new URL('public/reference/'+name,root)
  const old = await readFile(path,'utf8')
  const first = old.indexOf(start), last = old.indexOf(end)
  if (first < 0 || last < first) throw Error(name+' is missing the panel boundary')
  const updated = old.slice(0,first)+artwork+old.slice(last+end.length)
  if (updated !== old) {
    if (!write) throw Error(name + ' differs from the simulator. Run npm run panel:sync.')
    await writeFile(path,updated)
  }
}
const path = new URL('public/spec/features.json',root)
const source = await readFile(path,'utf8')
const spec = JSON.parse(source)
const evidence = spec.sources.find(item=>item.file==='reference/controls.svg')
const digest = createHash('sha256').update(await readFile(new URL('public/'+evidence.file,root))).digest('hex')
if (evidence.sha256 !== digest) {
  if (!write) throw Error('Control reference digest is out of date. Run npm run panel:sync.')
  // Preserve the canonical specification formatting and every unrelated decision.
  const serialized = source.replace('"sha256": "' + evidence.sha256 + '"','"sha256": "' + digest + '"')
  if (serialized === source || !JSON.parse(serialized).sources.some(item=>item.id===evidence.id && item.sha256===digest)) throw Error('Unable to update source digest')
  await writeFile(path,serialized)
}
console.log('Verified the shared front panel in both reference sheets.')
