import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DeviceModel, feedbackActive, sheetLightMs, sheetStaggerMs, sheetPulseMs } from '../src/device/model.js'
import { screenMarkup } from '../src/device/screen.js'
import { enamel, shortcutIcons, shortcutRows } from '../src/device/lcd/sheet-art.js'

const spec = JSON.parse(readFileSync(new URL('../public/spec/features.json', import.meta.url), 'utf8'))
function open(module) {
  const d = new DeviceModel(0,spec,{profile:{setupComplete:true,locale:'zh-Hans'}})
  d.dispatch('module',module)
  d.dispatch('gesture','tap')
  return d
}
const lit = svg => Array.from(svg.matchAll(/data-key-light="(\d+)"/g), m => Number(m[1]))
const geometry = svg => svg.match(/<rect [^>]*data-glass-key=/g)
const reduced = d => screenMarkup(d.state,null,{reduceMotion:true})

test('nav.quick · 19 个彩色图标在静止和反馈时都不超出像素网格', () => {
  assert.equal(Object.keys(shortcutIcons).length,19)
  for (const kind of Object.keys(shortcutIcons)) {
    for (let frame=-1;frame<8;frame++) {
      const rows=shortcutRows(kind,frame)
      assert.equal(rows.length,24)
      assert.ok(rows.every(r=>r.length===24),kind)
      const colours=new Set(rows.join('').replaceAll('.',''))
      assert.ok(colours.size>=3,kind)
      for(const colour of colours)assert.ok(enamel[colour],kind+' '+colour)
    }
  }
})

test('nav.quick · 表盘库入口的银白后层露在左上，右下橙色表盘保留时间和分隔线', () => {
  const rows=shortcutIcons.faceList
  // The two 18 × 16 frames are offset by four pixels on both axes.
  const bounds=inks=>{
    const points=[...rows.join('')].flatMap((ink,i)=>inks.includes(ink)?[i]:[])
    const xs=points.map(i=>i%24),ys=points.map(i=>Math.floor(i/24))
    return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]
  }
  assert.deepEqual(bounds('ps'),[1,2,18,17])
  assert.deepEqual(bounds('yao'),[5,6,22,21])
  assert.equal(rows[5].slice(8,18),'..........')
  assert.equal(rows[12].slice(1,7),'ppd.aa')
  assert.deepEqual([rows[13][10],rows[15][10]],['a','a'])
  const d=open('clock')
  d.dispatch('select',0)
  assert.equal(d.state.stack.at(-1).page,'faces')
  d.dispatch('gesture','right')
  assert.equal(d.state.stack.at(-1).page,'clockMenu')
})

test('nav.quick · 工具条依次点亮，轻点立即换值，仅当前键反馈，位置始终固定', () => {
  for(const [module,index,kind] of [['clock',1,'tempF'],['clock',2,'clock12'],['photo',2,'shuffle'],['pixel',0,'musicBars']]){
    const d=open(module)
    const n=module==='pixel'?3:4
    const opening=geometry(screenMarkup(d.state))
    assert.equal(opening.length,n)
    for(let i=0;i<n;i++){
      d.tick(i*sheetStaggerMs+10)
      const svg=screenMarkup(d.state)
      assert.equal(lit(svg).at(-1),i)
      assert.deepEqual(geometry(svg),opening)
      assert.deepEqual(lit(reduced(d)),[])
    }
    const start=(n-1)*sheetStaggerMs+sheetLightMs
    d.tick(start)
    assert.deepEqual(lit(screenMarkup(d.state)),[])
    d.dispatch('select',index)
    const shapes=new Set()
    for(let frame=0;frame<8;frame++){
      d.tick(start+frame*sheetPulseMs/8)
      const svg=screenMarkup(d.state)
      assert.ok(svg.includes('data-sheet-key="'+kind+'"'))
      assert.match(svg,/data-notice-center="76"/)
      assert.deepEqual(lit(svg),[index])
      assert.deepEqual(geometry(svg),opening)
      shapes.add(svg.split('data-sheet-key="'+kind+'"')[1].split('</g>')[0])
    }
    assert.ok(shapes.size>=4,kind)
    assert.deepEqual(lit(reduced(d)),[])
    assert.ok(reduced(d).includes('data-sheet-key="'+kind+'"'))
    d.tick(start+sheetPulseMs)
    assert.deepEqual(lit(screenMarkup(d.state)),[])
    assert.equal(feedbackActive(d.state,start+sheetPulseMs+100),false)
  }
})

test('overlay.feedback · 文字提示单双行视觉居中，静音避让，不重复覆盖空分组', () => {
  const d=open('pixel')
  d.dispatch('select',0)
  d.note('这是需要换行的长提示请检查显示位置','sheet',null,true)
  const svg=screenMarkup(d.state)
  assert.match(svg,/data-notice-center="76"><rect x="6" y="54" width="148" height="44"/)
  d.state.muted=true
  assert.match(screenMarkup(d.state),/data-notice-center="92"><rect x="6" y="70"/)
  d.dispatch('select',0)
  const empty=screenMarkup(d.state)
  assert.match(empty,/data-pixel-empty="2"/)
  assert.doesNotMatch(empty,/data-notice-center/)
})
