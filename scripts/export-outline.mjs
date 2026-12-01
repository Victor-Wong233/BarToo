import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { toOutline } from '../src/outline.js'

const spec = JSON.parse(await readFile(new URL('../public/spec/features.json', import.meta.url)))
const output = resolve(process.argv[2] ?? '.bartoo/exports/BarToo-' + spec.version + '.opml')
await mkdir(dirname(output), { recursive: true })
await writeFile(output, toOutline(spec))
console.log(output)

