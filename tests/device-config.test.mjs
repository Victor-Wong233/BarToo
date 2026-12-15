import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { DeviceModel, dialRatio, menu, moduleKeys } from '../src/device/model.js'
import { screenMarkup } from '../src/device/screen.js'

const source = JSON.parse(readFileSync(new URL('../public/spec/features.json', import.meta.url), 'utf8'))

test('prototype.fixtures · 音量、灯带和屏幕亮度默认满值，调低后刷新、重置与切换场景恢复满值', () => {
  const device = new DeviceModel(0, source)
  const values = ({ volume, light, displayBrightness }) => [volume, light, displayBrightness]
  const max = [100, 100, 100]
  assert.deepEqual(values(device.state), max)
  for (const control of ['volume', 'light', 'lightPress', 'light']) device.dispatch(control, -5)
  assert.deepEqual(values(device.state), [95, 95, 95])
  assert.deepEqual(values(new DeviceModel(1, source, {profile:device.getProfile()}).state), max)
  device.reset(2)
  assert.deepEqual(values(device.state), max)
  for (const scene of ['night','desk','first-boot']) {
    device.dispatch('volume', -10)
    assert.deepEqual(values(device.dispatch('scenario', scene)), max)
  }
})

test('rotary input and its feedback share the configured range; knob functions are not settings', () => {
  const spec = structuredClone(source)
  Object.assign(spec.behavior.model, { rangeMin: 10, rangeMax: 20 })
  for (const control of ['volume', 'light']) {
    const device = new DeviceModel(0, spec)
    assert.equal(device.state[control], 20)
    device.dispatch(control, -100)
    assert.equal(device.state[control], 10)
    assert.equal(dialRatio(device.state, device.state.overlay.value), 0)
    device.dispatch(control, 5)
    assert.equal(device.state[control], 15)
    device.dispatch(control, 100)
    assert.equal(device.state[control], 20)
    assert.equal(dialRatio(device.state, device.state.overlay.value), 1)
  }
  // Volume, mute, source, lamp power and lamp brightness live on the knobs and keys only.
  const device = new DeviceModel(0, spec)
  device.dispatch('module', 'settings')
  const keys = []
  for (let i = 0; i < 7; i++) { keys.push(...menu(device.state).controls.map(c => c.key ?? c.label)); device.dispatch('gesture', 'up') }
  for (const gone of ['volume', 'light', '静音', '音源', '灯光', '立即息屏']) assert.ok(!keys.includes(gone), gone)
})

test('edited sound preset labels render as text on the EQ key feedback', () => {
  const spec = structuredClone(source)
  spec.behavior.soundPresets = ['Original', '<g onclick="x">&\'studio\'</g>']
  const device = new DeviceModel(0, spec)
  // 1.5: presets live on the EQ key; its feedback shows the preset name.
  device.dispatch('eq')
  const rendered = screenMarkup(device.state)
  const decode = value => value.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&amp;', '&')
  const labels = [...rendered.matchAll(/<desc>(.*?)<\/desc>|aria-label="([^"]*)"/g)].map(match => match[1] ?? match[2])
  // Markup characters are escaped inside the label text and decode back to the edited label.
  assert.ok(labels.every(label => !label.includes('<')))
  const joined = labels.map(decode).join('').replaceAll(' ', '')
  assert.ok(joined.includes('<gonclick="x">&\'studio\'</g>'))
  assert.ok(!rendered.includes('<g onclick='))
  assert.equal(device.state.preset, 1)
  device.dispatch('eq')
  assert.equal(device.state.preset, 0)
})

test('region, swipe boundaries, timers and viewport read the supplied feature map', () => {
  const spec = structuredClone(source)
  spec.behavior.moduleOrder['lyrics-enabled'] = ['module.clock', 'module.photos', 'module.settings']
  spec.behavior.moduleOrder.basic = ['module.clock', 'module.settings']
  Object.assign(spec.behavior.model, { wrapModules: false, photoIntervalMs: 1750 })
  Object.assign(spec.behavior, { powerHoldMs: 1600, overlayMs: 725, screen: { width: 240, height: 180 } })
  const device = new DeviceModel(0, spec)
  assert.deepEqual(moduleKeys(device.state), ['clock', 'photo', 'settings'])
  device.dispatch('gesture', 'right')
  assert.equal(device.state.module, 'clock')
  device.dispatch('gesture', 'left')
  assert.equal(device.state.module, 'photo')
  device.dispatch('tick', 1749)
  assert.equal(device.state.photoIndex, 0)
  device.dispatch('tick', 1750)
  assert.equal(device.state.photoIndex, 1)
  device.dispatch('eq')
  assert.equal(device.state.overlay?.kind, 'eq')
  device.dispatch('tick', 2475)
  assert.equal(device.state.overlay, null)
  assert.match(screenMarkup(device.state), /width="240" height="180" viewBox="0 0 160 128"/)
  device.dispatch('region', 'basic')
  assert.deepEqual(moduleKeys(device.state), ['clock', 'settings'])
  assert.equal(device.state.module, 'settings')
})
