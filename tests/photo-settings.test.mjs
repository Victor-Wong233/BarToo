import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DeviceModel, menu } from '../src/device/model.js'
import { screenMarkup } from '../src/device/screen.js'
import { localizeDevice } from '../src/device/device-words.js'
import { textGeometry, textWidth } from '../src/device/lcd-text.js'

const spec = JSON.parse(readFileSync(new URL('../public/spec/features.json',import.meta.url),'utf8'))
function preferences(locale) {
  const d = new DeviceModel(0,spec,{profile:{setupComplete:true,locale}})
  d.dispatch('module','photo')
  d.dispatch('gesture','tap')
  d.dispatch('select',3)
  return d
}

// Check painted glyphs as well as descriptions. A clipped label still keeps
// the full original description even if its final glyph was replaced by "…".
function readText(svg, right) {
  return Array.from(svg.matchAll(/data-lcd-text="([^"]+)"[^>]*transform="translate\((\d+) \d+\) scale\(1\)"><desc>([^<]*)<\/desc>(.*?)<\/g>/g), m => {
    const [, size, x, label, paths] = m
    assert.ok(+x + textWidth(label,size) <= right, label)
    const expected = textGeometry(0,13,label,{size}).glyphs.map(g=>g.d)
    assert.deepEqual(Array.from(paths.matchAll(/ d="([^"]+)"/g), p=>p[1]),expected,label)
    return label
  }).join('')
}
const rows = svg => svg.split('data-sketch-region="header"')[0].split('<g data-action-row="').slice(1)
const compact = label => label.replace(/\s/g,'')

test('module.photos · 五项图标与文字在 19 种语言中均完整，滚动后保留控件', () => {
  assert.equal(spec.behavior.locales.length,19)
  for (const {id} of spec.behavior.locales) {
    const d = preferences(id), badges = new Set()
    for (const offset of [0,128]) {
      d.dispatch('scroll',offset)
      const svg = screenMarkup(d.state), items = rows(svg)
      const header = svg.split('data-sketch-region="header"')[1]
      assert.equal(readText(header,136),localizeDevice('照片设置',id))
      assert.match(header,/data-screen-back="1"/)
      assert.deepEqual(items.map(item=>Number(item[0])),offset?[2,3,4]:[0,1,2])
      for (const [j,item] of items.entries()) {
        const i = Number(item[0]), label = localizeDevice(menu(d.state).rows[i],id)
        const badge = item.match(/data-menu-art="badge" transform="translate\(24 (\d+)\)"[^>]*>(.*?)<\/g>/)
        assert.ok(badge,label)
        const [,y,art] = badge
        badges.add(art)
        const runs = Array.from(art.matchAll(/M(-?\d+) (-?\d+)h(\d+)v1/g))
        const xs = runs.flatMap(m=>[+m[1],+m[1]+Number(m[3])-1])
        const ys = runs.map(m=>+m[2])
        assert.deepEqual([Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)],[-11,11,-11,11])
        assert.ok(item.includes('data-menu-art="arrow" transform="translate(141 '+y+')"') === (i<2))
        assert.ok(item.includes('data-menu-art="switch" transform="translate(131 '+y+')"') === (i>=2))
        const right = i<2?132:111
        let text = readText(item,right)
        // Thai weather uses a second pair of lines after the first dwell.
        if (item.includes('data-label-frames="2"')) {
          d.tick(d.state.now+2400)
          text += readText(rows(screenMarkup(d.state))[j],right)
        }
        assert.equal(compact(text),compact(label),id+' / '+label)
      }
    }
    assert.equal(badges.size,5,id)
    for (const index of [0,1]) {
      d.dispatch('select',index)
      const header = screenMarkup(d.state).split('data-sketch-region="header"')[1]
      assert.equal(readText(header,152),localizeDevice(menu(d.state).title,id))
      d.dispatch('gesture','back')
    }
  }
})

test('module.photos · 速度、主题点选即返回，三个开关各自独立', () => {
  const d = preferences('zh-Hans')
  for (const [i,page,choice] of [[0,'photoSpeed',0],[1,'choice',1]]) {
    d.dispatch('select',i)
    assert.equal(menu(d.state).page,page)
    d.dispatch('select',choice)
    assert.equal(menu(d.state).page,'photoSettings')
  }
  assert.equal(d.state.photoSpeedMs,3000)
  assert.equal(d.state.photoTheme,1)
  d.dispatch('scroll',128)
  const fields = ['photoReverse','photoClock','photoWeather']
  for (const [i,field] of fields.entries()) {
    d.dispatch('select',i+2)
    assert.deepEqual(fields.filter(name=>d.state[name]),[field])
    d.dispatch('select',i+2)
    assert.equal(d.state[field],false)
  }
  d.dispatch('gesture','back')
  assert.equal(menu(d.state).page,'photoMenu')
})
