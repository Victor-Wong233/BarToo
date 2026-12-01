import english from './developer.en.json' with { type: 'json' }
import { getUiLocale } from './shell-i18n.js'

export const developerLanguage = () => getUiLocale() === 'zh-Hans' ? 'zh-Hans' : 'en'

export function sourceHash(text) {
  let hash = 2166136261
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619)
  return (hash >>> 0).toString(16).padStart(8, '0')
}

export function translateField(key, source, locale = developerLanguage()) {
  if (locale === 'zh-Hans') return source
  const record = english[key]
  return record?.en && record.sourceHash === sourceHash(source)
    ? record.en
    : '[Translation needs review] ' + source
}

export function projectSpec(source, locale = developerLanguage(), translate = translateField) {
  if (locale === 'zh-Hans') return source
  const spec = structuredClone(source)
  const field = (key, value) => translate(key, value, locale)
  spec.title = field('title', spec.title)
  for (const group of spec.groups) {
    group.title = field('group.' + group.id, group.title)
    for (const feature of group.features) {
      feature.title = field(feature.id + '.title', feature.title)
      feature.description = field(feature.id + '.description', feature.description)
      feature.checks = feature.checks.map((value, i) => field(feature.id + '.check.' + (i + 1), value))
    }
  }
  function visit(node) {
    node.label = field('path.' + node.id, node.label)
    node.children?.forEach(visit)
  }
  if (spec.operationMap) visit(spec.operationMap)
  for (const [id, value] of Object.entries(spec.standardTexts ?? {})) spec.standardTexts[id] = field('standard.' + id, value)
  for (const item of spec.sources) {
    for (const prop of ['title','decision']) if (item[prop]) item[prop] = field('source.' + item.id + '.' + prop, item[prop])
  }
  for (const item of spec.behavior.watchfaces ?? []) item.title = field('face.' + item.id, item.title)
  for (const item of spec.behavior.wireframeLayout?.templates ?? []) item.title = field('template.' + item.id, item.title)
  return spec
}

export const dt = (chinese, english) => developerLanguage() === 'zh-Hans' ? chinese : english
