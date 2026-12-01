import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { hostname } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { promisify } from 'node:util'
import { isLocal } from './spec-admin.mjs'
import { lanAddress, mobileIdentity } from './mobile-network.mjs'

const execute = promisify(execFile)

async function addressFor(root, defaultPort) {
  let last
  try { last = JSON.parse(await readFile(join(root, '.bartoo', 'mobile-listener.json'), 'utf8')) } catch {}
  if (last?.host && Number.isInteger(last.port) && last.port > 0 && last.port <= 65535) {
    try { return {host:await lanAddress(last.host), port:last.port} } catch {}
  }
  return {host:await lanAddress(), port:defaultPort}
}

async function status(root, {host, port}) {
  const fallbackUrl = 'http://' + host + ':' + port + '/mobile/?auto=1'
  const name = hostname().split('.')[0].toLowerCase()
  const url = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(name)
    ? 'http://' + name + '.local:' + port + '/mobile/?auto=1' : fallbackUrl
  try {
    const response = await fetch(fallbackUrl, {method:'HEAD', redirect:'manual', signal:AbortSignal.timeout(1500)})
    if (response.ok && response.headers.get('x-bartoo-mobile') === mobileIdentity(root)) {
      if (response.headers.get('x-bartoo-preview-mode') === 'on-demand')
        return {available:true, url, fallbackUrl, canStart:false}
      return {available:false, canStart:true, message:'请更新手机预览以启用刷新同步。'}
    }
    if (response.status !== 503) return {available:false, canStart:false, message:'该端口由其他服务使用。请在电脑重新启动 BarToo 手机预览。'}
  } catch {}
  return {available:false, canStart:true, message:'在这台电脑启动手机预览后即可扫码。'}
}

export function createMobileShareMiddleware(root, {port: defaultPort = 4837} = {}) {
  let starting, checking
  const check = async () => status(root, await addressFor(root, defaultPort))
  async function start() {
    const address = await addressFor(root, defaultPort)
    const before = await status(root, address)
    if (!before.canStart) return before
    const options = {cwd:root, windowsHide:true, timeout:90000, maxBuffer:2*1024*1024}
    try {
      await execute(process.execPath, [join(root,'scripts/mobile-lan.mjs'), '--host', address.host, '--port', String(address.port)], options)
    } catch (error) {
      // The detached listener can become ready even if the short-lived launcher exits early.
      for (let attempt = 0; attempt < 6; attempt++) {
        const result = await status(root, address)
        if (result.available) return result
        await delay(200)
      }
      throw error
    }
    return status(root, address)
  }
  return async (req, res, next) => {
    const path = req.url?.split('?')[0]
    if (path !== '/mobile-share.json' && path !== '/__bartoo/mobile-share/start') return next()
    const send = (code, data) => {
      res.writeHead(code, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'})
      res.end(JSON.stringify(data))
    }
    if (!isLocal(req)) return send(403, {available:false, canStart:false, message:'请在电脑的本地工作台打开扫码入口。'})
    try {
      if (path === '/mobile-share.json' && req.method === 'GET') {
        checking ??= check().finally(() => { checking = null })
        return send(200, await checking)
      }
      if (path === '/__bartoo/mobile-share/start' && req.method === 'POST') {
        if (!req.headers.origin || req.headers.origin !== 'http://' + req.headers.host) return send(403, {available:false, canStart:false})
        starting ??= start().finally(() => { starting = null })
        return send(200, await starting)
      }
      send(405, {available:false, canStart:false})
    } catch (error) {
      const message = path === '/mobile-share.json' ? '请检查电脑是否连接局域网。' : '请检查电脑的局域网连接，并在工作台重试。'
      console.warn('BarToo 手机预览：' + error.message)
      send(200, {available:false, canStart:true, message})
    }
  }
}
