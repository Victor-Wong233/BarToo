import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DeviceModel, menu } from '../src/device/model.js'
import { screenMarkup } from '../src/device/screen.js'
import { localizeDevice } from '../src/device/device-words.js'
import { textGeometry, textWidth } from '../src/device/lcd-text.js'

// An icon and the text beside it share one vertical centre: the ink of the
// icon and the ink of the text may differ by half a pixel at most (12-row
// icons beside 11-row Han glyphs), never more.
const spec = JSON.parse(readFileSync(new URL('../public/spec/features.json', import.meta.url), 'utf8'))

function rects(d, ox, oy, scale = 1) {
  const out = []
  for (const m of d.matchAll(/M(-?[\d.]+) (-?[\d.]+)h(-?[\d.]+)v(-?[\d.]+)/g)) {
    const x = +m[1], y = +m[2], w = +m[3], h = +m[4]
    out.push([ox + x * scale, oy + y * scale, ox + (x + w) * scale, oy + (y + h) * scale])
  }
  return out
}
const box = list => list.length ? [Math.min(...list.map(r => r[0])), Math.min(...list.map(r => r[1])), Math.max(...list.map(r => r[2])), Math.max(...list.map(r => r[3]))] : null

export function inkPairs(svg) {
  // A connection icon aligns to the entire message, not to either line
  // individually. Exclude unrelated labels on the page under the toast.
  const link = svg.includes('data-feedback-kind="link"')
  if (link) svg = svg.slice(svg.indexOf('data-feedback-kind="link"'))
  const icons = [], texts = []
  for (const m of svg.matchAll(/<path data-icon="([^"]+)"[^>]*?transform="translate\((-?[\d.]+) (-?[\d.]+)\)"[^>]*? d="([^"]*)"/g)) {
    const b = box(rects(m[4], +m[2], +m[3])); if (b) icons.push({ kind: m[1], b })
  }
  // The settings badges and reset warning have separate paths for each ink.
  for (const m of svg.matchAll(/<g data-menu-art="(badge|warning)" transform="translate\((\d+) (\d+)\)"[^>]*>(.*?)<\/g>/g)) {
    const b = box(rects(m[4], +m[2], +m[3])); if (b) icons.push({ kind: m[1], b })
  }
  for (const m of svg.matchAll(/<g data-lcd-text="[^"]*"[^>]*?transform="translate\((-?[\d.]+) (-?[\d.]+)\) scale\(([\d.]+)\)">(.*?)<\/g>/g)) {
    const [, left, top, scale, body] = m, all = []
    // The baseline is 13 rows under the text box top; descenders are clipped
    // one row under it, so the span is the body of the words.
    const baseline = +top + 13 * +scale
    for (const g of body.matchAll(/<path transform="translate\((-?[\d.]+) (-?[\d.]+)\)" d="([^"]*)"/g))
      all.push(...rects(g[3], +left + +g[1] * +scale, +top + +g[2] * +scale, +scale).map(r => [r[0], r[1], r[2], Math.min(r[3], baseline + 1)]).filter(r => r[3] > r[1]))
    const b = box(all); if (b) texts.push({ text: body.match(/<desc>(.*?)<\/desc>/)?.[1], b })
  }
  const blocks = link && texts.length ? [{ text: texts.map(t => t.text).join(' '), b: box(texts.map(t => t.b)) }] : texts
  const pairs = []
  for (const i of icons) for (const t of blocks) {
    const gap = t.b[0] - i.b[2]
    const overlap = Math.min(i.b[3], t.b[3]) - Math.max(i.b[1], t.b[1])
    // The badge ends at x=36. Text starts at x=46 plus its left bearing.
    const maxGap = i.kind === 'badge' ? 14 : 10
    if (gap >= 0 && gap <= maxGap && overlap > 4) pairs.push({ icon: i.kind, text: t.text, offset: (i.b[1] + i.b[3]) / 2 - (t.b[1] + t.b[3]) / 2 })
  }
  return pairs
}

function device(locale) {
  return new DeviceModel(0, spec, { profile: { setupComplete: true, locale, faceId: 'digital' } })
}

const locales = spec.behavior.locales.map(item => item.code ?? item.id ?? item.locale)

