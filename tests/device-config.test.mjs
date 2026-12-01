import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { DeviceModel, dialRatio, menu, moduleKeys } from '../src/device/model.js'
import { screenMarkup } from '../src/device/screen.js'

const source = JSON.parse(readFileSync(new URL('../public/spec/features.json', import.meta.url), 'utf8'))

test('rotary input, on-screen steppers and feedback share the configured range', () => {
  const spec = structuredClone(source)
  Object.assign(spec.behavior.model, { rangeMin: 10, rangeMax: 20 })
  for (const control of ['volume', 'light']) {
    const device = new DeviceModel(0, spec)
    device.dispatch('module', 'settings')
    if (control === 'light') { device.dispatch('gesture', 'up'); device.dispatch('gesture', 'up') }
    const row = control === 'volume' ? 1 : 0, minus = control === 'volume' ? 0 : 1, plus = minus + 1
    assert.equal(menu(device.state).controls[row].key, control)
    assert.equal(device.state[control], 20)
    device.dispatch('command', 'part:' + row + ':' + plus)
    assert.equal(device.state[control], 20)
    device.dispatch(control, -100)
    assert.equal(device.state[control], 10)
    assert.equal(dialRatio(device.state, device.state.overlay.value), 0)
    device.dispatch('command', 'part:' + row + ':' + minus)
    assert.equal(device.state[control], 10)
    device.dispatch('command', 'part:' + row + ':' + plus)
    assert.equal(device.state[control], 15)
    assert.equal(menu(device.state).controls[row].value, 15)
    device.dispatch(control, 100)
    assert.equal(device.state[control], 20)
    assert.equal(dialRatio(device.state, device.state.overlay.value), 1)
  }
})

test('edited sound preset labels render as text in the menu and selection notice', () => {
  const spec = structuredClone(source)
  spec.behavior.soundPresets = ['Original', '<g onclick="x">&\'studio\'</g>']
  const device = new DeviceModel(0, spec)
  device.dispatch('module', 'settings')
  device.dispatch('select', 0)
  device.dispatch('select', 0)
  for (const selected of [false, true]) {
    if (selected) device.dispatch('select', 1)
    const rendered = screenMarkup(device.state)
    const decode = value => value.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&amp;', '&')
    const labels = [...rendered.matchAll(/<desc>(.*?)<\/desc>/g)].map(match => match[1])
    // Markup characters are escaped inside the label text and decode back to the edited label.
    assert.ok(labels.every(label => !label.includes('<')))
    const joined = labels.map(decode).join('').replaceAll(' ', '')
    assert.ok(joined.includes('<gonclick="x">&\'studio\'</g>'))
    assert.ok(!rendered.includes('<g onclick='))
  }
  assert.equal(device.state.preset, 1)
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
  device.dispatch('powerShort')
  assert.match(device.state.overlay.text, /1\.6/)
  device.dispatch('tick', 2474)
  assert.ok(device.state.overlay)
  device.dispatch('tick', 2475)
  assert.equal(device.state.overlay, null)
  assert.match(screenMarkup(device.state), /width="240" height="180" viewBox="0 0 160 128"/)
  device.dispatch('region', 'basic')
  assert.deepEqual(moduleKeys(device.state), ['clock', 'settings'])
  assert.equal(device.state.module, 'settings')
})
