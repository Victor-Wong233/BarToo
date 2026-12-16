// Self-checks for the LCD interaction and visual standard (docs/lcd-standard.md):
// color contrast, touch target sizes, safe area and text fit in every locale.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DeviceModel, menu, choices, knobTargets, presets } from '../src/device/model.js'
import { screenMarkup } from '../src/device/screen.js'
import { textGeometry, textWidth } from '../src/device/lcd-text.js'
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

// Cover all pages, including the settings hierarchy and temporary control pages.
function* screens(locale) {
  const fresh = () => new DeviceModel(Date.UTC(2026, 10, 30, 2, 8), spec, { profile: { setupComplete: true, locale, faceId: 'digital' } })
  const clockPages = ['faces', 'clockMenu', 'clockSettings', 'timeWheel', 'dateWheel']
  const pages = [...clockPages, 'photoMenu', 'browseAlbums', 'photoGrid', 'photoSettings', 'photoSpeed', 'albums',
    'pixelMenu', 'pixelDuration', 'pixelBorder', 'works', 'themes',
    'language']
  for (const page of pages) {
    const d = fresh()
    d.state.module = clockPages.includes(page) ? 'clock' : { pixelMenu: 'pixel', pixelDuration: 'pixel', pixelBorder: 'pixel', works: 'pixel', themes: 'lyrics', language: 'settings' }[page] ?? 'photo'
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
    ['deleteFace', { page: 'faces', cursor: 0, deleting: true }, 'clock'],
    ['disconnect', { page: 'bluetooth', cursor: 1 }, 'settings'], ['forget', { page: 'bluetooth', cursor: 2 }, 'settings'],
    ['reset', { page: 'about', cursor: 2 }, 'settings'], ['confirmReset', { page: 'about', cursor: 2 }, 'settings']]) {
    const d = fresh()
    Object.assign(d.state, { module, btConnected: true, btPaired: true })
    d.state.stack = [under, { page: 'confirm', key, cursor: 0 }]
    yield ['confirm/' + key, d]
  }
  for (const key of Object.keys(choices)) {
    const d = fresh()
    d.state.stack = [{ page: 'choice', key, cursor: 0 }]
    yield ['choice/' + key, d]
  }
  for (const muted of [false, true]) {
    const suffix = muted ? '/muted' : ''
    for (const [btConnected, btPaired] of [[false, false], [false, true], [true, true]]) {
      const d = fresh()
      Object.assign(d.state, { module: 'settings', muted, btConnected, btPaired, btAutoConnect: btConnected })
      const state = (btConnected ? 'connected' : btPaired ? 'paired' : 'unpaired') + suffix
      yield ['settings/' + state, d]
      d.dispatch('select', 0)
      yield ['bluetooth/' + state, d]
    }
    const info = fresh()
    Object.assign(info.state, { module: 'settings', muted })
    info.dispatch('select', 2)
    yield ['about' + suffix, info]
    for (const lightMode of [0, 1]) {
      const d = fresh()
      Object.assign(d.state, { lightMode, muted })
      for (const target of knobTargets) {
        d.dispatch('lightPress')
        assert.equal(d.state.knobTarget, target)
        yield ['lightMenu/' + target + '/' + lightMode + suffix, d]
      }
    }
    for (const [preset, name] of presets.entries()) {
      const d = fresh()
      Object.assign(d.state, { preset, muted })
      d.dispatch('eq')
      yield ['eqMenu/' + name + suffix, d]
    }
    for (const source of ['USB', 'BT']) {
      const d = fresh()
      Object.assign(d.state, { source, muted, usbReady: source === 'USB', btConnected: source === 'BT' })
      d.dispatch('source')
      yield ['sourceMenu/' + source + suffix, d]
    }
  }
}

