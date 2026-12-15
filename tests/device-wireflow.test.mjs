import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DeviceModel, clockPeriod, clockText, dateText, faceList, menu, photoOrderFor, temperatureText, workFrame } from '../src/device/model.js'
import { screenLabel, screenMarkup, appPromptLayout, appPromptBox, appPromptGeometry } from '../src/device/screen.js'
import { appQr } from '../src/device/lcd/qr.js'
import { localizeDevice } from '../src/device/device-words.js'
import { textWidth, setTextLocale } from '../src/device/lcd-text.js'

const spec = JSON.parse(readFileSync(new URL('../public/spec/features.json', import.meta.url), 'utf8'))
const newDevice = profile => new DeviceModel(0, spec, { profile })
const shown = d => menu(d.state)?.page ?? d.state.module
const rows = d => [...screenMarkup(d.state).matchAll(/data-action-row="(\d+)"/g)].map(match => Number(match[1]))
function enter(d, ...indices) {
  for (const index of indices) d.dispatch('select', index)
}

test('control.volume · 音量刻度覆盖从空到满的 20 格，反馈结束后完整恢复日期', () => {
  const d = newDevice({setupComplete:true,locale:'zh-Hans'})
  for(const [delta,expected] of [[-100,0],[5,1],[45,10],[50,20]]) {
    d.dispatch('volume',delta)
    const svg=screenMarkup(d.state)
    assert.match(svg,/data-date-cover="1"/)
    assert.match(svg,/data-readout="volume"/)
    assert.doesNotMatch(svg,/data-knob-mark|data-meter-pointer/)
    const fill=svg.match(/<path d="([^"]+)"[^>]*data-meter-fill="1"/)?.[1] ?? ''
    assert.equal(fill.split('M').length-1,expected)
  }
  d.tick(d.state.overlay.until)
  assert.doesNotMatch(screenMarkup(d.state),/data-date-cover|data-readout/)
})

test('control.light · 灯带、屏幕、灯效各有一个对应位置标记，只有亮度显示指针', () => {
  const d = newDevice({setupComplete:true,locale:'zh-Hans'})
  d.dispatch('light',-5)
  for (const [index,kind] of ['light','screenLight','lightLook'].entries()) {
    if(index)d.dispatch('lightPress')
    const svg=screenMarkup(d.state)
    assert.ok(svg.includes('data-readout="'+kind+'"'))
    const marks=[...svg.matchAll(/data-knob-mark="(on|off)"/g)].map(m=>m[1])
    assert.deepEqual(marks,[0,1,2].map(i=>i===index?'on':'off'))
    assert.equal(svg.includes('data-meter-pointer'),index!==2)
  }
})

test('module.clock · 打开和收起浮层保持六款表盘原位，静音时不挤压数字', () => {
  const content = svg => svg.split('<g data-sketch-region="content">')[1]?.split(/<g data-popup=|<g data-status-muted=|<\/svg>/)[0]
  for (const lcdTheme of ['air','ultra','lime','orange','night']) {
    for (const muted of [false,true]) {
      const d = newDevice({setupComplete:true,locale:'zh-Hans'})
      d.tick(new Date(2026,11,15,14,27,11).getTime())
      Object.assign(d.state,{lcdTheme,muted})
      for (const [index,face] of faceList(d.state).entries()) {
        d.setFace(index)
        const before = content(screenMarkup(d.state))
        assert.ok(before)
        d.dispatch('gesture','tap')
        const opened = screenMarkup(d.state)
        assert.ok(content(opened) === before, face.id + ' opened · ' + lcdTheme)
        assert.match(opened,/data-popup-layer="7 6 146 44"/)
        if (face.id === 'digital') {
          assert.match(before,/data-dot-digits="[^"]+" transform="translate\(0 44\)"/)
          assert.match(before,/data-second-ticks="\d+" transform="translate\(0 109\)"/)
          if (muted) assert.match(opened,/data-status-icon="mute" transform="translate\(144 112\)"/)
        }
        d.dispatch('gesture','back')
        assert.equal(shown(d),'clock')
        assert.ok(content(screenMarkup(d.state)) === before, face.id + ' closed · ' + lcdTheme)
      }
    }
  }
})

test('overlay.feedback · 管理面板保留整排热区，反馈避让静音图标且不越过底边', () => {
  for (const module of ['clock','photo','pixel']) {
    const d = newDevice({setupComplete:true,locale:'zh-Hans'})
    d.dispatch('module',module)
    d.dispatch('gesture','tap')
    const actions = rows(d)
    for (const muted of [false,true]) {
      d.state.muted = muted
      for (const input of ['eq','lightPress','lightPress','lightPress','volumePress']) {
        d.dispatch(input)
        const svg = screenMarkup(d.state)
        assert.deepEqual(rows(d),actions)
        const [,dy] = svg.match(/data-feedback-overlay="1"[^>]*pointer-events="none" transform="translate\(0 (\d+)\)"/)
        assert.ok(Number(dy)+4 >= (d.state.muted ? 68 : 50))
        assert.ok(Number(dy)+56 <= 128)
      }
    }
  }
})

test('settings.rgb · 八种已启用的灯效仅改变图标亮度，预览及减少动态模式保持静止', () => {
  const d=newDevice({setupComplete:true,locale:'zh-Hans'})
  d.dispatch('module','settings')
  d.dispatch('gesture','up')
  const ink=(time,reduceMotion)=>{
    d.state.now=time
    const svg=screenMarkup(d.state,null,{reduceMotion})
    return svg.match(/<g data-effect-icon=.*?<\/g>/)[0]
  }
  for(let i=1;i<=8;i++){
    d.state.lightEffect=i
    d.state.lightMode=0
    assert.equal(ink(0,false),ink(630,false))
    d.dispatch('command','part:0:2')
    assert.equal(d.state.lightMode,i)
    assert.notEqual(ink(0,false),ink(630,false))
    assert.equal(ink(0,true),ink(630,true))
  }
})

