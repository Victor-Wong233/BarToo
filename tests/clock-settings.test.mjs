import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DeviceModel, clockText, dateText, menu } from '../src/device/model.js'
import { clockFields } from '../src/device/clock-wheel.js'
import { screenMarkup } from '../src/device/screen.js'

const spec = JSON.parse(readFileSync(new URL('../public/spec/features.json', import.meta.url), 'utf8'))
const page = d => menu(d.state)?.page ?? d.state.module
const localTime = d => new Date(d.state.now + d.state.offsetMs)
const step = (d, column, steps) => d.dispatch('clockStep', { column, steps })
function settings(now, gesture = 'tap') {
  const d = new DeviceModel(now, spec)
  d.dispatch('gesture', gesture)
  assert.equal(page(d), 'clockMenu')
  d.dispatch('select', 3)
  assert.equal(page(d), 'clockSettings')
  return d
}

test('nav.quick · 表盘齿轮进入三项设置，滚轮返回逐级收起，无二次确认', () => {
  const d = settings(new Date(2026, 11, 16, 10, 27).getTime(), 'hold')
  const list = menu(d.state)
  assert.equal(list.title, '表盘设置')
  assert.deepEqual(list.rows, ['日期格式', '设置时间', '设置日期'])
  const svg = screenMarkup(d.state)
  assert.deepEqual([...svg.matchAll(/data-action-row="(\d+)"/g)].map(m => +m[1]), [0, 1, 2])
  assert.doesNotMatch(svg, /10:27|12\/16|data-scrollbar=/)
  for (const [row, wheel, exit] of [[1, 'timeWheel', 'right'], [2, 'dateWheel', 'back']]) {
    d.dispatch('select', row)
    assert.equal(page(d), wheel)
    const screen = screenMarkup(d.state)
    assert.ok(screen.includes('data-clock-wheel="' + wheel + '"'))
    for (const column of [0, 1]) assert.ok(screen.includes('data-clock-column="' + column + '"'))
    assert.match(screen, /data-screen-back="1"/)
    assert.doesNotMatch(screen, /data-confirm=|data-header-key=|<desc>设置(?:时间|日期)<\/desc>/)
    d.dispatch('gesture', exit)
    assert.equal(page(d), 'clockSettings')
    assert.equal(menu(d.state).cursor, row)
    assert.equal(d.state.overlay, null)
  }
  d.dispatch('gesture', 'back')
  assert.equal(page(d), 'clockMenu')
  assert.match(screenMarkup(d.state), /data-sheet-key="settings"/)
  d.dispatch('gesture', 'right')
  assert.equal(page(d), 'clock')
  assert.equal(d.state.offsetMs, 0)
})

test('settings.time · 选中带和两列实际数字墨迹均以屏幕中线 y = 64 为中心', () => {
  for (const [row, count] of [[1, 60], [2, 31]]) {
    const d = settings(new Date(2026, 0, 1, 0, 0).getTime())
    d.dispatch('select', row)
    for (let i = 0; i < count; i++) {
      const svg = screenMarkup(d.state)
      assert.match(svg, /<rect x="12" y="47" width="136" height="34"/)
      const columns = svg.split('data-clock-column=').slice(1)
      assert.equal(columns.length, 2)
      for (const column of columns) {
        // Measure both digit paths, including the final one-pixel ink row.
        const centers = Array.from(column.matchAll(/<g transform="translate\(\d+ (\d+)\)" fill="[^"]+">(.*?)<\/g>/g), ([, y, paths]) => {
          const lines = Array.from(paths.matchAll(/M\d+ (\d+)h\d+v1/g), m => +m[1])
          return +y + (Math.min(...lines) + Math.max(...lines) + 1) / 2
        })
        assert.deepEqual(centers, [33, 64, 95])
      }
      if (row === 1) step(d, 0, 1)
      step(d, 1, 1)
    }
  }
})