function targets(svg) {
  return [...svg.matchAll(/<g (data-action-row="\d+"[^>]*|data-screen-command="[^"]+"[^>]*|data-screen-back="1")><rect x="(-?\d+)" y="(-?\d+)" width="(\d+)" height="(\d+)"/g)]
    .map(m => ({ name: m[1], x: +m[2], y: +m[3], w: +m[4], h: +m[5] }))
}

test('热区：独立按键及整条位置选择区至少 32 × 32 px，顶栏键 36 × 24，选择条各档连续且不重叠', () => {
  for (const [name, d] of screens('zh-Hans')) {
    const svg=screenMarkup(d.state),list=targets(svg)
    assert.ok(list.length, name)
    const stops=list.filter(t=>t.name.startsWith('data-screen-command="page:'))
    if(stops.length){
      // The position selector is one strip like the brightness slider. Each
      // interval chooses the nearest mark, with wider end stops on both sides.
      const eq=name.startsWith('eqMenu/')
      const centers=eq?[56,68,80,92,104]:[62,74,86,98]
      const marks=[...svg.matchAll(/transform="translate\((\d+) 89\)" pointer-events="none"/g)].map(m=>Number(m[1]))
      assert.deepEqual(marks,centers,name)
      assert.equal(stops.length,centers.length,name)
      const edges=[centers[0]-22,...centers.slice(1).map(x=>x-6),centers.at(-1)+22]
      assert.ok(edges.at(-1)-edges[0]>=metrics.minTarget)
      stops.forEach((t,i)=>{
        assert.ok(t.name.startsWith('data-screen-command="page:'+i+'"'))
        assert.deepEqual([t.x,t.y,t.w,t.h],[edges[i],74,edges[i+1]-edges[i],34],name)
      })
    }
    for (const t of list) {
      // Header keys sit against the top edge, where the bezel adds depth: 32 wide, 24 tall.
      const minHeight = t.y === 0 && t.name === 'data-screen-back="1"' || t.y === 0 && /^data-screen-command="(?:settings|select|delete)"/.test(t.name) ? metrics.edgeTarget : metrics.minTarget
      const minWidth=stops.includes(t)?12:metrics.minTarget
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
      const frames = d.state.overlay?.deck ? [0, 100, 250, 900, 1800, 2999] : [0, 2400, 4800, 7200, 9600, 12000]
      for (const elapsed of frames) {
        d.state.now = d.state.lastTouch + elapsed
        const svg = screenMarkup(d.state)
        if(elapsed===900&&/^(light|eq)Menu\//.test(name)){
          assert.equal(svg.split('data-lcd-text="title"').length-1,1,locale+' '+name)
        }
        const checkInk = elapsed === 0 && /data-control-deck=|data-settings-page=|data-clock-wheel=/.test(svg)
        for (const m of svg.matchAll(/data-lcd-text(?:="([^"]*)")?[^>]* transform="translate\((-?\d+) (-?\d+)\) scale\((\d+)\)"[^>]*><desc>([^<]*)<\/desc>(.*?)<\/g>/g)) {
          const [size, x, scale, label] = [m[1], +m[2], +m[4], unescape(m[5])]
          if (scale !== 1) problems.push(locale + ' ' + name + ': scaled ' + label)
          if (x < metrics.safeEdge || x + textWidth(label, size) > 160 - metrics.safeEdge) problems.push(locale + ' ' + name + ': ' + label + ' @' + x)
          // The SVG description retains the original string even when a narrow
          // column has replaced its last glyphs with an ellipsis.
          if (checkInk) {
            const expected = textGeometry(0, 13, label, { size }).glyphs.map(g => g.d)
            const drawn = [...m[6].matchAll(/ d="([^"]+)"/g)].map(path => path[1])
            assert.deepEqual(drawn, expected, locale + ' ' + name + ' ' + label)
          }
        }
      }
    }
  }
  assert.deepEqual(problems, [])
})

test('settings.connection · 首页不叠加连接小点，三种蓝牙状态的文字、图标和热区一致', () => {
  const d = new DeviceModel(0, spec)
  d.dispatch('module', 'settings')
  const home = screenMarkup(d.state)
  assert.doesNotMatch(home,/<circle\b|data-menu-art="dot"/)
  function check(labels, icons, enabled) {
    assert.equal(screenMarkup(d.state),home,'连接状态只在蓝牙子页显示')
    d.dispatch('select', 0)
    const svg = screenMarkup(d.state)
    assert.deepEqual([...svg.matchAll(/data-action-row="(\d+)"/g)].map(m=>+m[1]),enabled)
    const text = new Map([...svg.matchAll(/data-lcd-text="1" fill="([^"]+)"[^>]*><desc>([^<]+)<\/desc>/g)].map(m=>[m[2],m[1]]))
    for (const [i, kind] of icons.entries()) {
      const color = enabled.includes(i+1) ? '#2094FA' : '#8796A9'
      assert.equal(text.get(labels[i])?.toUpperCase(),color,labels[i])
      const icon = svg.split('data-menu-art="' + kind + '"')[1]
      assert.equal(icon?.match(/fill="(#[0-9a-f]+)"/i)?.[1].toUpperCase(),color,kind)
    }
    d.dispatch('gesture','back')
  }
  check(['未连接','未配对'], ['disconnected','unpaired'], [0])
  d.dispatch('link', {kind:'bt', on:true})
  d.tick(d.state.overlay.until)
  check(['断开设备','取消配对'], ['disconnect','forget'], [0,1,2])
  d.dispatch('link', {kind:'bt', on:false})
  d.tick(d.state.overlay.until)
  check(['已断开','取消配对'], ['disconnected','forget'], [0,2])
})

test('settings.connection · 蓝牙与照片开关共用像素和动效，途中反向不跳动，减少动态时立即到位', () => {
  const bt = new DeviceModel(0, spec), photo = new DeviceModel(0, spec)
  bt.dispatch('module','settings')
  bt.dispatch('select',0)
  photo.dispatch('module','photo')
  photo.dispatch('gesture','tap')
  photo.dispatch('select',3)
  photo.dispatch('scroll',128)
  const shapes = (d,reduceMotion=false) =>
    [...screenMarkup(d.state,null,{reduceMotion}).matchAll(/data-menu-art="switch"[^>]*>(.*?)<\/g>/g)].map(m=>m[1])
  const [on] = shapes(bt), [off] = shapes(photo)
  assert.ok(on.includes('#04de71') && on.includes('#ffffff'))
  assert.ok(off.includes('#353b46') && off.includes('#a9b2c0'))
  assert.deepEqual(shapes(photo),[off,off,off])
  bt.dispatch('select',0)
  bt.tick(160)
  assert.equal(shapes(bt)[0],off)
  for (const [d,index] of [[bt,0],[photo,2]]) d.dispatch('select',index)
  const frames = []
  for (const elapsed of [0,40,80]) {
    bt.tick(160+elapsed)
    photo.tick(elapsed)
    const [frame] = shapes(bt)
    frames.push(frame)
    assert.deepEqual(shapes(photo),[frame,off,off])
    assert.equal(shapes(bt,true)[0],on)
    assert.deepEqual(shapes(photo,true),[on,off,off])
  }
  assert.equal(new Set([...frames,on]).size,4)
  for (const [d,index] of [[bt,0],[photo,2]]) {
    d.dispatch('select',index)
    assert.equal(shapes(d)[0],frames.at(-1),'方向改变时从当前画面继续')
    assert.equal(shapes(d,true)[0],off)
    d.tick(d.state.now+160)
    assert.equal(shapes(d)[0],off)
  }
  photo.dispatch('select',3)
  photo.tick(photo.state.now+40)
  photo.dispatch('select',4)
  assert.deepEqual(shapes(photo),[off,frames[1],off])
  photo.tick(photo.state.now+160)
  assert.deepEqual(shapes(photo),[off,on,on])
})
