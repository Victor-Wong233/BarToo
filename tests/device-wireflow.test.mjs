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

test('control.volume · 暖橙连续滑条从空到满，不显示数字，反馈结束后完整恢复日期', () => {
  const d = newDevice({setupComplete:true,locale:'zh-Hans'})
  for(const [delta,expected] of [[-16,0],[1,6],[7,50],[7,94],[1,100]]) {
    d.dispatch('volume',delta)
    const svg=screenMarkup(d.state)
    assert.match(svg,/data-date-cover="1"/)
    assert.match(svg,/data-readout="volume"/)
    const bar=svg.split('data-readout="volume"')[1].split('</svg>')[0]
    assert.match(bar,/data-menu-art="speaker"/)
    assert.doesNotMatch(bar,/data-lcd-text|data-knob-mark/)
    const fill=bar.match(/<rect x="42" y="15" width="(\d+)" height="6" fill="#ffae64"[^>]*data-meter-fill="1"/)
    assert.equal(Number(fill?.[1]??0),expected)
    assert.ok(bar.includes('data-menu-art="thumb" transform="translate('+(42+expected)+' 18)"'))
  }
  d.tick(d.state.overlay.until)
  assert.doesNotMatch(screenMarkup(d.state),/data-date-cover|data-readout/)
})

test('control.light · 四个点仅表示功能页，亮度横条与颜色、灯效箭头互斥，底部只显示功能名', () => {
  const d = new DeviceModel(0, spec)
  for (const [index,kind] of ['strip','screen','static','dynamic'].entries()) {
    d.dispatch('lightPress')
    d.tick(d.state.now + 600)
    const svg=screenMarkup(d.state)
    assert.equal(d.state.knobTarget,kind)
    assert.ok(svg.includes('data-deck-page="'+kind+'" data-page-x="80"'))
    assert.ok(svg.includes('data-deck-position="'+(index+1)+'/4"'))
    assert.equal(svg.includes('data-slider-track="40 81"'),index<2)
    if(index<2){
      assert.match(svg,/<rect x="35" y="61" width="90" height="6"/)
      assert.match(svg,/data-menu-art="thumb" transform="translate\(120 64\)"/)
      d.dispatch('command','less')
      const thumb=index===0?112:111 // 80 px travel, 90 on the 0–100 or 10–100 scale.
      assert.ok(screenMarkup(d.state).includes('data-menu-art="thumb" transform="translate('+thumb+' 64)"'))
      d.dispatch('slider',{ratio:0})
      assert.match(screenMarkup(d.state),/data-menu-art="thumb" transform="translate\(40 64\)"/)
    }
    assert.equal(svg.includes('data-screen-command="prev"'),index>=2)
    assert.equal(svg.includes('data-screen-command="next"'),index>=2)
    assert.deepEqual([...svg.matchAll(/<desc>(.*?)<\/desc>/g)].map(m=>m[1]),[['灯带亮度','屏幕亮度','静态灯光','动态灯效'][index]])
    assert.doesNotMatch(svg,/data-type-position|data-knob-mark|data-deck-card|data-screen-back/)
  }
})

test('control.volume · 静音和恢复沿用同一外框与字号，19 种语言、一级与二级菜单不挪位',()=>{
  for(const {id:locale} of spec.behavior.locales)for(const header of [false,true]){
    const d=newDevice({setupComplete:true,locale})
    d.dispatch('module','settings')
    if(header)enter(d,0)
    for(const label of ['已静音','已恢复声音']){
      d.dispatch('volumePress')
      const svg=screenMarkup(d.state)
      const feedback=svg.split('data-readout="mute">')[1]
      assert.ok(feedback,locale)
      const frame=header?'x="6" y="1" width="148" height="22"':'x="6" y="3" width="148" height="30"'
      assert.ok(feedback.includes('<rect '+frame),locale)
      assert.ok(feedback.includes('data-lcd-text="1"'),locale)
      assert.ok(feedback.includes('<desc>'+localizeDevice(label,locale)+'</desc>'),locale)
      assert.doesNotMatch(svg,/data-status-muted/)
      d.tick(d.state.overlay.until)
      const resting=screenMarkup(d.state)
      if(label==='已静音')assert.ok(resting.includes('transform="translate(149 '+(header?12:8)+')" data-status-icon="mute"'))
      else assert.doesNotMatch(resting,/data-status-muted/)
    }
  }
})

