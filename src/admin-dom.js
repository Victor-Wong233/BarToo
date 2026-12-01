import { session, featuresOf } from './admin-session.js'

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag)
  for (const [key,value] of Object.entries(attrs)) {
    if (key.startsWith('on:')) node.addEventListener(key.slice(3),value)
    else if (value !== undefined && value !== null && value !== false) node.setAttribute(key,value === true ? '' : String(value))
  }
  node.append(...children.flat().filter(child => child !== null && child !== undefined))
  return node
}
export const link = (label, href, className) => el('a', {href,class:className}, label)
export const button = (label, action, className) => el('button', {type:'button',class:className,'on:click':action},label)
let fieldNumber = 0
export function field(label, input) {
  const control = input.matches('input, select, textarea') ? input : input.querySelector('input, select, textarea')
  const caption = el('span', {}, label)
  if (control) {
    control.id ||= 'adm-field-' + ++fieldNumber
    caption.id = control.id + '-label'
    if (!control.hasAttribute('aria-label') && !control.hasAttribute('aria-labelledby')) control.setAttribute('aria-labelledby', caption.id)
  }
  return el('label', {class:'adm-field', for:control?.id}, caption, input)
}
export const subhead = label => el('h2',{},label)
export const note = text => el('p',{class:'adm-muted'},text)

// Markdown references are authored relative to the project's docs directory.
// Use the same evidence and feature views in development and in the packaged site.
const localPages = {
  '/docs/admin.md':'#rule/validation',
  '/docs/power-state-memory.md':'#rule/states',
  '/docs/product-evidence.md':'#sources',
  '/public/spec/features.json':'../#map'
}
const linkedDocs = import.meta.glob('../docs/*.md', {eager:true, import:'default', query:'?url&no-inline'})

function markdownHref(target, featureIds) {
  if (!target || /[\u0000-\u001f\u007f\\]/.test(target)) return null
  if (target.startsWith('#')) {
    const id = target.slice(1)
    if (featureIds.has(id)) return '#feature/' + id
    return /^#(?:overview|catalog|features|sources|changes|quality|foundations|components|feedback|resources|pages|layout|rule|feature)(?:\/[\w.-]+)?$/.test(target) ? target : null
  }
  if (target.startsWith('//')) return null
  let url
  try { url = new URL(target, 'https://bartoo-docs.invalid/docs/') } catch { return null }
  if (!['http:', 'https:'].includes(url.protocol)) return null
  const path = url.pathname
  if (['127.0.0.1','localhost','[::1]'].includes(url.hostname) && url.port === '4836') {
    if (/^\/specs\/(?:index\.html)?$/.test(path)) return url.hash ? markdownHref(url.hash, featureIds) : '#overview'
    if (path === '/reference/index.html' || path === '/reference/') return '../reference/'
    if (path === '/') return '../' + url.hash
  }
  if (url.hostname !== 'bartoo-docs.invalid') return url.href
  if (path.endsWith('/spec/features.json') && featureIds.has(url.hash.slice(1))) return '#feature/' + url.hash.slice(1)
  return localPages[path] || linkedDocs['..' + path] || null
}

function inline(text, featureIds) {
  const tokens = /`([^`]+)`|\*\*([^*]+)\*\*|\[([^\]\n]+)\]\(([^()\s]+(?:\([^()\s]*\)[^()\s]*)*)\)/g
  const parts = []
  let end = 0
  for (const match of text.matchAll(tokens)) {
    const [whole, code, strong, label, target] = match
    if (match.index > end) parts.push(text.slice(end, match.index))
    if (code !== undefined) {
      const node = el('code', {}, code)
      parts.push(featureIds.has(code) ? el('a', {href:'#feature/' + code}, node) : node)
    } else if (strong !== undefined) {
      parts.push(el('strong', {}, inline(strong, featureIds)))
    } else {
      const href = markdownHref(target, featureIds)
      if (href) parts.push(el('a', {href}, label))
      else if (target.startsWith('../') || target.startsWith('./')) {
        parts.push(label + '（', el('code', {}, target.replace(/^(?:\.\.\/|\.\/)+/, '')), '）')
      } else parts.push(label)
    }
    end = match.index + whole.length
  }
  if (end < text.length) parts.push(text.slice(end))
  return parts
}

function tableCells(line) {
  const trimmed = line.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '')
  return trimmed.split(/(?<!\\)\|/).map(cell => cell.trim().replace(/\\\|/g, '|'))
}

export function markdown(body) {
  const article = el('article',{class:'adm-markdown'})
  const featureIds = new Set(session.live?.spec ? featuresOf(session.live.spec).map(feature => feature.id) : [])
  const lines = body.split(/\r?\n/)
  let list, code
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]
    const line = raw.trim()
    if (line.startsWith('```')) {
      if (code) code = null
      else { list=null; code = el('pre'); article.append(code) }
      continue
    }
    if (code) { code.append(raw+'\n'); continue }
    if (!line) { list=null; continue }
    if (line.includes('|') && lines[i+1]?.includes('|')) {
      const headers = tableCells(line), separators = tableCells(lines[i+1])
      if (headers.length === separators.length && separators.every(cell => /^:?-{3,}:?$/.test(cell))) {
        const align = separators.map(cell => cell.endsWith(':') ? (cell.startsWith(':') ? 'center' : 'right') : 'left')
        const row = (cells, tag) => el('tr', {}, headers.map((_, col) => {
          const cell = el(tag, {scope:tag === 'th' ? 'col' : undefined}, inline(cells[col] ?? '', featureIds))
          cell.style.textAlign = align[col]
          return cell
        }))
        const rows = el('tbody')
        i++
        while (i+1 < lines.length && lines[i+1].includes('|') && !lines[i+1].trimStart().startsWith('```')) {
          rows.append(row(tableCells(lines[++i]), 'td'))
        }
        const table = el('table', {}, el('thead', {}, row(headers, 'th')), rows)
        table.style.minWidth = Math.min(headers.length * 9, 60) + 'em'
        article.append(el('div', {class:'adm-table-wrap', role:'region', tabindex:0, 'aria-label':headers.join('、')}, table))
        list = null
        continue
      }
    }
    const bullet = /^[-*]\s+|^\d+\.\s+/.exec(line)
    const heading = /^(#{1,6})\s+/.exec(line)
    const text = line.slice((bullet ?? heading)?.[0].length ?? 0)
    const parts = inline(text, featureIds)
    if (bullet) {
      const tag = /^\d/.test(bullet[0]) ? 'OL' : 'UL'
      if (list?.tagName !== tag) { list = el(tag); article.append(list) }
      list.append(el('li',{},parts))
    } else {
      list=null
      article.append(el(heading ? (heading[1].length === 1 ? 'h2' : 'h3') : 'p',{},parts))
    }
  }
  return article
}
