import test from 'node:test'
import assert from 'node:assert/strict'
import { effects, lightColors } from '../src/device/model.js'
import { MenuArt } from '../src/device/lcd/menu-art.js'
import { toMarkup } from '../src/device/lcd/html.js'

// Compare actual painted paths, excluding the group metadata and its index.
function artwork(kind, index, t, pulse = 0) {
  const svg = toMarkup(MenuArt({kind, index, t, pulse}))
  return svg.slice(svg.indexOf('<path'), svg.lastIndexOf('</g>'))
}

test('settings.rgb · all ten globes use the strip colour and settle after the selection glint', () => {
  const idle = lightColors.map((colour, i) => {
    const paths = artwork('globe', i, 0)
    const painted = paths.match(new RegExp('fill="' + colour + '" d="([^"]+)"', 'i'))
    assert.ok(painted, colour)
    const area = [...painted[1].matchAll(/h(\d+)v1/g)].reduce((total, [, w]) => total + Number(w), 0)
    assert.ok(area > 300, colour + ' must fill the globe, not just the rim')
    assert.ok(paths !== artwork('globe', i, .3, .4))
    assert.ok(paths === artwork('globe', i, 2.9))
    return paths
  })
  assert.equal(new Set(idle).size, 10)
})

test('settings.rgb · eight distinct animations stay clear of the side keys and page selector', () => {
  const stills = effects.map((name, i) => {
    const frames = new Set()
    for (let frame = 0; frame < 30; frame++) {
      const paths = artwork('effect', i, frame / 10)
      frames.add(paths)
      // A dynamic icon starts at (28,14). The selector touch strip starts
      // at y=74, and the side keys occupy the outermost 25 px on each side.
      for (const [, x, y, w] of paths.matchAll(/M(\d+) (\d+)h(\d+)v1/g)) {
        assert.ok(28 + Number(x) >= 25 && 28 + Number(x) + Number(w) <= 135, name)
        assert.ok(14 + Number(y) < 74, name)
      }
    }
    assert.ok(frames.size >= 3, name)
    return artwork('effect', i, .49)
  })
  assert.equal(new Set(stills).size, 8)
})
