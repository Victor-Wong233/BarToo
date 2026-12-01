import { shellMessages } from '../src/shell-words.js'
import { spawn } from 'node:child_process'
import { mkdir, open, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import { extname, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { contentTypes, createMobileBuilds, mobileEntry } from './mobile-build.mjs'
import { isLanAddress, lanAddress, mobileIdentity } from './mobile-network.mjs'
import { mobilePort } from './dev-port.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const identity = mobileIdentity(root)
const { values } = parseArgs({ options: {
  host: { type: 'string' }, port: { type: 'string', default: String(mobilePort()) }, serve: { type: 'boolean' }
} })
const port = Number(values.port)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('请输入有效的 TCP 端口')
const protocol = 'on-demand'
const host = await lanAddress(values.host)
const mobileUrl = ip => 'http://' + ip + ':' + port + '/mobile/?auto=1'

async function recordListener(ip) {
  const state = join(root, '.bartoo')
  await mkdir(state, {recursive:true})
  await writeFile(join(state, 'mobile-listener.json'), JSON.stringify({host:ip,port}) + '\n')
}

// Keep this page independent of the build that just failed.
function mobileBuildErrorPage() {
  const labels = Object.fromEntries(Object.entries(shellMessages).map(([id, copy]) =>
    [id, {title:copy.mobile, message:copy.zoomFail}]))
  const serialized = JSON.stringify(labels).replaceAll('<', '\\u003c')
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>BarToo · Mobile simulator</title></head><body>
<main><h1>Mobile simulator</h1><p>Could not load the simulator. Refresh and try again.</p></main>
<script>
  const messages = ${serialized};
  try {
    const id = localStorage.getItem('bartoo.ui.locale.v1');
    if (Object.hasOwn(messages, id)) {
      document.documentElement.lang = id;
      document.querySelector('h1').textContent = messages[id].title;
      document.querySelector('p').textContent = messages[id].message;
      document.title = 'BarToo · ' + messages[id].title;
    }
  } catch {}
</script></body></html>`
}

if (values.serve) {
  const builds = createMobileBuilds(root)
  async function serve(req, res) {
    res.setHeader('X-BarToo-Mobile', identity)
    res.setHeader('X-BarToo-Preview-Mode', protocol)
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    if (!['GET','HEAD'].includes(req.method)) return res.writeHead(405, {Allow:'GET, HEAD'}).end()
    const queryAt = req.url.indexOf('?')
    const path = queryAt < 0 ? req.url : req.url.slice(0,queryAt)
    if (path === '/' || path === '/mobile') {
      const query = queryAt < 0 ? '' : req.url.slice(queryAt)
      return res.writeHead(302, {Location:'/mobile/'+query}).end()
    }
    const entry = path === '/mobile/' || path === '/' + mobileEntry
    try {
      // Health probes never trigger a build. The next actual navigation always checks the source.
      if (entry && req.method === 'HEAD') return res.writeHead(200, {'Content-Type':contentTypes['.html']}).end()
      const versioned = /^\/_mobile\/([0-9a-f]{64})\/(.+)$/.exec(path)
      const file = entry ? mobileEntry : versioned ? versioned[2] : path.slice(1)
      const snapshot = entry ? await builds.refresh() : versioned ? builds.getVersion(versioned[1]) : builds.current
      const body = snapshot?.files.get(file)
      if (!body) return res.writeHead(404).end()
      if (versioned) res.setHeader('Cache-Control','private, max-age=31536000, immutable')
      res.writeHead(200, {'Content-Type':contentTypes[extname(file)],'Content-Length':body.length})
      res.end(req.method === 'HEAD' ? undefined : body)
    } catch (error) {
      console.error('手机页面构建失败:',error.message)
      res.writeHead(503, {'Content-Type':contentTypes['.html'],'Retry-After':'1'}).end(mobileBuildErrorPage())
    }
  }

  // Remain attached to the same hardware interface if DHCP assigns it another address.
  const network = Object.entries(networkInterfaces()).find(([, ips])=>ips.some(ip=>ip.address===host))?.[0]
  if (!network) throw Error('局域网网卡已断开，请重试')
  let active, activeIp
  async function listen(ip) {
    const next = createServer(serve)
    await new Promise((resolve,reject)=>{
      next.once('error',reject)
      next.listen(port,ip,()=>{next.removeListener('error',reject);resolve()})
    })
    const old = active
    active = next
    activeIp = ip
    old?.close()
    await recordListener(ip)
    console.log('BarToo 手机模拟器 ' + mobileUrl(ip))
  }
  await listen(host)
  let reconnecting = false
  setInterval(async ()=>{
    if (reconnecting) return
    reconnecting = true
    try {
      const addresses = (networkInterfaces()[network] ?? []).filter(ip=>ip.family === 'IPv4' && !ip.internal && isLanAddress(ip.address))
      if (addresses.some(ip=>ip.address===activeIp)) return
      if (addresses.length) await listen(addresses[0].address)
      else if (active) {
        active.close()
        active = undefined
        activeIp = undefined
      }
    } catch (error) { console.error('等待局域网网卡重连:',error.message) }
    finally { reconnecting = false }
  }, 5000)
} else {
  async function identify() {
    try {
      const res = await fetch(mobileUrl(host), {method:'HEAD',signal:AbortSignal.timeout(1500),redirect:'manual'})
      if (res.headers.get('X-BarToo-Mobile') !== identity) return 'occupied'
      return res.ok && res.headers.get('X-BarToo-Preview-Mode') === protocol ? 'ready' : 'legacy'
    } catch { return 'offline' }
  }
  let state = await identify()
  if (state === 'offline') {
    await mkdir(join(root, '.bartoo'), {recursive:true})
    const log = await open(join(root, '.bartoo', 'mobile-lan.log'), 'a')
    try {
      const child = spawn(process.execPath, [fileURLToPath(import.meta.url), '--serve', '--host', host, '--port', String(port)], {
        cwd:root, detached:true, windowsHide:true, stdio:['ignore', log.fd, log.fd]
      })
      child.unref()
    } finally { await log.close() }
    for (let i=0; i<80 && state==='offline'; i++) {
      await delay(180)
      state = await identify()
    }
  }
  if (state === 'legacy') throw Error('该端口运行的是较早版本的 BarToo 手机预览。请重启本项目手机预览。')
  if (state === 'occupied') throw Error('端口 ' + port + ' 已有其他服务，请使用 --port 另选端口。')
  if (state !== 'ready') throw Error('手机模拟器未就绪，请查看 .bartoo/mobile-lan.log')
  await recordListener(host)
  console.log('手机连接同一局域网，在 Safari 打开 ' + mobileUrl(host))
}