test('settings.time · 两列各自循环，调时归零秒，退出后自然跨日', () => {
  const now = new Date(2026, 11, 31, 23, 59, 45, 321).getTime()
  const d = settings(now)
  d.dispatch('select', 1)
  step(d, 1, 1)
  assert.equal(clockText(d.state), '23:00')
  assert.equal(localTime(d).getSeconds(), 0)
  assert.equal(localTime(d).getMilliseconds(), 0)
  step(d, 0, 1)
  assert.equal(clockText(d.state), '00:00')
  step(d, 1, -1)
  assert.equal(clockText(d.state), '00:59')
  step(d, 0, -1)
  assert.equal(clockText(d.state), '23:59')
  assert.equal(dateText(d.state), '2026-12-31')
  d.dispatch('gesture', 'right')
  d.tick(now + 60_000)
  assert.equal(clockText(d.state), '00:00')
  assert.equal(dateText(d.state), '2027-01-01')
})

test('settings.time · 表盘 12 小时制下仍编辑 24 小时时间，离开滚轮或面板遮挡时不误改', () => {
  const d = new DeviceModel(new Date(2026, 11, 16, 16, 27, 42).getTime(), spec)
  d.dispatch('gesture', 'tap')
  for (const row of [2, 3, 1]) d.dispatch('select', row)
  assert.equal(clockText(d.state), '04:27')
  assert.deepEqual(clockFields(d.state, page(d)).values, [16, 27])
  for (const [column, steps] of [[2, 1], [0, 0], [0, 0.5], [1, NaN], [1, 60]]) step(d, column, steps)
  d.dispatch('lightPress')
  step(d, 0, 1)
  assert.equal(d.state.offsetMs, 0)
  d.dispatch('gesture', 'back')
  assert.equal(page(d), 'timeWheel')
  step(d, 0, 1)
  d.dispatch('gesture', 'back')
  step(d, 1, 1)
  assert.equal(clockText(d.state), '05:27')
  assert.equal(localTime(d).getHours(), 17)
})

test('settings.time · 月份切换按当年日历收紧月末，月份和日独立循环，校日期保留时分秒', () => {
  for (const [year, lastDay] of [[2026, 28], [2028, 29]]) {
    const d = settings(new Date(year, 0, 31, 14, 35, 28, 900).getTime())
    d.dispatch('select', 2)
    step(d, 0, -1)
    assert.equal(dateText(d.state), year + '-12-31')
    step(d, 0, 2)
    assert.equal(dateText(d.state), year + '-02-' + lastDay)
    step(d, 1, 1)
    assert.equal(dateText(d.state), year + '-02-01')
    step(d, 1, -1)
    assert.equal(dateText(d.state), year + '-02-' + lastDay)
    step(d, 0, 1)
    step(d, 1, 31 - lastDay)
    step(d, 0, 1)
    d.dispatch('gesture', 'back')
    assert.equal(localTime(d).getTime(), new Date(year, 3, 30, 14, 35, 28, 900).getTime())
  }
})

test('module.clock · 九种日期格式即选即用，重新载入延续校正后的时间，恢复出厂清除校正', () => {
  const now = new Date(2026, 11, 16, 10, 27).getTime()
  const d = settings(now)
  for (const [index, expected] of [
    '2026-12-16', '16-12-2026', '12-16-2026',
    '2026.12.16', '16.12.2026', '12.16.2026',
    '2026/12/16', '16/12/2026', '12/16/2026'
  ].entries()) {
    d.dispatch('select', 0)
    assert.equal(menu(d.state).checked, Math.max(0, index - 1))
    d.dispatch('select', index)
    assert.equal(page(d), 'clockSettings')
    assert.equal(dateText(d.state), expected)
  }
  d.dispatch('select', 1)
  step(d, 1, 3)
  d.dispatch('gesture', 'back')
  d.dispatch('select', 2)
  step(d, 1, -2)
  d.dispatch('gesture', 'right')
  const reloaded = new DeviceModel(now + 120_000, spec, { profile: d.getProfile() })
  assert.equal(clockText(reloaded.state), '10:32')
  assert.equal(dateText(reloaded.state), '12/14/2026')
  reloaded.dispatch('module', 'settings')
  for (const row of [2, 2, 1, 1]) reloaded.dispatch('select', row)
  assert.equal(page(reloaded), 'setupLanguage')
  assert.equal(clockText(reloaded.state), '10:29')
  assert.equal(dateText(reloaded.state), '2026-12-16')
})
