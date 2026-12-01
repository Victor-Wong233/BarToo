import { spawn } from 'node:child_process'
import { mkdir, open } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'
import { checkoutHeader, checkoutId, devPort } from './dev-port.mjs'

const root = new URL('../', import.meta.url)
const id = checkoutId(fileURLToPath(root))
// 'mine' only when the server answering is this checkout's own. Another
// worktree's BarToo on the same port counts as someone else's.
async function identify(port) {
  try {
    const response = await fetch('http://127.0.0.1:' + port + '/', { signal: AbortSignal.timeout(1200) })
    return response.headers.get(checkoutHeader) === id ? 'mine' : 'occupied'
  } catch { return 'offline' }
}

let port = devPort()
let state = await identify(port)
if (state !== 'mine') {
  await mkdir(new URL('.bartoo/', root), { recursive: true })
  const log = await open(new URL('.bartoo/preview.log', root), 'a')
  // vite.config.js picks a free port (or BARTOO_PORT) and records it.
  const child = spawn(process.execPath, [fileURLToPath(new URL('node_modules/vite/bin/vite.js', root))], {
    cwd: fileURLToPath(root), detached: true, windowsHide: true,
    stdio: ['ignore', log.fd, log.fd],
  })
  child.unref()
  await log.close()
  let exited = false
  child.once('exit', () => { exited = true })
  for (let attempt = 0; attempt < 40 && !exited; attempt++) {
    await delay(220)
    port = devPort()
    if (await identify(port) === 'mine') { state = 'mine'; break }
  }
  if (state !== 'mine') throw Error('未收到本项目 BarToo 页面响应。详见 .bartoo/preview.log。')
}
console.log('BarToo Studio http://127.0.0.1:' + port + '/')