test('control.volume · 五个默认页在提示消退后显示红色静音角标，转动 VOL 立即移除',()=>{
  for(const module of ['clock','photo','pixel','lyrics','settings']){
    const d=newDevice({setupComplete:true,locale:'zh-Hans'})
    d.dispatch('module',module)
    d.dispatch('volumePress')
    d.tick(d.state.overlay.until)
    const svg=screenMarkup(d.state)
    assert.match(svg,/data-status-muted="1" data-sketch-region="feedback" pointer-events="none"/)
    assert.match(svg,/transform="translate\(149 8\)" data-status-icon="mute"/)
    assert.equal(svg.split('fill="#ff514f"').length-1,1)
    d.dispatch('volume',-5)
    assert.doesNotMatch(screenMarkup(d.state),/data-status-muted/)
    assert.equal(d.state.muted,false)
  }
})

test('overlay.feedback · 上下首只显示一次，曲目切换不会触发第二条提示或覆盖后续操作',()=>{
  for(const key of ['previous','next']){
    const d=newDevice({setupComplete:true,locale:'zh-Hans'})
    d.dispatch('module','settings')
    d.dispatch(key)
    assert.equal(d.state.trackIndex,key==='next'?1:2)
    const first=d.state.overlay
    assert.equal(first.kind,'track')
    assert.equal(first.text,key==='next'?'下一首':'上一首')
    for(const now of [440,first.until-1]){
      d.tick(now)
      assert.equal(d.state.overlay,first)
      assert.doesNotMatch(screenMarkup(d.state),/data-notice-center|归途|窗边|夜航/)
    }
    d.tick(first.until)
    assert.equal(d.state.overlay,null)
    d.dispatch('module','lyrics')
    d.dispatch(key)
    assert.equal(d.state.hasLyrics,true)
    assert.doesNotMatch(screenMarkup(d.state),/暂无歌词/)
    d.dispatch('scenario','no-metadata')
    d.dispatch(key)
    d.tick(d.state.overlay.until)
    assert.equal(d.state.hasLyrics,false)
    assert.equal(d.state.overlay,null)
  }
  for(const input of ['next','previous','eq','source','lightPress','volumePress','volume']){
    const d=newDevice({setupComplete:true,locale:'zh-Hans'})
    d.dispatch('previous')
    d.tick(200)
    d.dispatch(input,-5)
    const last=d.state.overlay
    d.tick(700)
    assert.equal(d.state.overlay,last,input)
    d.tick(last.until)
    assert.equal(d.state.overlay,null)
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
          if (muted) assert.match(opened,/transform="translate\(149 119\)" data-status-icon="mute"/)
        }
        d.dispatch('gesture','back')
        assert.equal(shown(d),'clock')
        assert.ok(content(screenMarkup(d.state)) === before, face.id + ' closed · ' + lcdTheme)
      }
    }
  }
})

test('overlay.feedback · 全屏菜单暂时覆盖管理面板，退出后恢复原有热区，普通反馈仍避开静音图标', () => {
  for (const module of ['clock','photo','pixel']) {
    const d = newDevice({setupComplete:true,locale:'zh-Hans'})
    d.dispatch('module',module)
    d.dispatch('gesture','tap')
    const actions = rows(d)
    for (const muted of [false,true]) {
      d.state.muted = muted
      for (const input of ['eq','lightPress','lightPress','lightPress','source']) {
        d.dispatch(input)
        assert.ok(screenMarkup(d.state).includes('data-control-deck'))
        assert.deepEqual(rows(d),[])
      }
      d.tick(d.state.overlay.until)
      assert.deepEqual(rows(d),actions)
      for (const input of ['volumePress','volumePress']) {
        d.dispatch(input)
        const svg = screenMarkup(d.state)
        assert.deepEqual(rows(d),actions)
        const [,dy] = svg.match(/data-feedback-overlay="1"[^>]*pointer-events="none" transform="translate\(0 (\d+)\)"/)
        assert.equal(Number(dy),66)
        assert.ok(Number(dy)+56 <= 128)
      }
    }
  }
})

