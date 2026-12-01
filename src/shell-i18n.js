import { localizeDevice } from './device/device-words.js'
import { shellMessages } from './shell-words.js'

const storageKey = 'bartoo.ui.locale.v1'
let locale = 'en'
try {
  const saved = localStorage.getItem(storageKey)
  if (Object.hasOwn(shellMessages, saved)) locale = saved
} catch {}
if (typeof document !== 'undefined') document.documentElement.lang = locale

export const getUiLocale = () => locale
export const word = value => localizeDevice(value, locale)
export function ui(key, params = {}) {
  const message = key.startsWith('@') ? word(key.slice(1)) : shellMessages[locale][key]
  if (typeof message !== 'string') throw Error('Unknown interface message: ' + key)
  return message.replace(/\{(\w+)\}/g, (match, name) => params[name] ?? match)
}

export function translateShell(root = document) {
  for (const [attribute, target] of [['data-ui', 'textContent'], ['data-ui-aria', 'aria-label'], ['data-ui-title', 'title'], ['data-ui-placeholder','placeholder']]) {
    const selector = '[' + attribute + ']'
    const nodes = root.querySelectorAll(selector)
    for (const el of root.matches?.(selector) ? [root, ...nodes] : nodes) {
      const value = ui(el.getAttribute(attribute), el.dataset)
      if (target === 'textContent') el.textContent = value
      else el.setAttribute(target, target === 'aria-label' && el.dataset.uiAriaPrefix ? el.dataset.uiAriaPrefix + ' · ' + value : value)
    }
  }
}

export function setUiLocale(id) {
  if (!Object.hasOwn(shellMessages, id)) return
  locale = id
  try { localStorage.setItem(storageKey, id) } catch {}
  document.documentElement.lang = id
  document.querySelectorAll('select[data-ui-language]').forEach(select => { select.value = id })
  translateShell()
  window.dispatchEvent(new CustomEvent('bartoo:ui-language', { detail: id }))
}

export function installUiLanguage(spec) {
  document.documentElement.lang = locale
  const locales = spec.behavior.locales
  for (const select of document.querySelectorAll('select[data-ui-language]')) {
    select.replaceChildren(...locales.map(item => {
      const option = new Option(item.label, item.id)
      option.lang = item.id
      return option
    }))
    select.value = locale
    select.addEventListener('change', () => setUiLocale(select.value))
  }
  translateShell()
}