test('首次开机必须选语言，十九种自称连续滚动，越界选择不生效', () => {
  const d = newDevice({})
  assert.equal(shown(d), 'setupLanguage')
  assert.equal(d.state.locale, 'en')
  assert.equal(menu(d.state).rows.length, 19)
  assert.deepEqual(menu(d.state).rows, spec.behavior.locales.map(item => item.label))
  for (const [input, value] of [['module', 'settings'], ['gesture', 'right'], ['gesture', 'back'], ['scenario', 'desk'], ['scenario', 'night']]) {
    d.dispatch(input, value)
    assert.equal(shown(d), 'setupLanguage')
  }
  assert.doesNotMatch(screenMarkup(d.state), /data-screen-back/)
  // No title on first run: four 32 px rows fill the screen.
  for (let start = 0; start < 15; start += 4) {
    assert.deepEqual(rows(d), [start, start + 1, start + 2, start + 3])
    d.dispatch('command', 'next')
  }
  assert.deepEqual(rows(d), [15, 16, 17, 18])
  assert.match(screenLabel(d.state), /17\/19$/)
  assert.match(screenMarkup(d.state), /<desc>Polski<\/desc>/)
  d.dispatch('command', 'next')
  assert.deepEqual(rows(d), [15, 16, 17, 18])
  enter(d, 19)
  assert.equal(shown(d), 'setupLanguage')
  assert.equal(d.getProfile().setupComplete, false)
  d.dispatch('command', 'previous')
  assert.deepEqual(rows(d), [14, 15, 16, 17])
  // Finger scroll: rows cut by an edge stay drawn but lose their targets.
  d.dispatch('scroll', 40)
  assert.equal(d.state.stack.at(-1).scroll, 40)
  assert.deepEqual(rows(d), [2, 3, 4])
  assert.match(screenMarkup(d.state), /data-row-partial="1"/)
  assert.match(screenMarkup(d.state), /data-scrollbar="40\/480"/)
  d.dispatch('scroll', 9999)
  assert.equal(d.state.stack.at(-1).scroll, 480)
  d.dispatch('scroll', -50)
  assert.equal(d.state.stack.at(-1).scroll, 0)
  assert.equal(menu(d.state).cursor, 14)
  d.dispatch('gesture', 'down')
  assert.equal(d.state.stack.at(-1).scroll, 320)
  assert.deepEqual(rows(d), [10, 11, 12, 13])
  enter(d, 18)
  // 1.5: the app page with its download QR code comes next; skip goes on.
  assert.equal(shown(d), 'appPrompt')
  assert.deepEqual(d.getProfile(), { setupComplete: true, locale: 'pl', faceId: 'digital' })
  assert.match(screenMarkup(d.state), /data-app-qr="http:\/\/www\.divoom\.com\/AppDownLoad"/)
  assert.match(screenMarkup(d.state), /data-app-skip="1"/)
  enter(d, 0)
  assert.equal(shown(d), 'clock')
})

test('首启 App 页：十九种语言的标题与说明都放得下，二维码为 29 × 29 且三个定位角完整', () => {
  for (const { id } of spec.behavior.locales) {
    const d = newDevice({ setupComplete: true, locale: id, faceId: 'digital' })
    setTextLocale(id)
    const o = appPromptLayout(d.state)
    assert.ok(textWidth(o.title, o.titleSize) <= 146, id + ' title')
    assert.ok(o.lines.length <= 5, id + ' lines ' + o.lines.length)
    for (const line of o.lines) assert.ok(textWidth(line, o.size) <= appPromptBox.textW + 6, id + ' ' + line)
    // QR centred on the midline, the pair centred across.
    const g = appPromptGeometry(d.state), tw = Math.max(...g.lines.map(t => textWidth(t, g.size)))
    assert.equal(g.boxY + g.box / 2, 64, id + ' qr')
    assert.ok(Math.abs((g.textX + g.boxX + g.box) / 2 - 80) <= 1, id + ' centred ' + tw)
    assert.ok(g.boxX + g.box <= 157 && g.textX >= 3, id + ' inside')
    // The skip key has the same gap to the QR code above and the screen edge below.
    assert.equal(g.skip.y - (g.boxY + g.box), 128 - (g.skip.y + g.skip.h), id + ' skip gaps')
    assert.ok(Number.isInteger(g.skip.y), id + ' skip on pixels')
  }
  setTextLocale('zh-Hans')
  assert.equal(appQr.length, 29)
  assert.ok(appQr.every(row => row.length === 29))
  const finder = ['#######', '#.....#', '#.###.#', '#.###.#', '#.###.#', '#.....#', '#######']
  for (const [x, y] of [[0, 0], [22, 0], [0, 22]]) finder.forEach((row, k) => assert.equal(appQr[y + k].slice(x, x + 7), row))
})

test('六款表盘可见、可单独选中、刷新恢复；复位双确认后重走首次开机', () => {
  const d = new DeviceModel(0, spec)
  const renders = new Set()
  const ids = ['digital', 'stacked', 'analog', 'calendar', 'seconds', 'status']
  assert.deepEqual(faceList(d.state).map(face => face.id), ids)
  for (let i = 0; i < ids.length; i++) {
    d.dispatch('gesture', 'tap')
    enter(d, 0)
    assert.ok(rows(d).includes(i))
    enter(d, i)
    assert.equal(d.state.faceId, ids[i])
    d.dispatch('tick', d.state.now + 1001)
    renders.add(screenMarkup(d.state))
  }
  assert.equal(renders.size, 6)
  const resumed = newDevice(d.getProfile())
  assert.equal(resumed.state.clockFace, 5)
  resumed.dispatch('powerHold')
  resumed.dispatch('powerHold')
  resumed.dispatch('tick', resumed.state.bootAt + 8000)
  assert.equal(shown(resumed), 'clock')
  resumed.dispatch('module', 'settings')
  for (let i = 0; i < 2; i++) resumed.dispatch('gesture', 'up')
  // Factory reset (a tile on the system screen since 1.5) asks twice, both times in the shared confirmation popup.
  enter(resumed, 2)
  assert.equal(shown(resumed), 'confirm')
  assert.equal(resumed.state.stack.at(-1).key, 'reset')
  enter(resumed, 0)
  assert.equal(shown(resumed), 'settings')
  enter(resumed, 2, 1)
  assert.equal(resumed.state.stack.at(-1).key, 'confirmReset')
  assert.equal(resumed.getProfile().faceId, 'status')
  enter(resumed, 1)
  assert.equal(shown(resumed), 'setupLanguage')
  assert.equal(resumed.getProfile().setupComplete, false)
  enter(resumed, 1)
  assert.equal(resumed.getProfile().faceId, 'digital')
  assert.equal(newDevice({ setupComplete: true, locale: 'pl', faceId: 'retired' }).state.clockFace, 0)
})

