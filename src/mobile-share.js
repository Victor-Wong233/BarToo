import { ui } from './shell-i18n.js'
const root = new URL(import.meta.env.BASE_URL, document.baseURI)
const metadata = new URL('mobile-share.json', root)
// A static deployment (GitHub Pages) has no LAN preview service. Its
// mobile-share.json says so with `public: true`, and the code then points at
// the deployed phone simulator next to this page.
const publicAddress = () => new URL('mobile/?auto=1', root).href

function readAddress(value) {
  if (typeof value !== 'string') return null
  try {
    const url = new URL(value)
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
        /^(localhost|127\.|0\.0\.0\.0$|\[::1\]$)/i.test(url.hostname) ||
        !url.pathname.endsWith('/mobile/') || url.searchParams.get('auto') !== '1') return null
    return url.href
  } catch { return null }
}

export function mountMobileShare() {
  const el = name => document.getElementById('mobile-share-' + name)
  const trigger = el('open'), dialog = el('dialog')
  const small = el('thumb'), large = el('large'), link = el('url')
  const start = el('start'), copy = el('copy'), retry = el('retry'), status = el('status')
  const fallback = el('fallback'), fallbackLink = el('fallback-url')
  let address = null, checkedAt = 0, checking = false

  let statusKey = ''
  function feedback(key) {
    statusKey = key
    status.textContent = key ? ui(key) : ''
  }
  window.addEventListener('bartoo:ui-language', () => feedback(statusKey))

  function setFallback(url) {
    fallback.hidden = !url
    if (url) {
      fallbackLink.textContent = fallbackLink.href = url
    } else {
      fallback.open = false
      fallbackLink.removeAttribute('href')
      fallbackLink.textContent = ''
    }
  }

  function clearCode() {
    address = null
    small.hidden = el('code').hidden = copy.hidden = true
    link.removeAttribute('href')
    link.textContent = ''
    setFallback(null)
  }

  async function refresh(launch = false) {
    if (checking) return
    checking = true
    start.disabled = retry.disabled = true
    feedback('waiting')
    try {
      const response = launch
        ? await fetch('/__bartoo/mobile-share/start', {method:'POST', headers:{'Content-Type':'application/json'}, body:'{}'})
        : await fetch(metadata, {cache:'no-store'})
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
        throw Error('Preview status unavailable')
      }
      const data = await response.json()
      const current = data.available ? readAddress(data.url) : data.public === true ? readAddress(publicAddress()) : null
      // The public link works from any network, so the same-Wi-Fi hint does not apply.
      dialog.querySelector('[data-ui=wifi]')?.toggleAttribute('hidden', !data.available && data.public === true)
      if (!current) {
        clearCode()
        start.hidden = !data.canStart
        retry.hidden = false
        feedback('unavailable')
        return
      }
      if (current !== address) {
        const {default:qr} = await import('qrcode')
        await Promise.all([qr.toCanvas(small, current, {scale:2, margin:4}),
          qr.toCanvas(large, current, {scale:6, margin:4})])
      }
      address = current
      link.textContent = link.href = address
      const fallbackAddress = readAddress(data.fallbackUrl)
      setFallback(fallbackAddress !== current ? fallbackAddress : null)
      small.hidden = el('code').hidden = copy.hidden = false
      start.hidden = retry.hidden = true
      feedback('')
    } catch (error) {
      clearCode()
      start.hidden = true
      retry.hidden = false
      feedback('unavailable')
    } finally {
      checkedAt = Date.now()
      checking = false
      start.disabled = retry.disabled = false
    }
  }

  function refreshIfNeeded() {
    if (!trigger.hidden && (!checkedAt || Date.now() - checkedAt > 15000)) void refresh()
  }
  trigger.addEventListener('click', () => {
    dialog.showModal()
    refreshIfNeeded()
  })
  el('close').addEventListener('click', () => dialog.close())
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return
    const box = dialog.getBoundingClientRect()
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close()
  })
  retry.addEventListener('click', () => void refresh())
  start.addEventListener('click', () => void refresh(true))
  async function copyLink(anchor) {
    if (!anchor.hasAttribute('href')) return
    feedback('')
    try {
      await navigator.clipboard.writeText(anchor.href)
      feedback('copied')
    } catch {
      const range = document.createRange()
      range.selectNodeContents(anchor)
      const selected = window.getSelection()
      selected.removeAllRanges()
      selected.addRange(range)
      feedback('manualCopy')
    }
  }
  copy.addEventListener('click', () => void copyLink(link))
  el('fallback-copy').addEventListener('click', () => void copyLink(fallbackLink))
  window.addEventListener('focus', refreshIfNeeded)
  return {
    setActive(active) {
      trigger.hidden = !active
      if (!active && dialog.open) dialog.close()
      if (active) refreshIfNeeded()
    }
  }
}
