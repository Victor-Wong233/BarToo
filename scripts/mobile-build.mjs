import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { build } from 'vite'

export const mobileEntry = 'mobile/index.html'
const publicFiles = [
  'mark.svg', 'licenses/BarToo.txt', 'licenses/qr-notices.txt','licenses/runtime.txt', 'spec/features.json', 'fonts/typography.css', 'fonts/OFL.txt', 'fonts/OFL-lcd-12.txt', 'fonts/bartoo-lcd-12.bin', 'fonts/bartoo-lcd-12-zh-hant.bin', 'fonts/bartoo-lcd-12-ja.bin', 'fonts/bartoo-lcd-10.bin', 'fonts/bartoo-pixel.woff2'
]
export const contentTypes = {
  '.txt':'text/plain; charset=utf-8', '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.mjs':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.json':'application/json; charset=utf-8',
  '.svg':'image/svg+xml', '.png':'image/png', '.webp':'image/webp', '.woff2':'font/woff2', '.bin':'application/octet-stream'
}

async function filesUnder(root, dir) {
  const entries = await readdir(join(root, dir), {withFileTypes:true})
  const files = await Promise.all(entries.map(item => {
    const path = dir + '/' + item.name
    if (item.isDirectory()) return filesUnder(root, path)
    return item.isFile() ? [path] : []
  }))
  return files.flat()
}

async function fingerprint(root) {
  const files = ['vite.config.js', 'package.json', 'package-lock.json', ...publicFiles.map(file=>'public/'+file),
    ...await filesUnder(root, 'mobile'), ...await filesUnder(root, 'src')].sort()
  const parts = await Promise.all(files.map(async file => {
    const bytes = await readFile(join(root, file))
    return file + '\0' + createHash('sha256').update(bytes).digest('hex') + '\n'
  }))
  return createHash('sha256').update(parts.join('')).digest('hex')
}

async function compile(root, digest) {
  // A single mobile entry and write:false keep manual dist builds and live phone sessions independent.
  const bundle = await build({
    root, base:'./', configFile:join(root,'vite.config.js'), logLevel:'silent',
    build:{target:'safari16', write:false, copyPublicDir:false, manifest:false, sourcemap:false,
      rolldownOptions:{input:join(root,mobileEntry)}}
  })
  const files = new Map()
  for (const output of [bundle].flat().flatMap(result=>result.output)) {
    const name = output.fileName
    if (name !== mobileEntry && !/^assets\/[\w.-]+\.(?:js|mjs|css|png|svg|webp|woff2|bin)$/.test(name)) continue
    files.set(name, Buffer.from(output.type === 'chunk' ? output.code : output.source))
  }
  const html = files.get(mobileEntry)?.toString()
  if (!html?.includes('<head>')) throw Error('缺少手机页面入口')
  // Relative JS imports, fonts and the feature spec now all resolve to the same immutable version.
  files.set(mobileEntry, Buffer.from(html.replace('<head>', '<head><base href="/_mobile/'+digest+'/mobile/">')))
  await Promise.all(publicFiles.map(async file => files.set(file,await readFile(join(root,'public',file)))))
  return {digest,files}
}

export function createMobileBuilds(root) {
  const versions = []
  let pending
  async function update() {
    let digest = await fingerprint(root)
    if (versions[0]?.digest === digest) return versions[0]
    for (let attempt = 0; attempt < 3; attempt++) {
      const candidate = await compile(root,digest)
      const after = await fingerprint(root)
      if (after === digest) {
        versions.unshift(candidate)
        if (versions.length > 3) versions.pop()
        return candidate
      }
      digest = after
    }
    throw Error('手机页面仍在保存，请刷新重试')
  }
  return {
    refresh() {
      pending ??= update().finally(()=>{ pending = undefined })
      return pending
    },
    get current() { return versions[0] },
    getVersion(digest) { return versions.find(v=>v.digest===digest) }
  }
}
