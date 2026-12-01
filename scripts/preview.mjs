import { spawn } from 'node:child_process'
import { mkdir, open } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'

const root = new URL('../', import.meta.url)
const url = 'http://127.0.0.1:4836/'
async function identify() {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(1200) })
    return (await response.text()).includes('content="BarToo Studio"') ? 'bartoo' : 'occupied'
  } catch { return 'offline' }
}
const existing = await identify()
if (existing === 'occupied') throw Error('端口 4836 已有其他服务。请为本项目选择新端口。')
if (existing === 'offline') {
  await mkdir(new URL('.bartoo/', root), { recursive: true })
  const log = await open(new URL('.bartoo/preview.log', root), 'a')
  const child = spawn(process.execPath, [fileURLToPath(new URL('node_modules/vite/bin/vite.js', root))], {
    cwd: fileURLToPath(root), detached: true, windowsHide: true,
    stdio: ['ignore', log.fd, log.fd],
  })
  child.unref()
  await log.close()
  let ready = false
  for (let attempt = 0; attempt < 40; attempt++) {
    if (await identify() === 'bartoo') { ready = true; break }
    await delay(220)
  }
  if (!ready) throw Error('未收到 BarToo 页面响应。详见 .bartoo/preview.log。')
}
console.log('BarToo Studio ' + url)

