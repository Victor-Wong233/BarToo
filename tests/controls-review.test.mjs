import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { DeviceModel, menu } from '../src/device/model.js'

const spec = JSON.parse(readFileSync(new URL('../public/spec/features.json', import.meta.url), 'utf8'))

const wakeAt = new Date(2026, 10, 26, 8, 0).getTime()
function deviceWithMorningTimer() {
  const device = new DeviceModel(wakeAt - 60000, spec)
  // Timers are set in the phone app; the test bench stands in for it.
  device.dispatch('app', { powerOnTimer: { enabled: true } }) // 默认 08:00
  device.dispatch('module', 'photo')
  return device
}

test('从待机定时开机只亮屏，随后手动开灯按记忆亮度恢复', () => {
  for (const wasLit of [true, false]) {
    const device = deviceWithMorningTimer()
    const brightness = device.dispatch('light', 10).light
    if (!wasLit) device.dispatch('lamp')
    assert.equal(device.state.playing, true)
    assert.equal(device.state.lightOn, wasLit)
    device.dispatch('powerHold')
    assert.equal(device.dispatch('tick', wakeAt - 1).standby, true)
    const awake = device.dispatch('tick', wakeAt)
    assert.equal(awake.standby, false)
    assert.equal(awake.screenOff, false)
    assert.equal(awake.playing, false)
    assert.equal(awake.lightOn, false)
    assert.equal(awake.light, brightness)
    assert.equal(awake.module, 'photo')

    device.dispatch('lamp')
    const relit = device.dispatch('tick', wakeAt + 500)
    assert.equal(relit.lightOn, true)
    assert.equal(relit.light, brightness)
    assert.equal(relit.playing, false)
  }
})

test('手动唤醒沿用灯带开关，运行中的设备到开机时刻保持原状', () => {
  const device = deviceWithMorningTimer()
  device.dispatch('powerHold')
  // In standby a short press does nothing; a hold boots the device.
  assert.equal(device.dispatch('powerShort').standby, true)
  device.dispatch('powerHold')
  const awake = device.dispatch('tick', device.state.bootAt + 8000)
  assert.equal(awake.standby, false)
  assert.equal(awake.lightOn, true)

  device.dispatch('module', 'settings')
  device.dispatch('externalPlayback', true) // 外部音源发起播放
  device.dispatch('app', { displayTimeout: 30 }) // 自动息屏只在 App 设置
  assert.equal(device.state.displayTimeout, 30)
  const running = device.dispatch('tick', wakeAt)
  assert.equal(running.screenOff, true)
  assert.equal(running.playing, true)
  assert.equal(running.lightOn, true)
})

test('内容列表和管理弹窗按实际入口返回，选中内容立即回到全屏', () => {
  // Watch face and pixel: a tap (or hold) opens the manage sheet over the
  // content; a tap on blank space closes it. No page carries the gear.
  for (const [key, sheet, list] of [['clock', 'clockMenu', 'faces'], ['pixel', 'pixelMenu', 'pixelDuration']]) {
    const device = new DeviceModel(0, spec)
    device.dispatch('module', key)
    device.dispatch('gesture', 'tap')
    assert.equal(menu(device.state).page, sheet)
    device.dispatch('command', 'settings')
    assert.equal(menu(device.state).page, sheet)
    device.dispatch('select', key === 'clock' ? 0 : 1)
    assert.equal(menu(device.state).page, list)
    device.dispatch('gesture', 'right')
    assert.equal(menu(device.state).page, sheet)
    device.dispatch('gesture', 'back')
    assert.equal(menu(device.state), null)
    device.dispatch('gesture', 'hold')
    assert.equal(menu(device.state).page, sheet)
    device.dispatch('gesture', 'back')
    assert.equal(menu(device.state), null)
  }
  // Lyrics: one thing to manage, so tap and hold open the effect list.
  const lyrics = new DeviceModel(0, spec)
  lyrics.dispatch('module', 'lyrics')
  lyrics.dispatch('gesture', 'tap')
  assert.equal(menu(lyrics.state).page, 'themes')
  lyrics.dispatch('command', 'settings')
  assert.equal(menu(lyrics.state).page, 'themes')
  lyrics.dispatch('select', 1)
  assert.equal(menu(lyrics.state), null)
  lyrics.dispatch('gesture', 'hold')
  assert.equal(menu(lyrics.state).page, 'themes')
  const device = new DeviceModel(0, spec)
  device.dispatch('module', 'photo')
  device.dispatch('gesture', 'tap')
  device.dispatch('select', 1)
  assert.equal(menu(device.state).page, 'albums')
  device.dispatch('gesture', 'back')
  assert.equal(menu(device.state).page, 'photoMenu')
  device.dispatch('gesture', 'back')
  device.dispatch('gesture', 'hold')
  assert.equal(menu(device.state).page, 'albums')
  device.dispatch('select', 1)
  assert.equal(menu(device.state), null)
  assert.equal(device.state.album, 1)
})

test('重复旋转及切换旋钮会重新计时，后来的反馈独占显示', () => {
  const device = new DeviceModel(0, spec)
  const duration = spec.behavior.overlayMs
  device.dispatch('volume', 1)
  device.dispatch('tick', Math.floor(duration * .8))
  device.dispatch('volume', 1)
  device.dispatch('tick', duration)
  assert.equal(device.state.overlay.kind, 'volume')
  assert.equal(device.state.overlay.value, device.state.volume)
  device.dispatch('light', 1)
  device.dispatch('tick', 2 * duration - 1)
  assert.equal(device.state.overlay.kind, 'light')
  assert.equal(device.state.overlay.value, device.state.light)
  device.dispatch('tick', 2 * duration)
  assert.equal(device.state.overlay, null)
})