for (const confirming of [false,true]) test((confirming?'确认框内':'普通页面')+'的蓝牙与 USB 五种提示在 19 种语言中完整绘制', () => {
  for (const locale of locales) {
    const d = device(locale)
    if(confirming){
      d.dispatch('module','settings')
      d.dispatch('select',2)
      d.dispatch('select',2)
      assert.match(screenMarkup(d.state),/data-confirm="reset"/)
      for(const [key,page] of [['eq','eqMenu'],['lightPress','lightMenu'],['source','sourceMenu']]){
        d.dispatch(key)
        assert.equal(menu(d.state).page,page)
        const temporary = screenMarkup(d.state)
        assert.match(temporary,/data-control-deck=/)
        assert.doesNotMatch(temporary,/data-confirm=/)
        d.dispatch('tick',d.state.now+3000)
        assert.match(screenMarkup(d.state),/data-confirm="reset"/)
      }
    }
    for (const [kind, on] of [['bt', true], ['bt', false], ['bt', null], ['uac', false], ['uac', true]]) {
      if (on === null) d.dispatch('sourceHold')
      else d.dispatch('link', { kind, on })
      const message = localizeDevice(d.state.overlay.text, locale)
      const tag = locale + ' ' + message
      const svg = screenMarkup(d.state)
      const markup = svg.split('data-feedback-kind="link"')[1]
      assert.ok(markup, tag)
      const [, x, y, w, h] = markup.match(/<rect x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)"/).map(Number)
      assert.ok(x >= 6 && x + w <= 154 && y >= 0 && y + h <= 128, tag)
      if(confirming)assert.ok(y+h<=32,tag)
      const lines = [...markup.matchAll(/<g data-lcd-text="([^"]+)"[^>]*transform="translate\((\d+) (\d+)\) scale\(1\)"><desc>(.*?)<\/desc>(.*?)<\/g>/g)]
      assert.ok(lines.length >= 1 && lines.length <= 2, tag)
      const labels = lines.map(m => m[4].replaceAll('&#39;', "'").replaceAll('&apos;', "'"))
      assert.equal(labels.join('').replaceAll(' ', ''), message.replaceAll(' ', ''), tag)
      lines.forEach(([, size, left, top, , paths], i) => {
        const label = labels[i]
        // The SVG description keeps the original even when an ellipsis replaced glyphs.
        const full = textGeometry(0, 13, label, { size })
        const drawn = [...paths.matchAll(/<path transform="translate\((\d+) (\d+)\)" d="([^"]+)"/g)]
        assert.deepEqual(drawn.map(m => m[3]), full.glyphs.map(g => g.d), tag)
        assert.ok(+left >= x + 28 && +left + textWidth(label, size) <= x + w - 8, tag)
        const ink = box(drawn.flatMap(m => rects(m[3], +left + +m[1], +top + +m[2])))
        assert.ok(ink[1] > y && ink[3] < y + h, tag)
      })
      const [, ix, iy, path] = markup.match(/data-feedback-icon="link"[^>]*transform="translate\((\d+) (\d+)\)"[^>]* d="([^"]+)"/)
      const icon = box(rects(path, +ix, +iy))
      assert.ok(icon[0] >= x && icon[2] < x + 28 && icon[1] > y && icon[3] < y + h, tag)
      const pairs = inkPairs(svg)
      assert.equal(pairs.length, 1, tag)
      assert.ok(Math.abs(pairs[0].offset) <= 0.5, tag)
    }
  }
})

test('连接提示、设置图标和恢复出厂警示与文字上下居中对齐（墨迹中心差不超过半像素），十九种语言', () => {
  let checked = 0
  assert.equal(locales.filter(Boolean).length, 19)
  for (const locale of locales) {
    const d = device(locale)
    const states = []
    for (const [kind, on] of [['bt', true], ['bt', false], ['uac', false], ['uac', true]]) {
      d.dispatch('link', { kind, on }); states.push(screenMarkup(d.state))
    }
    // Check the three fixed settings rows and each of their subpages.
    d.dispatch('module', 'settings')
    d.dispatch('tick', d.state.now + 5000)
    states.push(screenMarkup(d.state))
    for (const [i, page] of ['bluetooth','language','about'].entries()) {
      d.dispatch('select', i)
      assert.equal(menu(d.state).page, page)
      states.push(screenMarkup(d.state))
      d.dispatch('gesture', 'back')
      assert.equal(menu(d.state).page, 'settings')
    }
    for (const svg of states) for (const pair of inkPairs(svg)) {
      checked++
      assert.ok(Math.abs(pair.offset) <= 0.5, `${locale} ${pair.icon} / ${pair.text}: centre offset ${pair.offset}px`)
    }
  }
  assert.ok(checked >= 19 * (4 + 3 + 1), `checked ${checked} icon-text pairs`)
})

test('断开的蓝牙与 USB 图标：红色斜杠四周留出 1 像素间隙，不与图标粘连', async () => {
  const { slashedIcon, icons } = await import('../src/device/lcd/icons.js')
  for (const kind of ['bluetooth', 'usb']) {
    const { rows } = slashedIcon(kind)
    rows.forEach((row, y) => [...row].forEach((c, x) => {
      if (c === '.') return
      assert.ok(Math.abs(x - y) >= 2, `${kind} cell ${x},${y} touches the slash`)
      assert.equal(icons[kind][y][x] !== '.', true)
    }))
    assert.ok(rows.join('').split('#').length - 1 >= 12, `${kind} keeps enough of its shape`)
  }
})
