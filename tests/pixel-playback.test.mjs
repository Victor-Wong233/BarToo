import test from 'node:test'
import assert from 'node:assert/strict'
import {DeviceModel,workFrame,workCount} from '../src/device/model.js'
import {currentPixel,defaultLists} from '../src/device/pixel-library.js'
import {screenMarkup} from '../src/device/screen.js'
import {languageColumns} from '../src/device/device-labels.js'
import {localizeDevice} from '../src/device/device-words.js'

const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAJUlEQVR4AeyTsQ0AAAyCSP8/uvEGN4MHOBA4ynkAMpBBMhrw4AEAAP//uBwiawAAAAZJREFUAwBJIAAhJFoqZwAAAABJRU5ErkJggg=='
const still={size:16,name:'One',frames:[png]}
const motion={size:16,name:'Two',frames:[png,png],delays:[125,175]}
const pixel=()=>{
  const d=new DeviceModel(0)
  d.dispatch('module','pixel')
  return d
}
function switchGroup(d,times=1){
  d.dispatch('gesture','tap')
  for(let i=0;i<times;i++)d.dispatch('select',0)
  d.dispatch('gesture','back')
}

test('module.pixel · a pushed loop keeps its frame timing and empty feeds are safe',()=>{
  const d=pixel(), s=d.state
  assert.equal(s.pixelLists,defaultLists)
  d.dispatch('app',{pixelRecommendations:[motion,still]})
  assert.equal(workCount(s),2)
  d.tick(124);assert.equal(workFrame(s),0)
  d.tick(125);assert.equal(workFrame(s),1)
  d.tick(300);assert.equal(currentPixel(s).name,'One')
  d.tick(5299);assert.equal(currentPixel(s).name,'One')
  d.tick(5300);assert.equal(currentPixel(s).name,'Two')
  for(const bad of [{size:32},{size:8},{frames:[]},{delays:[-1,0]},{frames:['https://example.com']}]) {
    d.dispatch('app',{pixelRecommendations:[{...motion,...bad}]})
    assert.equal(workCount(s),2)
  }
  d.dispatch('app',{pixelRecommendations:[]})
  d.dispatch('gesture','up');d.tick(100000)
  assert.equal(workCount(s),0)
  assert.match(screenMarkup(s),/data-pixel-empty="0"/)
})

test('module.pixel · each custom list has 12 slots, an independent cursor and a shared border and duration',()=>{
  const d=pixel(), s=d.state
  const send=(group,items)=>d.dispatch('app',{pixelCustom:{group,items}})
  for(const [group,n] of [[1,12],[2,2],[3,0]])send(group,Array(n).fill(still))
  send(1,Array(13).fill(motion))
  send(4,[motion])
  switchGroup(d,2)
  assert.equal(workCount(s),12)
  assert.equal(currentPixel(s).name,'One')
  d.dispatch('gesture','down')
  assert.equal(s.work[2],11)
  s.pixelBorder=3;s.pixelDuration=2
  switchGroup(d)
  assert.equal(workCount(s),2)
  d.tick(5000)
  assert.equal(s.work[3],1)
  switchGroup(d)
  assert.equal(workCount(s),0)
  d.dispatch('gesture','down')
  assert.equal(s.work[4],0)
  assert.match(screenMarkup(s),/data-pixel-border="3"/)
  switchGroup(d,3)
  assert.deepEqual(s.work,[0,0,11,1,0])
  assert.equal(s.pixelDuration,2)
  assert.ok(Object.isFrozen(d.getState().pixelLists[2][0].frames))
  d.dispatch('scenario','desk')
  assert.equal(d.state.pixelLists[2].length,12)
})

test('module.pixel · the empty state keeps the complete App hint in every locale',()=>{
  const d=pixel()
  switchGroup(d,2)
  d.dispatch('gesture','tap')
  for(const locale of languageColumns){
    const svg=screenMarkup({...d.state,locale})
    const copy=[...svg.matchAll(/<desc>(.*?)<\/desc>/g)].map(m=>m[1]).join('').replaceAll(' ','')
    assert.ok(copy.includes(localizeDevice('在 App 添加作品',locale).replaceAll(' ','')),locale)
    assert.doesNotMatch(svg,/<desc>(true|false)<\/desc>/)
  }
})

test('module.pixel · EQ reads low-to-high bands, idles on mute or pause and leaves audio presets alone',()=>{
  const d=pixel(),s=d.state
  switchGroup(d)
  const art=()=>screenMarkup(s).split('data-pixel-source="eq">')[1].split('</g>')[0]
  d.dispatch('app',{pixelSpectrum:Array(16).fill(0)})
  const quiet=art()
  d.dispatch('app',{pixelSpectrum:[1,...Array(15).fill(0)]})
  const bass=art()
  assert.notEqual(bass,quiet)
  d.dispatch('app',{pixelSpectrum:[...Array(15).fill(0),1]})
  assert.notEqual(art(),bass)
  d.dispatch('mute');assert.equal(art(),quiet)
  d.dispatch('mute');d.dispatch('externalPlayback',false)
  assert.equal(art(),quiet)
  d.dispatch('externalPlayback',true);assert.notEqual(art(),quiet)
  d.dispatch('gesture','up');assert.equal(s.work[1],1)
  assert.equal(s.preset,0)
  d.dispatch('eq');assert.equal(s.category,1)
  assert.equal(s.work[1],1)
})
