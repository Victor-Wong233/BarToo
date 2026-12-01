// Each checkout (main clone or git worktree) gets its own local preview port,
// so two tasks can run their simulators side by side without one silently
// showing the other's code.
import { readFileSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mobileIdentity } from './mobile-network.mjs'

export const DEFAULT_PORT = 4836
// Step by two: port + 1 is reserved for that checkout's phone preview.
const STEP = 2
const ATTEMPTS = 20
export const checkoutHeader = 'X-BarToo-Checkout'
const repoRoot = fileURLToPath(new URL('../', import.meta.url))
const stateFile = root => join(root, '.bartoo', 'dev-port.json')

export const checkoutId = (root = repoRoot) => mobileIdentity(resolve(root))

export function envPort() {
  const raw = process.env.BARTOO_PORT
  if (raw === undefined || raw === '') return undefined
  const port = Number(raw)
  if (!Number.isInteger(port) || port < 1 || port > 65534) throw Error('BARTOO_PORT 必须是 1–65534 之间的整数')
  return port
}

function canListen(port) {
  return new Promise(done => {
    const probe = createServer()
    probe.once('error', () => done(false))
    probe.listen(port, '127.0.0.1', () => probe.close(() => done(true)))
  })
}

// BARTOO_PORT wins. Otherwise take the first free port of 4836, 4838, 4840 ...
export async function pickDevPort() {
  const fixed = envPort()
  if (fixed) return fixed
  for (let i = 0, port = DEFAULT_PORT; i < ATTEMPTS; i++, port += STEP)
    if (await canListen(port)) return port
  throw Error('4836 起的 ' + ATTEMPTS + ' 个端口都被占用。请用 BARTOO_PORT 指定端口。')
}

export async function recordDevPort(root, port) {
  await mkdir(join(root, '.bartoo'), { recursive: true })
  await writeFile(stateFile(root), JSON.stringify({ port }) + '\n')
}

// The port this checkout's dev server last used, for scripts that talk to it.
export function devPort(root = repoRoot) {
  const fixed = envPort()
  if (fixed) return fixed
  try {
    const { port } = JSON.parse(readFileSync(stateFile(root), 'utf8'))
    if (Number.isInteger(port) && port > 0 && port < 65535) return port
  } catch {}
  return DEFAULT_PORT
}

export const mobilePort = (root = repoRoot) => devPort(root) + 1

export const localUrl = (path = '/', root = repoRoot) => 'http://127.0.0.1:' + devPort(root) + path