test('settings.rgb · 八种动态灯效和 EQ 持续运动，静态灯光和减弱动态模式保持静止', () => {
  const d=new DeviceModel(0, spec)
  const ink=(time,reduceMotion=false)=>{
    d.tick(time)
    return screenMarkup(d.state,null,{reduceMotion})
  }
  for (let i=0;i<3;i++)d.dispatch('lightPress')
  assert.ok(ink(600)===ink(970))
  d.dispatch('lightPress')
  for(let i=1;i<=8;i++){
    const now=d.state.now
    assert.equal(d.state.lightEffect,i)
    assert.ok(ink(now+600)!==ink(now+1050), 'effect '+i)
    assert.ok(ink(now+1100,true)===ink(now+1530,true))
    d.dispatch('light',10)
  }
  d.dispatch('eq')
  const now=d.state.now
  assert.ok(ink(now+600)!==ink(now+1040))
  assert.ok(ink(now+1100,true)===ink(now+1530,true))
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
  enter(resumed, 2, 2)
  assert.equal(shown(resumed), 'confirm')
  assert.equal(resumed.state.stack.at(-1).key, 'reset')
  enter(resumed, 0)
  assert.equal(shown(resumed), 'about')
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
  // The readout owns the header while it is visible.
  assert.doesNotMatch(screenMarkup(d.state),/data-status-muted/)
  d.dispatch('light',-10)
  const adjusting = screenMarkup(d.state)
  assert.ok(adjusting.includes('data-control-deck="light"'))
  assert.ok(!adjusting.includes('data-status-muted'))
  assert.equal(d.state.muted, true)
  d.tick(d.state.overlay.until)
  const svg = screenMarkup(d.state)
  // The face list: back at the left, title centred, the delete key at the right.
  assert.doesNotMatch(svg, /data-popup="1"/)
  assert.match(svg, /data-screen-back="1"><rect x="0" y="0" width="36" height="24"/)
  assert.match(svg, /data-screen-command="delete"><rect x="124" y="0" width="36" height="24"/)
  assert.doesNotMatch(svg, /data-gear="1"/)
  assert.match(svg, /transform="translate\(116 12\)" data-status-icon="mute"/)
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
  assert.deepEqual(menu(d.state).rows, ['蓝牙','语言','关于'])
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
  d.dispatch('source')
  d.dispatch('next')
  assert.equal(d.state.lyricTheme, 1)
  d.dispatch('gesture', 'tap')
  enter(d, 2)
  d.dispatch('source')
  d.dispatch('source')
  d.dispatch('previous')
  assert.equal(d.state.lyricTheme, 2)
  d.dispatch('region', 'basic')
  assert.equal(shown(d), 'settings')
})

test('settings.rgb · 切换分类只预览，旋转即时生效，点中央只应用当前项', () => {
  const d = new DeviceModel(0, spec)
  const s = d.state
  const apply = () => d.dispatch('command', 'middle')
  const selection = () => [s.lightMode, s.lightColor, s.lightEffect]
  d.dispatch('light',-100)
  assert.equal(s.lightOn,false)
  d.dispatch('lightPress')
  d.dispatch('lightPress')
  assert.equal(s.lightOn,false)
  apply()
  assert.deepEqual([s.lightOn, s.light, s.lightColor], [true, spec.behavior.model.lightStep, 1])
  for (let i=0; i<10; i++) {
    const color=(i+1)%10, nextColor=(i+2)%10
    const effect=i%8+1, nextEffect=(i+1)%8+1
    assert.deepEqual(selection(), [0,color,effect])
    d.dispatch('lightPress')
    assert.deepEqual(selection(), [0,color,effect])
    apply()
    apply()
    assert.deepEqual(selection(), [effect,color,effect])
    d.dispatch('light',10)
    assert.deepEqual(selection(), [nextEffect,color,nextEffect])
    d.dispatch('command','page:2')
    assert.deepEqual(selection(), [nextEffect,color,nextEffect])
    d.dispatch('light',10)
    assert.deepEqual(selection(), [0,nextColor,nextEffect])
    apply()
    assert.deepEqual(selection(), [0,nextColor,nextEffect])
  }
})

