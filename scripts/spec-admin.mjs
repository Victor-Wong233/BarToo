import { createHash } from 'node:crypto'
import { adminSnapshot, editSpec } from './spec.mjs'

const prefix = '/__spec-admin/'
const maxBody = 4 * 1024 * 1024
const failure = (status, message) => Object.assign(new Error(message), {status})

export function isLocal(req) {
  if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress)) return false
  if (req.headers['sec-fetch-site'] === 'cross-site') return false
  try {
    const host = new URL('http://' + req.headers.host)
    if (!['localhost', '127.0.0.1', '[::1]'].includes(host.hostname) || host.host !== req.headers.host.toLowerCase()) return false
    if (req.headers.origin !== undefined && req.headers.origin !== host.origin) return false
    return true
  } catch { return false }
}

async function readBody(req) {
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw failure(415, '请使用 application/json 提交候选')
  }
  if (Number(req.headers['content-length']) > maxBody) {
    req.resume()
    throw failure(413, '规范候选超过 4 MiB')
  }
  const chunks = []
  let size = 0
  for await (const chunk of req.iterator({destroyOnReturn: false})) {
    size += chunk.length
    if (size > maxBody) {
      req.resume()
      throw failure(413, '规范候选超过 4 MiB')
    }
    chunks.push(chunk)
  }
  let body
  try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')) }
  catch { throw failure(400, '请求正文必须是有效 JSON') }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw failure(400, '请求正文需要 JSON 对象')
  return body
}

export function createSpecAdminMiddleware({root, audit, onWrite}) {
  // A candidate authorizes only the previewed payload and baseline. Entries
  // are expendable because the authoritative undo chain is kept on disk.
  const previews = new Map()
  return async function specAdmin(req, res, next) {
    const path = (req.url ?? '').split('?')[0]
    if (!path.startsWith(prefix)) return next()
    function json(status, value) {
      res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'
      })
      res.end(JSON.stringify(value))
    }
    if (!isLocal(req)) return json(403, {error: '本地规范后台仅接受本机同源请求'})
    const route = path.slice(prefix.length)
    try {
      if (route === 'audit' && audit) return await audit(req, res, next)
      if (route === 'snapshot') {
        if (req.method !== 'GET') throw failure(405, '快照需要 GET')
        return json(200, await adminSnapshot(root))
      }
      if (!['preview', 'apply', 'rollback'].includes(route)) throw failure(404, '未知的规范后台操作')
      if (req.method !== 'POST') throw failure(405, '修改操作需要 POST')
      const body = await readBody(req)
      const undo = route === 'rollback'
      if (undo && (Object.keys(body).length !== 2 || !/^[a-f0-9]{64}$/.test(body.sha256) || typeof body.write !== 'boolean')) {
        throw failure(400, '撤回需要当前 sha256 与布尔值 write')
      }
      const command = undo ? 'rollback' : 'apply'
      const target = undo ? body.sha256 : body
      const write = route === 'apply' || (undo && body.write)
      const key = createHash('sha256').update(command + '\n' + JSON.stringify(target)).digest('hex')
      if (write && !previews.has(key)) throw failure(409, '请先在当前服务中预演同一个候选')
      const result = await editSpec(root, command, target, write, write ? previews.get(key) : undefined)
      if (write) {
        previews.delete(key)
        onWrite?.(result)
      } else {
        previews.delete(key)
        previews.set(key, result.sha256)
        if (previews.size > 128) previews.delete(previews.keys().next().value)
      }
      return json(200, result)
    } catch (error) {
      const status = error.status ?? (error.code === 'ERR_ASSERTION' || error instanceof TypeError ? 400 : 500)
      return json(status, {error: status >= 500 ? '规范后台读取或写入失败，请检查本地文件及权限' : error.message})
    }
  }
}
