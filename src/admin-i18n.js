import words from './admin.en.json' with {type:'json'}
import { getUiLocale, setUiLocale } from './shell-i18n.js'

export const adminLocale = () => getUiLocale() === 'zh-Hans' ? 'zh-Hans' : 'en'
export const t = text => adminLocale() === 'en' ? (words[text] ?? text) : text

export function setupAdminLanguage() {
  document.documentElement.lang = adminLocale()
  const select = document.querySelector('[data-admin-language]')
  select.value = adminLocale()
  for (const element of document.querySelectorAll('[data-admin-text]')) element.textContent = t(element.dataset.adminText)
  for (const element of document.querySelectorAll('[data-admin-aria]')) element.setAttribute('aria-label',t(element.dataset.adminAria))
  select.addEventListener('change', () => {
    setUiLocale(select.value)
    // Rebuild the entire standards workspace in the selected language. Its
    // model, staged patch and undo history remain stored in their original form.
    location.reload()
  })
}