test('module.settings · 单屏三行，蓝牙、语言、关于可直接进入，信息只读', () => {
  const d = new DeviceModel(0, spec)
  d.dispatch('module','settings')
  for(const direction of ['up','down']){
    d.dispatch('gesture',direction)
    assert.deepEqual(menu(d.state).rows,['蓝牙','语言','关于'])
    assert.deepEqual(rows(d),[0,1,2])
  }
  enter(d,0)
  assert.deepEqual(menu(d.state).rows,['自动连接','未连接','未配对'])
  assert.deepEqual(rows(d),[0])
  assert.equal(d.state.btAutoConnect,true)
  enter(d,0)
  assert.equal(newDevice(d.getProfile()).state.btAutoConnect,false)
  d.dispatch('gesture','back')
  enter(d,1)
  assert.equal(shown(d),'language')
  assert.equal(menu(d.state).rows.length,19)
  d.dispatch('gesture','back')
  enter(d,2)
  assert.deepEqual(menu(d.state).rows,['固件版本','剩余空间','恢复出厂'])
  assert.deepEqual(rows(d),[2])
  enter(d,0,1)
  assert.equal(shown(d),'about')
  assert.ok(screenMarkup(d.state).includes('data-reset-button'))
})

test('settings.connection · 未配对、已连接、已断开各有对应文案，状态行不可操作', () => {
  const d = newDevice({setupComplete:true,locale:'zh-Hans'}), s = d.state
  d.dispatch('module','settings')
  enter(d,0)
  function check(connected, paired, captions, actions) {
    assert.equal(shown(d),'bluetooth')
    assert.deepEqual([s.btConnected,s.btPaired],[connected,paired])
    assert.deepEqual(menu(s).rows,['自动连接',...captions])
    assert.deepEqual(rows(d),actions)
    for (const i of [1,2]) {
      const disabled = !actions.includes(i)
      assert.equal(menu(s).controls[i].disabled,disabled)
      if (!disabled) continue
      const before = structuredClone(s.stack)
      enter(d,i)
      assert.deepEqual(s.stack,before)
      assert.deepEqual([s.btConnected,s.btPaired,s.btAutoConnect],[connected,paired,true])
      assert.equal(s.overlay,null)
    }
  }
  check(false,false,['未连接','未配对'],[0])
  d.dispatch('pair',true)
  d.tick(s.overlay.until)
  check(true,true,['断开连接','取消配对'],[0,1,2])
  enter(d,1)
  assert.match(screenMarkup(s),/<desc>断开设备？<\/desc>/)
  enter(d,1)
  assert.equal(s.overlay.text,'蓝牙已断开')
  d.tick(s.overlay.until)
  check(false,true,['已断开','取消配对'],[0,2])
  enter(d,2)
  assert.match(screenMarkup(s),/<desc>取消配对？<\/desc>/)
  enter(d,1)
  assert.equal(s.overlay.text,'已取消配对')
  d.tick(s.overlay.until)
  check(false,false,['未连接','未配对'],[0])
})

test('settings.connection · 蓝牙连接变化收起过时的确认框，USB 变化不影响蓝牙确认', () => {
  for (const [connected,index,key] of [[true,1,'disconnect'],[true,2,'forget'],[false,2,'forget']]) {
    const d = newDevice({setupComplete:true,locale:'zh-Hans'}), s = d.state
    d.dispatch('pair',true)
    if (!connected) d.dispatch('pair',false)
    d.dispatch('module','settings')
    enter(d,0,index)
    assert.equal(s.stack.at(-1).key,key)
    d.dispatch('link',{kind:'uac',on:false})
    d.dispatch('pair',connected)
    assert.equal(s.stack.at(-1).key,key)
    d.dispatch('pair',!connected)
    assert.equal(shown(d),'bluetooth')
    assert.doesNotMatch(screenMarkup(s),/data-confirm=/)
    assert.deepEqual([s.btConnected,s.btPaired,s.btReconnectPaused],[!connected,true,false])
  }
})

test('settings.connection · 已断开时外部移除配对也应关闭取消配对确认框', () => {
  const d = newDevice({setupComplete:true,locale:'zh-Hans',btPaired:true})
  d.dispatch('module','settings')
  enter(d,0,2)
  assert.equal(d.state.stack.at(-1).key,'forget')
  d.disconnect(true)
  assert.equal(shown(d),'bluetooth')
  assert.deepEqual(menu(d.state).rows,['自动连接','未连接','未配对'])
  assert.deepEqual(rows(d),[0])
})

