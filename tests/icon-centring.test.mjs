// Icons on a disc or a key sit on its middle (Victor, 2026-12-14: "this
// basic mistake must never come back"). For every round disc that carries
// an icon, the icon's ink box must be centred on the disc within half a
// pixel, in every theme.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DeviceModel } from '../src/device/model.js'
import { screenMarkup } from '../src/device/screen.js'
import { iconInk } from '../src/device/lcd/ui.js'

const spec = JSON.parse(readFileSync(new URL('../public/spec/features.json', import.meta.url), 'utf8'))
const themes = ['lime', 'orange', 'night', 'ultra', 'air']

function discsWithIcons(svg) {
  const found = []
  const re = /<rect x="(-?[\d.]+)" y="(-?[\d.]+)" width="([\d.]+)" height="([\d.]+)"[^>]*data-glass-key="([^"]+)"[^>]*>(?:<\/rect>)?(?:<rect[^>]*data-glass-rim[^>]*>(?:<\/rect>)?)?<path data-icon="([^"]+)"[^>]*transform="translate\((-?[\d.]+) (-?[\d.]+)\)"/g
  for (const m of svg.matchAll(re)) {
    const [x, y, w, h] = [m[1], m[2], m[3], m[4]].map(Number)
    found.push({ key: m[5], kind: m[6], disc: { cx: x + w / 2, cy: y + h / 2 }, at: { x: +m[7], y: +m[8] } })
  }
  return found
}

function states() {
  const list = []
  for (const theme of themes) {
    for (const [module, page] of [['clock', 'clockMenu'], ['photo', 'photoMenu'], ['pixel', 'pixelMenu'], ['clock', 'faces'], ['photo', 'browseAlbums']]) {
      const d = new DeviceModel(0, spec)
      Object.assign(d.state, { setupComplete: true, module, lcdTheme: theme })
      d.state.stack = [{ page, cursor: 0 }]
      list.push([theme + ' ' + page, d.state])
    }
  }
  return list
}

test('浮层与顶栏圆底上的图标按墨迹居中（误差不超过半像素）', () => {
  let checked = 0
  for (const [name, state] of states()) {
    for (const { key, kind, disc, at } of discsWithIcons(screenMarkup(state))) {
      const b = iconInk(kind)
      const cx = at.x + (b.x0 + b.x1) / 2, cy = at.y + (b.y0 + b.y1) / 2
      assert.ok(Math.abs(cx - disc.cx) <= 0.5 && Math.abs(cy - disc.cy) <= 0.5,
        `${name} ${key}/${kind}: ink centre ${cx},${cy} vs disc ${disc.cx},${disc.cy}`)
      checked++
    }
  }
  assert.ok(checked >= 10, 'found ' + checked + ' discs')
})