test('24 px 顶栏、32 px 行与右上设置、照片四个大图标、原生触区与草图共用同一批按钮', () => {
  const d = new DeviceModel(0, spec)
  d.dispatch('gesture', 'tap')
  d.dispatch('select', 0)
  d.dispatch('mute')
  // Clear the transient readout before checking the resting header.
  assert.match(screenMarkup(d.state), /data-status-muted[^>]*>.*?<rect x="143" y="5" width="14"/s)
  d.dispatch('light',-5)
  const adjusting = screenMarkup(d.state)
  assert.match(adjusting, /data-status-muted[^>]*>.*?<rect x="143" y="5" width="14"/s)
  // The compact panel ends before y=26, the top of the first face preview.
  assert.match(adjusting, /data-readout="light"><rect [^>]*height="24"[^>]*><\/rect><rect x="3" y="1" width="136" height="22"/)
  d.tick(d.state.overlay.until)
  const svg = screenMarkup(d.state)
  // The face list: back at the left, title centred, the delete key at the right.
  assert.doesNotMatch(svg, /data-popup="1"/)
  assert.match(svg, /data-screen-back="1"><rect x="0" y="0" width="36" height="24"/)
  assert.match(svg, /data-screen-command="delete"><rect x="124" y="0" width="36" height="24"/)
  assert.doesNotMatch(svg, /data-gear="1"/)
  assert.match(svg, /data-status-muted(?:="[^"]*")?[^>]*><rect x="109" y="5" width="14"/)
  assert.match(svg, /data-action-row="0"><rect x="7" y="26" width="146" height="32"/)
  assert.match(svg, /data-action-row="1"><rect x="7" y="60" width="146" height="32"/)
  assert.match(svg, /data-action-row="2"><rect x="7" y="94" width="146" height="32"/)
  assert.doesNotMatch(svg, /data-action-row="3"/)
  // The selected mark is the check alone, with no disc.
  assert.match(svg, /data-icon="check"[^>]*data-checked="1"/)
  d.dispatch('module', 'photo')
  d.dispatch('gesture', 'tap')
  for (const sketch of [true, false]) {
    const bar = screenMarkup(d.state, null, { sketch })
    assert.match(bar, /data-popup="1"/)
    // Air: a continuous tool strip, 38 px touch targets and 24 px glyphs.
    for (const [i, x] of [[0, 4], [1, 42], [2, 80], [3, 118]]) {
      assert.ok(bar.includes('data-action-row="' + i + '"><rect x="' + x + '" y="6" width="38" height="44"'))
    }
    for (const kind of ['album', 'nowPlaying', 'repeat', 'settings']) assert.match(bar, new RegExp('data-icon="' + kind + '(_s)?"'))
    assert.equal(bar.includes('data-sketch-guides'), sketch)
  }
  d.dispatch('gesture', 'back')
  d.dispatch('gesture', 'hold')
  // Sub pages keep a thin back mark in a 36 × 24 target against the top edge and list rows of 32 px.
  const sub = screenMarkup(d.state)
  assert.match(sub, /data-screen-back="1"><rect x="0" y="0" width="36" height="24"/)
  assert.match(sub, /data-action-row="\d"><rect x="7" y="\d+" width="146" height="32"/)
})

test('相簿内点缩略图进入单张，从此张播放；切相簿保留模式，主动开幻灯片从当前图重新计时', () => {
  const d = new DeviceModel(0, spec)
  d.dispatch('module', 'photo')
  d.dispatch('gesture', 'tap')
  enter(d, 0)
  assert.equal(shown(d), 'browseAlbums')
  assert.equal(menu(d.state).title, '选择相簿')
  enter(d, 1)
  assert.equal(shown(d), 'photoGrid')
  assert.equal(menu(d.state).title, '旅行')
  assert.equal(menu(d.state).rows.length, 8)
  d.dispatch('tick', 30000)
  enter(d, 1)
  assert.equal(shown(d), 'photoView')
  // Up and down page through the album; a tap hides and shows the icon sheet.
  d.dispatch('gesture', 'up')
  assert.equal(d.state.stack.at(-1).index, 2)
  d.dispatch('gesture', 'tap')
  assert.equal(d.state.stack.at(-1).sheet, false)
  d.dispatch('gesture', 'tap')
  // The sheet: back (to the album), play from here, delete.
  assert.deepEqual(menu(d.state).rows, ['返回', '从此张播放', '删除照片'])
  assert.match(screenMarkup(d.state), /data-icon="goBack"/)
  enter(d, 0)
  assert.equal(shown(d), 'photoGrid')
  enter(d, 2)
  enter(d, 1)
  assert.equal(shown(d), 'photo')
  assert.equal(d.state.album, 1)
  assert.equal(d.state.photoIndex, 2)
  assert.equal(d.state.photoPaused, false)
  assert.equal(d.state.playing, true)
  d.dispatch('tick', 34999)
  assert.equal(d.state.photoIndex, 2)
  d.dispatch('tick', 35000)
  assert.equal(d.state.photoIndex, 3)
  d.dispatch('gesture', 'hold')
  assert.equal(shown(d), 'albums')
  enter(d, 4)
  assert.equal(d.state.album, 4)
  assert.equal(d.state.photoPaused, false)
  d.dispatch('externalPlayback', false)
  d.dispatch('gesture', 'tap')
  assert.equal(menu(d.state).rows[2], '循环播放')
  enter(d, 2, 2)
  // The overlay stays open; the mode note sits under the icons.
  assert.equal(shown(d), 'photoMenu')
  assert.equal(d.state.overlay.kind, 'photoMode')
  assert.equal(menu(d.state).rows[2], '单张播放')
  assert.equal(d.state.photoPaused, true)
  d.dispatch('gesture', 'back')
  d.dispatch('gesture', 'up')
  const current = d.state.photoIndex
  d.dispatch('gesture', 'tap')
  enter(d, 2)
  assert.equal(menu(d.state).rows[2], '循环播放')
  d.dispatch('gesture', 'back')
  assert.equal(d.state.photoPaused, false)
  assert.equal(d.state.photoIndex, current)
  d.dispatch('tick', 39999)
  assert.equal(d.state.photoIndex, current)
  d.dispatch('tick', 40000)
  assert.equal(d.state.photoIndex, current + 1)
  assert.equal(d.state.playing, false)
  d.dispatch('gesture', 'tap')
  // The play order lives on the overlay (shuffle), not in photo settings.
  enter(d, 2, 3, 0, 0)
  assert.equal(d.state.photoSpeedMs, 3000)
  assert.ok(!menu(d.state).rows.includes('显示顺序'))
  enter(d, 2, 3, 4)
  assert.deepEqual(photoOrderFor(d.state), [13, 11, 9, 7, 5, 3, 1, 14, 12, 10, 8, 6, 4, 2, 0])
  assert.equal(d.state.photoClock && d.state.photoWeather, true)
  d.dispatch('gesture', 'back')
  d.dispatch('gesture', 'back')
  assert.match(screenMarkup(d.state), /22°C/)
  d.dispatch('module', 'clock')
  d.dispatch('gesture', 'hold')
  enter(d, 2, 1)
  assert.equal(temperatureText(d.state), '72°F')
  d.dispatch('module', 'photo')
  assert.match(screenMarkup(d.state), /72°F/)
  d.dispatch('scenario', 'no-metadata')
  assert.equal(temperatureText(d.state), '无天气数据')
})

test('音乐播放来自有效外部会话，静音保留播放进度，待机、无会话与设备菜单不能发起播放', () => {
  const d = newDevice({})
  d.dispatch('externalPlayback', true)
  assert.equal(d.state.playing, false)
  enter(d, 1)
  d.dispatch('externalPlayback', true)
  d.dispatch('tick', 2000)
  d.dispatch('mute')
  d.dispatch('tick', 3500)
  assert.equal(d.state.playing, true)
  assert.equal(d.state.progress, 3)
  d.dispatch('externalPlayback', false)
  d.dispatch('tick', 8500)
  assert.equal(d.state.progress, 3)
  d.dispatch('externalPlayback', true)
  d.dispatch('tick', 9000)
  assert.equal(d.state.muted, true)
  assert.equal(d.state.progress, 4)
  d.dispatch('externalPlayback', false)
  d.dispatch('module', 'settings')
  assert.deepEqual(menu(d.state).rows, ['颜色 · 红'])
  assert.equal(d.state.muted, true)
  assert.equal(d.state.playing, false)
  d.dispatch('scenario', 'bluetooth')
  d.dispatch('externalPlayback', true)
  assert.equal(d.state.playing, false)
  // The phone pairs from its own side (test bench); settings have no connection page.
  d.dispatch('pair')
  assert.equal(d.state.btConnected, true)
  d.dispatch('externalPlayback', true)
  assert.equal(d.state.playing, true)
  d.dispatch('powerHold')
  d.dispatch('externalPlayback', true)
  assert.equal(d.state.playing, false)
  assert.equal(d.state.standby, true)
})

test('module.pixel · 推荐默认播一遍，四种原生尺寸共用居中画布、时长与八种边框', () => {
  const d = new DeviceModel(0, spec)
  d.dispatch('module', 'pixel')
  const frame = screenMarkup(d.state)
  assert.match(frame, /data-pixel-canvas="16 0 128 128" data-pixel-frame="0"/)
  // Colour: more than three fills inside the canvas.
  const canvas = frame.slice(frame.indexOf('data-pixel-canvas'), frame.indexOf('</g>', frame.indexOf('data-pixel-canvas')))
  assert.ok(new Set([...canvas.matchAll(/fill="(#[0-9a-f]{6})"/g)].map(m => m[1])).size > 3)
  d.dispatch('tick', 250)
  assert.equal(workFrame(d.state), 2)
  assert.notEqual(screenMarkup(d.state), frame)
  d.dispatch('tick', 1999)
  assert.equal(d.state.work[0], 0)
  d.dispatch('tick', 2000)
  assert.equal(d.state.work[0], 1)
  d.dispatch('tick', 4000)
  assert.equal(d.state.work[0], 2)
  d.dispatch('gesture', 'up')
  assert.deepEqual([d.state.category, d.state.work[0]], [0, 3])
  for(const size of [128,64,32,16]){
    d.dispatch('gesture','up')
    assert.match(screenMarkup(d.state), new RegExp('data-pixel-size="'+size+'"'))
  }
  d.dispatch('gesture', 'tap')
  assert.equal(shown(d), 'pixelMenu')
  assert.deepEqual(menu(d.state).rows, ['推荐', '播放时长', '播放边框'])
  let sheet = screenMarkup(d.state)
  assert.match(sheet, /data-popup="pixelMenu"/)
  for (const kind of ['heart', 'timer', 'frame']) assert.match(sheet, new RegExp('data-sheet-key="' + kind + '"'))
  assert.doesNotMatch(sheet, /data-screen-command="settings"/)
  enter(d, 1, 6)
  assert.equal(d.state.pixelDuration, 6)
  assert.equal(shown(d), 'pixelMenu')
  // Borders: eight unnamed screen-shaped previews, four per screen, the first (none) chosen.
  enter(d, 2)
  assert.equal(shown(d), 'pixelBorder')
  let svg = screenMarkup(d.state)
  assert.equal((svg.match(/data-border-preview=/g) || []).length, 4)
  assert.match(svg, /data-carousel-dots="1\/2"/)
  assert.match(svg, /data-border-preview="0"[\s\S]*data-border-chosen/)
  // The middle shows the grey pixel placeholder, not the work; the choice is a highlight outline, no check.
  assert.equal((svg.match(/data-icon="pixelArea"/g) || []).length, 4)
  assert.doesNotMatch(svg, /data-checked/)
  assert.doesNotMatch(svg, /霓虹双线|氛围光/)
  d.dispatch('gesture', 'up')
  svg = screenMarkup(d.state)
  assert.match(svg, /data-carousel-dots="2\/2"/)
  assert.match(svg, /data-border-preview="7"/)
  d.dispatch('select', 6)
  assert.equal(d.state.pixelBorder, 6)
  assert.equal(shown(d), 'pixelMenu')
  // The category key updates the artwork and icon in place.
  enter(d, 0)
  assert.equal(d.state.singleWork, false)
  assert.equal(d.state.category, 1)
  assert.equal(shown(d), 'pixelMenu')
  sheet = screenMarkup(d.state)
  assert.match(sheet, /data-sheet-key="musicBars"/)
  assert.match(sheet, /data-feedback-kind="sheet"/)
  assert.match(sheet, /<desc>音乐EQ<\/desc>/)
  for(const [index,icon] of [[2,'custom1'],[3,'custom2'],[4,'custom3'],[0,'heart'],[1,'musicBars']]){
    enter(d,0)
    assert.equal(d.state.category,index)
    assert.equal(shown(d),'pixelMenu')
    assert.deepEqual([d.state.pixelDuration,d.state.pixelBorder],[6,6])
    assert.match(screenMarkup(d.state),new RegExp('data-sheet-key="'+icon+'"'))
    if(index===0)assert.equal(d.state.work[0],3)
  }
  d.dispatch('gesture', 'back')
  d.dispatch('gesture', 'hold')
  assert.equal(shown(d), 'pixelMenu')
  d.dispatch('gesture', 'back')
  assert.equal(d.state.work[1], 0)
  d.dispatch('tick', 64001)
  assert.equal(d.state.work[1], 1)
})

test('歌词自动混合只在有效换歌时改变，手选样式后固定；基础配置无歌词模块', () => {
  const d = new DeviceModel(0, spec)
  d.dispatch('module', 'lyrics')
  // Mixed is the last lyric effect; no settings page.
  d.dispatch('gesture', 'hold')
  assert.equal(shown(d), 'themes')
  assert.equal(menu(d.state).rows.at(-1), '混合效果')
  assert.doesNotMatch(screenMarkup(d.state), /data-gear/)
  enter(d, 5)
  assert.equal(shown(d), 'lyrics')
  assert.equal(d.state.lyricMixed, true)
  d.dispatch('gesture', 'tap')
  assert.equal(menu(d.state).checked, 5)
  d.dispatch('gesture', 'back')
  d.dispatch('tick', 6000)
  assert.equal(d.state.lyricTheme, 0)
  d.dispatch('next')
  assert.equal(d.state.lyricTheme, 1)
  d.dispatch('tick', 6460)
  d.dispatch('source')
  d.dispatch('next')
  assert.equal(d.state.lyricTheme, 1)
  d.dispatch('gesture', 'tap')
  enter(d, 2)
  d.dispatch('source')
  d.dispatch('previous')
  assert.equal(d.state.lyricTheme, 2)
  d.dispatch('region', 'basic')
  assert.equal(shown(d), 'settings')
})

test('settings.rgb 中央预览只应用当前项，静态和动态互斥，重复点按不跳项', () => {
  const d = new DeviceModel(0, spec)
  d.dispatch('module', 'settings')
  const s = d.state
  const apply = () => d.dispatch('command', 'part:0:2')
  const selection = () => [s.lightMode, s.lightColor, s.lightEffect]
  for (let i = 0; i < 8; i++) {
    const effect = 8 - i
    Object.assign(s, { lightColor: i, lightMode: 0, lightEffect: effect })
    assert.match(screenMarkup(s), /data-screen-command="part:0:2" data-light-apply="static" data-press="key"/)
    d.dispatch('gesture', 'up')
    assert.deepEqual(selection(), [0, i, effect])
    assert.match(screenMarkup(s), /data-screen-command="part:0:2" data-light-apply="dynamic" data-press="key"/)
    apply()
    assert.deepEqual(selection(), [effect, i, effect])
    assert.match(screenMarkup(s), /data-effect-state="on"/)
    apply()
    assert.deepEqual(selection(), [effect, i, effect])
    d.dispatch('gesture', 'down')
    assert.deepEqual(selection(), [effect, i, effect])
    assert.match(screenMarkup(s), /data-swatch-state="off"/)
    apply()
    assert.deepEqual(selection(), [0, i, effect])
    assert.match(screenMarkup(s), /data-swatch-state="on"/)
    apply()
    assert.deepEqual(selection(), [0, i, effect])
  }
  d.dispatch('light', -100)
  assert.equal(s.lightOn, false)
  assert.match(screenMarkup(s), /data-swatch-state="off"/)
  apply()
  assert.deepEqual([s.lightOn, s.light, s.lightColor], [true, spec.behavior.model.lightStep, 7])
  assert.match(screenMarkup(s), /data-swatch-state="on"/)
  d.dispatch('gesture', 'up')
  apply()
  d.dispatch('light', -100)
  assert.match(screenMarkup(s), /data-effect-state="off"/)
  apply()
  assert.match(screenMarkup(s), /data-effect-state="on"/)
})

test('设置三屏上下循环：静态灯光左右键与色块、轮播点和颜色名、动态灯效图标与轮播点、无标题系统页三块入口', () => {
  const d = new DeviceModel(0, spec)
  d.dispatch('module', 'settings')
  const titles = []
  for (let i = 0; i < 4; i++) { titles.push(menu(d.state).title); d.dispatch('gesture', 'up') }
  // Screens wrap round both ways, like the modules left and right.
  assert.deepEqual(titles, ['静态灯光', '动态灯效', '系统', '静态灯光'])
  d.dispatch('gesture', 'down'); d.dispatch('gesture', 'down')
  assert.equal(menu(d.state).title, '系统')
  d.dispatch('gesture', 'up')
  assert.equal(menu(d.state).title, '静态灯光')
  // Left and right still move between modules, never between screens.
  d.dispatch('gesture', 'right')
  assert.equal(d.state.module, 'lyrics')
  d.dispatch('gesture', 'left')
  assert.equal(menu(d.state).title, '静态灯光')
  // Static light: the block between a left and a right key, the eight
  // colours as chips under them; no selected mark, no names.
  let svg = screenMarkup(d.state)
  assert.match(svg, /data-colour-block="1"/)
  assert.match(svg, /data-screen-command="part:0:0"[^>]*data-press="key"/)
  assert.match(svg, /data-action-row="0"[^>]*data-press="key"/)
  assert.match(svg, /data-key-glyph="left"/)
  assert.match(svg, /data-key-glyph="right"/)
  // Under them the same dim dots and name as Light effects.
  assert.match(svg, /data-position-dots="1\/8"/)
  assert.match(svg, /data-colour-name="1"/)
  assert.doesNotMatch(svg, /data-chip=|data-colour-mark=|data-speaker-sketch=/)
  // The right key steps forward, red to white then round; the left key back.
  for (let i = 1; i < 8; i++) enter(d, 0)
  assert.deepEqual([d.state.lightColor, d.state.lightOn, d.state.lightMode], [7, true, 0])
  assert.match(screenMarkup(d.state), /data-swatch="#ffffff"/)
  enter(d, 0)
  assert.equal(d.state.lightColor, 0)
  d.dispatch('command', 'part:0:0')
  assert.equal(d.state.lightColor, 7)
  d.dispatch('command', 'part:0:0'); d.dispatch('command', 'part:0:0'); d.dispatch('command', 'part:0:0'); d.dispatch('command', 'part:0:0'); d.dispatch('command', 'part:0:0')
  assert.equal(d.state.lightColor, 2)
  // From a dynamic effect the first key press goes back to the colour shown.
  d.state.lightMode = 4
  enter(d, 0)
  assert.deepEqual([d.state.lightColor, d.state.lightMode], [2, 0])
  // Light effects: the effect's large icon, position dots and its name.
  d.dispatch('gesture', 'up')
  svg = screenMarkup(d.state)
  assert.match(svg, /data-effect-state="off"/)
  assert.match(svg, /data-effect-icon="breathe"/)
  assert.match(svg, /data-effect-dots="1\/8"/)
  assert.match(svg, /data-effect-name="1"/)
  const effect = d.state.lightEffect
  enter(d, 0)
  assert.deepEqual([d.state.lightMode, d.state.lightEffect], [effect, effect])
  assert.match(screenMarkup(d.state), /data-effect-state="on"/)
  enter(d, 0)
  assert.equal(d.state.lightMode, effect % 8 + 1)
  for (let i = 0; i < 7; i++) enter(d, 0)
  assert.equal(d.state.lightMode, effect)
  d.dispatch('command', 'part:0:0')
  assert.equal(d.state.lightMode, (effect + 6) % 8 + 1)
  // System: no title; language, device info and factory reset tiles.
  d.dispatch('gesture', 'up')
  svg = screenMarkup(d.state)
  assert.doesNotMatch(svg, /data-settings-title=/)
  assert.match(svg, /data-language-current="1"/)
  for (const tile of ['globe', 'info', 'trash']) assert.match(svg, new RegExp('data-system-tile="' + tile + '"'))
  // Language opens the list page with a title and back.
  enter(d, 0)
  assert.equal(shown(d), 'language')
  d.dispatch('gesture', 'back')
  assert.equal(shown(d), 'settings')
  // Device info opens its page.
  enter(d, 1)
  assert.equal(shown(d), 'about')
  d.dispatch('gesture', 'back')
  // Reset: the shared confirmation.
  enter(d, 2)
  assert.equal(shown(d), 'confirm')
})

test('十九种语言的子页居中标题逐段完整显示，照片弹窗只用图标', () => {
  const normalize = value => value.replace(/\s/gu, '').normalize('NFC')
  function check(d, selector, target, right) {
    const seen=[]
    let frames=1
    for(let i=0;i<frames;i++){
      d.dispatch('tick', d.state.lastTouch + 2400 * i)
      const region=selector(screenMarkup(d.state))
      frames=Number(region.match(/data-label-frames="(\d+)"/)?.[1] ?? 1)
      for(const match of region.matchAll(/data-lcd-text(?:="([^"]*)")?[^>]* transform="translate\((\d+) [^"]*\) scale\(1\)"[^>]*><desc>([^<]*)<\/desc>/g)){
        const label=match[3].replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('&#39;', "'")
        assert.ok(Number(match[2])+textWidth(label,match[1]==='small'?'small':undefined)<=right, d.state.locale+': '+label)
        seen.push(label)
      }
    }
    assert.equal(normalize(seen.join('')), normalize(target), d.state.locale + ' / '+target)
  }
  for(const {id:locale} of spec.behavior.locales){
    const d=newDevice({setupComplete:true,locale,faceId:'digital'})
    d.dispatch('module','photo')
    d.dispatch('gesture','tap')
    const bar=screenMarkup(d.state).split('data-sketch-region="popup"')[1]
    assert.doesNotMatch(bar, /data-lcd-text/, locale + ': photo popup has no words')
    for(let i=0;i<4;i++)assert.ok(bar.includes('<desc>'+localizeDevice(menu(d.state).rows[i],locale).replaceAll('&','&amp;')+'</desc>'), locale+' '+i)
    // The watch face and pixel sheets are icons only too.
    for(const module of ['clock','pixel']){
      d.dispatch('module',module)
      d.dispatch('gesture','tap')
      const sheet=screenMarkup(d.state).split('data-sketch-region="popup"')[1]
      assert.doesNotMatch(sheet, /data-lcd-text/, locale + ': '+module+' popup has no words')
      d.dispatch('gesture','back')
    }
    for(const [module,open] of [['clock',[0]],['photo',null],['pixel',[1]]]){
      d.dispatch('module',module)
      d.dispatch('mute')
      d.dispatch('gesture','hold')
      if(open)enter(d,...open)
      const header=svg=>svg.split('data-sketch-region="header"')[1].split('data-sketch-region="feedback"')[0]
      check(d,header,localizeDevice(menu(d.state).title,locale),136)
      d.dispatch('mute')
      d.dispatch('gesture','back')
    }
  }
})

test('系统与表盘按同一时制和日期显示，所有表盘 12 小时读数可辨上午下午', () => {
  const time=new Date(2026,10,30,15,47,12).getTime()
  const d=new DeviceModel(time,spec,{profile:{setupComplete:true,locale:'en',faceId:'digital'}})
  // Watch face sheet: the hour cycle and the unit switch in place.
  d.dispatch('gesture','tap')
  enter(d,2)
  assert.equal(d.state.overlay.text,'当前为 12 小时制')
  assert.match(screenMarkup(d.state),/data-sheet-key="clock12"/)
  enter(d,1)
  assert.equal(d.state.overlay.text,'华氏度')
  assert.match(screenMarkup(d.state),/data-sheet-key="tempF"/)
  assert.equal(clockText(d.state),'03:47')
  assert.equal(clockPeriod(d.state),'PM')
  assert.equal(dateText(d.state),'2026-11-30')
  assert.equal(temperatureText(d.state),'72°F')
  d.dispatch('gesture','back')
  for(let i=0;i<6;i++){
    assert.match(screenMarkup(d.state), /<desc>PM<\/desc>/)
    d.dispatch('gesture','up')
  }
  // Time format lives on the watch face sheet only.
  d.dispatch('gesture','hold')
  enter(d,2)
  assert.equal(d.state.overlay.text,'当前为 24 小时制')
  assert.equal(clockText(d.state),'15:47')
  // Date format opens the choice list titled Date format.
  enter(d,3)
  assert.equal(menu(d.state).title,'日期格式')
  enter(d,1)
  assert.equal(dateText(d.state),'30-11-2026')
  assert.equal(clockPeriod(d.state),'')
})

test('相簿像 iPhone：两个空相簿与末尾全部照片，选择相簿整屏四个切换，多选删除、单张删除都经统一确认弹窗', () => {
  const d = new DeviceModel(0, spec)
  d.dispatch('module', 'photo')
  d.dispatch('gesture', 'tap')
  enter(d, 0)
  let svg = screenMarkup(d.state)
  // Choose album: four whole 5:4 previews per screen, no names, carousel dots at the right.
  assert.deepEqual(menu(d.state).rows, ['家人', '旅行', '夜景', '星空', '全部照片'])
  // Each preview is 50 × 40 with two stacked cards behind it (4 px), in even gaps.
  for (const [i, x, y] of [[0, 20, 29], [1, 86, 29], [2, 20, 81], [3, 86, 81]]) assert.ok(svg.includes('data-action-row="' + i + '"><rect x="' + x + '" y="' + y + '" width="50" height="44"'), 'album ' + i)
  assert.equal((svg.match(/data-album-layer="2"/g) ?? []).length, 4)
  assert.equal((svg.match(/data-album-empty="1"/g) ?? []).length, 2)
  assert.match(svg, /data-album-page="0\/2"/)
  assert.match(svg, /data-carousel-dots="1\/2"/)
  assert.doesNotMatch(svg, /data-scrollbar/)
  assert.doesNotMatch(svg, /<desc>家人<\/desc><path/)
  d.dispatch('gesture', 'up')
  svg = screenMarkup(d.state)
  assert.match(svg, /data-album-page="1\/2"/)
  assert.ok(svg.includes('data-action-row="4"><rect x="20" y="29" width="50" height="44"'))
  assert.doesNotMatch(svg, /data-action-row="0"/)
  enter(d, 4)
  // All photos: a 3 × 3 grid of crops with no words, album name in the header, multi-select at the right.
  svg = screenMarkup(d.state)
  assert.equal(menu(d.state).title, '全部照片')
  assert.equal(menu(d.state).rows.length, 15)
  // Nine 44 × 30 photos fully on screen (targets take in half of each gap); the rest scroll, with the bar at the right.
  for (const [i, x, y] of [[0, 7, 26], [1, 56, 26], [2, 105, 26], [3, 7, 60], [8, 105, 94]]) assert.ok(svg.includes('data-action-row="' + i + '"><rect x="' + x + '" y="' + y + '" width="49" height="34"'), 'photo ' + i)
  assert.doesNotMatch(svg, /data-action-row="9"/)
  assert.match(svg, /data-scrollbar=/)
  assert.match(svg, /data-screen-command="select"><rect x="124" y="0" width="36" height="24"/)
  d.dispatch('command', 'select')
  enter(d, 0, 3)
  svg = screenMarkup(d.state)
  assert.equal((svg.match(/data-picked="1"/g) ?? []).length, 2)
  assert.equal((svg.match(/data-picked="0"/g) ?? []).length, 7)
  assert.doesNotMatch(svg, /fill-opacity="\.45"/)
  assert.match(svg, /data-floating-delete="2"/)
  d.dispatch('command', 'delete')
  assert.equal(shown(d), 'confirm')
  svg = screenMarkup(d.state)
  // One popup type: message on top, Cancel left and the action right.
  assert.match(svg, /data-confirm="deletePhotos"/)
  assert.ok(svg.indexOf('data-confirm-button="cancel"') < svg.indexOf('data-confirm-button="action"'))
  enter(d, 0)
  assert.equal(d.state.library.length, 15)
  d.dispatch('command', 'delete')
  enter(d, 1)
  assert.equal(d.state.library.length, 13)
  assert.ok(!d.state.library.includes(0) && !d.state.library.includes(3))
  assert.equal(d.state.stack.at(-1).selecting, false)
  // Deleting from All photos removes the photo from every album too.
  enter(d, 0)
  assert.equal(shown(d), 'photoView')
  enter(d, 2)
  assert.equal(d.state.stack.at(-1).key, 'deletePhoto')
  enter(d, 1)
  assert.equal(shown(d), 'photoGrid')
  assert.equal(d.state.library.length, 12)
  assert.ok(!d.state.library.includes(1))
  d.dispatch('gesture', 'back')
  d.dispatch('gesture', 'down')
  enter(d, 1)
  assert.equal(menu(d.state).rows.length, 7)
  d.dispatch('gesture', 'back')
  enter(d, 2)
  assert.equal(menu(d.state).rows.length, 0)
  assert.match(screenMarkup(d.state), /data-album-empty="1"/)
  assert.doesNotMatch(screenMarkup(d.state), /data-screen-command="select"/)
})

test('表盘列表右上角删除键进入删除模式：行尾改为删除标记，二次确认提示可在 App 重新下载，至少保留一个表盘', () => {
  const d = new DeviceModel(0, spec)
  d.dispatch('gesture', 'tap')
  assert.deepEqual(menu(d.state).rows, ['表盘列表', '温度单位', '24 小时制', '日期格式'])
  enter(d, 0)
  assert.equal(shown(d), 'faces')
  let svg = screenMarkup(d.state)
  assert.match(svg, /data-header-key="delete"/)
  assert.match(svg, /data-checked="1"/)
  d.dispatch('command', 'delete')
  svg = screenMarkup(d.state)
  assert.match(svg, /data-header-active="1"/)
  assert.doesNotMatch(svg, /data-checked/)
  assert.equal((svg.match(/data-delete-face=/g) ?? []).length, 3)
  enter(d, 0)
  assert.equal(shown(d), 'confirm')
  assert.equal(menu(d.state).title, '删除后可通过 App 下载使用')
  enter(d, 1)
  assert.equal(shown(d), 'faces')
  assert.equal(d.state.stack.at(-1).deleting, true)
  assert.equal(menu(d.state).rows.length, 5)
  // The current face was deleted: the clock falls back to the first one left.
  assert.equal(d.state.faceId, 'stacked')
  for (let i = 0; i < 4; i++) enter(d, 0, 1)
  assert.deepEqual(menu(d.state).rows, ['时间与状态'])
  enter(d, 0)
  assert.equal(shown(d), 'faces')
  assert.equal(d.state.overlay.text, '至少保留一个表盘')
  assert.equal(d.state.faceId, 'status')
  // Back first leaves delete mode, then the list.
  d.dispatch('gesture', 'back')
  assert.equal(shown(d), 'faces')
  assert.equal(d.state.stack.at(-1).deleting, false)
  d.dispatch('gesture', 'back')
  assert.equal(shown(d), 'clockMenu')
})

test('待机时长按电源开机：先播 8 秒开机动画（硬件冷启动时长，250 帧 × 32 ms），期间不响应触控，结束后回到表盘', () => {
  const d = new DeviceModel(0, spec)
  d.dispatch('powerHold')
  assert.equal(d.state.standby, true)
  d.dispatch('powerHold')
  assert.equal(d.state.standby, false)
  assert.match(screenMarkup(d.state), /data-boot-frame="0"/)
  d.dispatch('tick', 3200)
  assert.match(screenMarkup(d.state), /data-boot-frame="100"/)
  d.dispatch('gesture', 'tap')
  assert.equal(d.state.stack.length, 0)
  d.dispatch('eq')
  assert.equal(d.state.preset, 0)
  d.dispatch('tick', 7999)
  assert.match(screenMarkup(d.state), /data-boot-frame="249"/)
  d.dispatch('tick', 8000)
  assert.doesNotMatch(screenMarkup(d.state), /data-boot-frame/)
  assert.equal(d.state.module, 'clock')
  // 1.5: no short-press screen off; in standby the knob press does nothing.
  d.dispatch('powerShort')
  assert.deepEqual([d.state.screenOff, d.state.standby], [false, false])
  d.dispatch('powerHold')
  d.dispatch('volumePress')
  assert.deepEqual([d.state.standby, d.state.screenOff], [true, false])
  d.dispatch('powerHold')
  assert.match(screenMarkup(d.state), /data-boot-frame="0"/)
})

test('slideshow themes are full-screen transitions between photos, never zooming', () => {
  const d = new DeviceModel(0, spec, { profile: { setupComplete: true, locale: 'zh-Hans', faceId: 'stacked' } })
  const s = d.state
  s.module = 'photo'
  d.tick(1000)
  for (let theme = 0; theme < 6; theme++) {
    s.photoTheme = theme
    const before = s.photoIndex
    d.dispatch('gesture', 'up')
    assert.notEqual(s.photoIndex, before)
    assert.equal(s.photoShift.from, before)
    d.tick(s.photoShift.at + 350)
    const mid = screenMarkup(s)
    // Both photos are drawn half way through, and nothing is scaled.
    assert.equal((mid.match(/data-photo-id=/g) || []).length, 2, 'theme ' + theme)
    assert.doesNotMatch(mid, /scale\((?!-1 1)/)
    d.tick(s.photoShift.at + 700)
    assert.equal(s.photoShift, null)
    assert.equal((screenMarkup(s).match(/data-photo-id=/g) || []).length, 1)
  }
})

test('测试事件：蓝牙与 USB 音频（UAC）连接、断开和切换各有对应提示，新用户初次使用回到选择语言', () => {
  const d = new DeviceModel(0, spec, { profile: { setupComplete: true, locale: 'zh-Hans', faceId: 'digital' } })
  const s = d.state
  assert.deepEqual([s.source, s.usbReady, s.btConnected], ['USB', true, false])
  // A new Bluetooth connection takes the speaker over.
  d.dispatch('link', { kind: 'bt', on: true })
  assert.deepEqual([s.source, s.btConnected, s.playing], ['BT', true, false])
  assert.deepEqual([s.overlay.kind, s.overlay.text], ['link', '蓝牙已连接'])
  // Connected: the Bluetooth icon in its blue, no slash.
  assert.match(screenMarkup(s), /data-icon="bluetooth" data-link-state="on" data-feedback-icon="link"[^>]*fill="#3d8eff"/)
  assert.doesNotMatch(screenMarkup(s), /data-link-slash/)
  // The source key toggles between connected sources with the icon toast.
  d.dispatch('source')
  assert.deepEqual([s.source, s.overlay.kind], ['USB', 'source'])
  d.dispatch('source')
  assert.equal(s.source, 'BT')
  // Losing the source in use pauses and falls back to USB audio.
  d.dispatch('externalPlayback', true)
  assert.equal(s.playing, true)
  d.dispatch('link', { kind: 'bt', on: false })
  assert.deepEqual([s.source, s.btConnected, s.playing, s.overlay.text], ['USB', false, false, '蓝牙已断开'])
  // Lost: the same blue icon crossed by a red slash, cut one pixel clear of it.
  assert.match(screenMarkup(s), /data-link-state="off"><path data-icon="bluetooth"[^>]*fill="#3d8eff"[^>]*><\/path><path data-link-slash="1"[^>]*fill="#ff453a"/)
  d.dispatch('link', { kind: 'uac', on: false })
  assert.deepEqual([s.usbReady, s.overlay.text], [false, 'USB 音频已断开'])
  // Switching to a source that is not connected shows its slashed icon.
  d.dispatch('source')
  assert.match(screenMarkup(s), /data-link-state="off"><path data-icon="bluetooth" data-feedback-icon="source"/)
  d.dispatch('link', { kind: 'uac', on: true })
  assert.deepEqual([s.source, s.usbReady, s.overlay.text], ['USB', true, 'USB 音频已连接'])
  // A new user's first start goes back to choosing a language.
  d.dispatch('newUser')
  assert.equal(d.state.setupComplete, false)
  assert.equal(menu(d.state).page, 'setupLanguage')
})
