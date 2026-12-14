import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DeviceModel } from '../src/device/model.js'
import { screenMarkup } from '../src/device/screen.js'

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
  const icons = [], texts = []
  for (const m of svg.matchAll(/<path data-icon="([^"]+)"[^>]*?transform="translate\((-?[\d.]+) (-?[\d.]+)\)"[^>]*? d="([^"]*)"/g)) {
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
  const pairs = []
  for (const i of icons) for (const t of texts) {
    const gap = t.b[0] - i.b[2]
    const overlap = Math.min(i.b[3], t.b[3]) - Math.max(i.b[1], t.b[1])
    if (gap >= 0 && gap <= 10 && overlap > 4) pairs.push({ icon: i.kind, text: t.text, offset: (i.b[1] + i.b[3]) / 2 - (t.b[1] + t.b[3]) / 2 })
  }
  return pairs
}

function device(locale) {
  return new DeviceModel(0, spec, { profile: { setupComplete: true, locale, faceId: 'digital' } })
}

const locales = spec.behavior.locales.map(item => item.code ?? item.id ?? item.locale)

test('连接提示和设置标题的图标与文字上下居中对齐（墨迹中心差不超过半像素），十九种语言', () => {
  let checked = 0
  assert.equal(locales.filter(Boolean).length, 19)
  for (const locale of locales) {
    const d = device(locale)
    const states = []
    for (const [kind, on] of [['bt', true], ['bt', false], ['uac', false], ['uac', true]]) {
      d.dispatch('link', { kind, on }); states.push(screenMarkup(d.state))
    }
    // Settings titles "Settings > group": the chevron between the words
    // (a title too long for the path shows the screen's name alone).
    d.dispatch('module', 'settings')
    for (let i = 0; i < 4; i++) {
      d.dispatch('tick', d.state.now + 5000); states.push(screenMarkup(d.state)); d.dispatch('gesture', 'down')
    }
    for (const svg of states) for (const pair of inkPairs(svg)) {
      checked++
      assert.ok(Math.abs(pair.offset) <= 0.5, `${locale} ${pair.icon} / ${pair.text}: centre offset ${pair.offset}px`)
    }
  }
  assert.ok(checked >= 19 * 6, `checked ${checked} icon-text pairs`)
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