test('settings.connection · 确认时重新核对连接及配对记录，过时操作不能产生成功提示', () => {
  for (const [index,paired] of [[1,true],[2,false]]) {
    const d = newDevice({setupComplete:true,locale:'zh-Hans'}), s = d.state
    d.dispatch('pair',true)
    d.dispatch('module','settings')
    enter(d,0,index)
    assert.equal(shown(d),'confirm')
    // Simulate a system update arriving just before the confirm callback.
    Object.assign(s,{btConnected:false,btPaired:paired})
    enter(d,1)
    assert.equal(shown(d),'bluetooth')
    assert.deepEqual([s.btConnected,s.btPaired,s.btReconnectPaused],[false,paired,false])
    assert.equal(s.overlay,null)
  }
})

test('settings.connection · 手动断开保留配对，重新开机才自动连接，取消配对或关闭开关则不连接',()=>{
  for(const action of ['disconnect','sourceHold','forget','off','unreachable']){
    const d=new DeviceModel(0,spec),s=d.state
    d.dispatch('link',{kind:'bt',on:true})
    d.dispatch('externalPlayback',true)
    d.dispatch('module','settings')
    enter(d,0)
    assert.deepEqual(rows(d),[0,1,2])
    if(action==='off')enter(d,0)
    if(action==='sourceHold')d.dispatch('sourceHold')
    else {
      const index=action==='forget'?2:1
      enter(d,index,0)
      assert.equal(s.btConnected,true)
      enter(d,index,1)
    }
    assert.deepEqual([s.btConnected,s.playing,s.btPaired,s.btAutoConnect],[false,false,action!=='forget',action!=='off'])
    assert.equal(s.btReconnectPaused,true)
    if(action==='unreachable')d.dispatch('link',{kind:'bt',on:false})
    d.tick(15000)
    assert.equal(s.btConnected,false)
    d.dispatch('powerHold')
    d.dispatch('powerHold')
    d.tick(s.bootAt+8000)
    assert.equal(s.btReconnectPaused,false)
    assert.equal(s.btConnected,['disconnect','sourceHold'].includes(action),action)
    assert.equal(s.playing,false)
  }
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
    for(const [module,open] of [['clock',[0]],['clock',[3]],['photo',null],['pixel',[1]]]){
      d.dispatch('module',module)
      d.dispatch('mute')
      d.dispatch('gesture','hold')
      if(open)enter(d,...open)
      const header=svg=>svg.split('data-sketch-region="header"')[1].split('data-sketch-region=')[0]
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
  // The gear opens clock settings. Its first row keeps the date formats.
  enter(d,3,0)
  assert.equal(menu(d.state).title,'日期格式')
  enter(d,1)
  assert.equal(shown(d),'clockSettings')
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
  assert.deepEqual(menu(d.state).rows, ['表盘列表', '温度单位', '24 小时制', '表盘设置'])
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
  assert.match(screenMarkup(d.state),/data-face-thumbnail="stacked"/)
  assert.doesNotMatch(screenMarkup(d.state),/data-face-thumbnail="digital"/)
  const clock = () => screenMarkup({...d.state, stack: []})
  assert.match(clock(),/data-watch-art="stacked"/)
  assert.doesNotMatch(clock(),/data-second-ticks=/)
  for (let i = 0; i < 4; i++) enter(d, 0, 1)
  assert.deepEqual(menu(d.state).rows, ['时间与状态'])
  enter(d, 0)
  assert.equal(shown(d), 'faces')
  assert.equal(d.state.overlay.text, '至少保留一个表盘')
  assert.equal(d.state.faceId, 'status')
  assert.match(clock(),/data-watch-art="status"/)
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
  assert.equal(s.source,'BT')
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
  assert.ok(screenMarkup(s).includes('data-source-item="BT" data-connected="false"'))
  d.dispatch('link', { kind: 'uac', on: true })
  assert.deepEqual([s.source, s.usbReady, s.overlay.text], ['USB', true, 'USB 音频已连接'])
  // A new user's first start goes back to choosing a language.
  d.dispatch('newUser')
  assert.equal(d.state.setupComplete, false)
  assert.equal(menu(d.state).page, 'setupLanguage')
})
