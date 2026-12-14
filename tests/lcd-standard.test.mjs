// Self-checks for the LCD interaction and visual standard (docs/lcd-standard.md):
// color contrast, touch target sizes, safe area and text fit in every locale.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DeviceModel, menu, settingGroups, choices } from '../src/device/model.js'
import { screenMarkup } from '../src/device/screen.js'
import { textWidth } from '../src/device/lcd-text.js'
import { palette, metrics, lcdThemes, glass, air } from '../src/device/lcd-theme.js'

const spec = JSON.parse(readFileSync(new URL('../public/spec/features.json', import.meta.url), 'utf8'))
const unescape = value => value.replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&lt;', '<').replaceAll('&gt;', '>')

function luminance(hex) {
  const [r, g, b] = hex.slice(1).match(/../g).map(byte => {
    const c = parseInt(byte, 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}

test('配色：文字与底色对比度满足小屏阅读（正文 ≥ 7:1，次要与高亮 ≥ 4.5:1）', () => {
  for (const surface of ['bg', 'surface', 'raised']) assert.ok(contrast(palette.text, palette[surface]) >= 7, 'text/' + surface)
  for (const surface of ['bg', 'surface', 'raised']) assert.ok(contrast(palette.muted, palette[surface]) >= 4.5, 'muted/' + surface)
  for (const surface of ['bg', 'surface', 'raised', 'selection']) assert.ok(contrast(palette.accent, palette[surface]) >= 4.5, 'accent/' + surface)
  assert.ok(contrast(palette.ink, palette.accent) >= 7, 'ink on accent')
  // Simulator themes (lime, vibrant orange, night yellow, Ultra glass) hold the same contrast.
  for (const [name, theme] of Object.entries(lcdThemes)) {
    const ink = theme.ink ?? palette.ink, text = theme.text ?? palette.text, muted = theme.muted ?? palette.muted
    assert.ok(contrast(ink, theme.accent) >= 7, name + ' ink on accent')
    // A glass theme is checked against every opaque stop of its panes.
    const surfaces = theme.glass ? [glass.bg, ...glass.surface, ...glass.raised] : theme.flat ? [air.bg, air.surface, air.raised] : ['bg', 'surface', 'raised'].map(key => palette[key])
    for (const surface of surfaces) {
      assert.ok(contrast(theme.accent, surface) >= 4.5, name + ' accent/' + surface)
      assert.ok(contrast(text, surface) >= 7, name + ' text/' + surface)
      assert.ok(contrast(muted, surface) >= 4.5, name + ' muted/' + surface)
    }
    // Chosen and focused text: the accent, or white on the watch layout's glass.
    for (const selection of theme.glass ? glass.focus : [theme.selection]) {
      assert.ok(contrast(theme.hilite ?? theme.accent, selection) >= 4.5, name + ' highlight/selection')
      assert.ok(contrast(text, selection) >= 7, name + ' text/selection')
    }
  }
  assert.ok(contrast(palette.danger, palette.surface) >= 4.5, 'danger/surface')
  // The editable roles in the spec stay in step with the shipped palette.
  for (const role of ['accent', 'text', 'muted', 'selection']) assert.equal(spec.behavior.appearance[role].toLowerCase(), palette[role])
})

// Every page a person can reach, in every settings group and both light modes.
function* screens(locale) {
  const fresh = () => new DeviceModel(Date.UTC(2026, 10, 30, 2, 8), spec, { profile: { setupComplete: true, locale, faceId: 'digital' } })
  const pages = ['faces', 'clockMenu', 'photoMenu', 'browseAlbums', 'photoGrid', 'photoSettings', 'photoSpeed', 'albums',
    'pixelMenu', 'pixelDuration', 'pixelBorder', 'works', 'themes',
    'language', 'about']
  for (const page of pages) {
    const d = fresh()
    d.state.module = { faces: 'clock', clockMenu: 'clock', pixelMenu: 'pixel', pixelDuration: 'pixel', pixelBorder: 'pixel', works: 'pixel', themes: 'lyrics' }[page] ?? 'photo'
    const rows = menu({ ...d.state, stack: [{ page, cursor: 0 }] }).rows.length
    for (let cursor = 0; cursor < Math.max(1, rows); cursor += 2) {
      d.state.stack = [{ page, cursor }]
      yield [page + '@' + cursor, d]
    }
  }
  // Albums: an empty one, multi-select with a pick, a single photo with its sheet.
  for (const [name, browseAlbum, layer] of [['photoGrid/empty', 2, { page: 'photoGrid', cursor: 0 }], ['photoGrid/select', 4, { page: 'photoGrid', cursor: 0, selecting: true, picked: [0, 2] }],
    ['photoView', 4, { page: 'photoView', cursor: 0, index: 1, sheet: true }]]) {
    const d = fresh()
    Object.assign(d.state, { module: 'photo', browseAlbum })
    d.state.stack = [{ page: 'browseAlbums', cursor: 0 }, layer]
    yield [name, d]
  }
  // Every confirmation popup, over the page it belongs to.
  for (const [key, under, module] of [['deletePhotos', { page: 'photoGrid', cursor: 0, selecting: true, picked: [1] }, 'photo'], ['deletePhoto', { page: 'photoView', cursor: 0, index: 0, sheet: true }, 'photo'],
    ['deleteFace', { page: 'faces', cursor: 0, deleting: true }, 'clock'], ['reset', null, 'settings'], ['confirmReset', null, 'settings']]) {
    const d = fresh()
    Object.assign(d.state, { module, settingsGroup: 2 })
    d.state.stack = [...(under ? [under] : []), { page: 'confirm', key, cursor: 0 }]
    yield ['confirm/' + key, d]
  }
  for (const key of Object.keys(choices)) {
    const d = fresh()
    d.state.stack = [{ page: 'choice', key, cursor: 0 }]
    yield ['choice/' + key, d]
  }
  for (const muted of [false, true]) {
    for (let group = 0; group < settingGroups.length; group++) {
      for (const lightMode of group < 2 ? [0, 1] : [0]) {
        const d = fresh()
        Object.assign(d.state, { module: 'settings', settingsGroup: group, lightMode, muted, displayTimeout: 60, sleepAt: d.state.now + 3600000, btConnected: true })
        yield ['settings/' + group + '/' + lightMode + (muted ? '/muted' : ''), d]
      }
    }
  }
}

function targets(svg) {
  return [...svg.matchAll(/<g (data-action-row="\d+"[^>]*|data-screen-command="[^"]+"[^>]*|data-screen-back="1")><rect x="(-?\d+)" y="(-?\d+)" width="(\d+)" height="(\d+)"/g)]
    .map(m => ({ name: m[1], x: +m[2], y: +m[3], w: +m[4], h: +m[5] }))
}

test('热区：所有可点目标不小于 32 × 32 px（约 7 mm；贴顶边的顶栏键 36 × 24），同屏目标互不重叠', () => {
  for (const [name, d] of screens('zh-Hans')) {
    const list = targets(screenMarkup(d.state))
    assert.ok(list.length, name)
    for (const t of list) {
      // Header keys sit against the top edge, where the bezel adds depth: 32 wide, 24 tall.
      const minHeight = t.y === 0 && t.name === 'data-screen-back="1"' || t.y === 0 && /^data-screen-command="(?:settings|select|delete)"/.test(t.name) ? metrics.edgeTarget : metrics.minTarget
      // Exception (Victor, 2026-12-14): the eight static colour chips share
      // one row, 18 px wide each; the left and right keys stay full size.
      const minWidth = /data-chip=/.test(t.name) ? 18 : metrics.minTarget
      assert.ok(t.w >= minWidth && t.h >= minHeight, name + ' ' + t.name + ' ' + t.w + '×' + t.h)
      assert.ok(t.x >= 0 && t.y >= 0 && t.x + t.w <= 160 && t.y + t.h <= 128, name + ' ' + t.name + ' off screen')
    }
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j]
      const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
      assert.ok(!overlap, name + ' ' + a.name + ' overlaps ' + b.name)
    }
  }
})

test('多语言自查：19 种语言的菜单与设置面板文字完整落在安全区内，不截断、不缩小字号', () => {
  const problems = []
  for (const { id: locale } of spec.behavior.locales) {
    for (const [name, d] of screens(locale)) {
      // Label frames: walk every frame so each segment is checked.
      for (let frame = 0; frame < 6; frame++) {
        d.state.now = d.state.lastTouch + frame * 2400
        const svg = screenMarkup(d.state)
        for (const m of svg.matchAll(/data-lcd-text(?:="([^"]*)")?[^>]* transform="translate\((-?\d+) (-?\d+)\) scale\((\d+)\)"[^>]*><desc>([^<]*)<\/desc>/g)) {
          const [size, x, scale, label] = [m[1], +m[2], +m[4], unescape(m[5])]
          if (scale !== 1) problems.push(locale + ' ' + name + ': scaled ' + label)
          if (x < metrics.safeEdge || x + textWidth(label, size) > 160 - metrics.safeEdge) problems.push(locale + ' ' + name + ': ' + label + ' @' + x)
        }
      }
    }
  }
  assert.deepEqual(problems, [])
})
