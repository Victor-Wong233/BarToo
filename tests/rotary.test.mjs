import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DeviceModel, volumeRatio } from '../src/device/model.js'
import { beginTurn, moveTurn } from '../src/device/rotary.js'
import { lampFrame, lightRing } from '../src/device/lamp.js'
import { MenuArt } from '../src/device/lcd/menu-art.js'
import { toMarkup } from '../src/device/lcd/html.js'

const spec=JSON.parse(readFileSync(new URL('../public/spec/features.json',import.meta.url)))
const {detentsPerTurn}=spec.behavior.model

test('control.volume / control.light · two continuous turns in either direction, immediate reversal and straight dragging',()=>{
  const rect={left:0,top:0,width:120,height:120}
  const rim=beginTurn(60,10,rect,detentsPerTurn)
  let pos=0
  for(const direction of [1,-1]){
    for(let i=0;i<40;i++){
      const a=(pos+=direction)*Math.PI/10
      assert.equal(moveTurn(rim,50*Math.sin(a),50-50*Math.cos(a)),direction)
    }
  }
  const center=beginTurn(60,60,rect,detentsPerTurn)
  assert.equal(moveTurn(center,0,-36),4)
  assert.equal(moveTurn(center,-40,-27),-1)
})

test('control.volume · 16 audible levels, independent mute and no stored overrun',()=>{
  const d=new DeviceModel(0,spec)
  assert.equal(d.dispatch('volume',20).volume,16)
  for(let i=15;i>=0;i--){
    assert.equal(d.dispatch('volume',-1).volume,i)
    assert.equal(volumeRatio(d.state),i/16)
  }
  assert.equal(d.dispatch('volume',-20).volume,0)
  assert.equal(d.dispatch('volume',1).volume,1)
  d.dispatch('volume',11)
  assert.equal(d.dispatch('volumePress').muted,true)
  assert.equal(d.state.volume,12)
  assert.equal(d.dispatch('volumePress').muted,false)
  assert.equal(d.dispatch('volume',-1).volume,11)
})

test('control.light · keep the last app value, clamp at each limit and reset the target after idle',()=>{
  const d=new DeviceModel(0,spec)
  d.dispatch('light',-300)
  assert.equal(d.state.lightOn,false)
  assert.equal(d.dispatch('light',10).light,10)
  d.dispatch('app',{displayBrightness:65})
  d.dispatch('lightPress')
  assert.equal(d.dispatch('light',-10).displayBrightness,55)
  assert.equal(d.dispatch('light',300).displayBrightness,100)
  assert.equal(d.dispatch('light',-10).displayBrightness,90)
  assert.equal(d.dispatch('light',-300).displayBrightness,10)
  assert.equal(d.dispatch('light',10).displayBrightness,20)
  d.tick(3000)
  assert.equal(d.dispatch('light',10).light,20)
  assert.equal(d.state.displayBrightness,20)
  d.dispatch('lightPress')
  assert.equal(d.dispatch('light',10).displayBrightness,30)
})

test('settings.rgb · eight light fields share the enclosure and ring, with beat following the existing spectrum',()=>{
  const d=new DeviceModel(0,spec)
  const s=d.state
  assert.equal(lightRing(s,'strip',lampFrame(s,0)).length,10)
  assert.equal(lightRing(s,'screen',lampFrame(s,0)).length,10)
  const fields=new Set()
  for(let i=1;i<=8;i++){
    s.lightMode=i
    const before=lampFrame(s,0)
    d.tick(s.now+673)
    const after=lampFrame(s,673)
    assert.notDeepEqual(before,after)
    assert.notDeepEqual(lightRing(s,'dynamic',before),lightRing(s,'dynamic',after))
    assert.ok(!after.join('').match(/NaN|undefined/))
    fields.add(after.join())
  }
  assert.equal(fields.size,8)
  d.dispatch('app',{pixelSpectrum:Array(16).fill(0)})
  const silent=lampFrame(s,0)
  d.dispatch('app',{pixelSpectrum:Array(16).fill(1)})
  assert.notDeepEqual(silent,lampFrame(s,0))
  d.dispatch('mute')
  assert.deepEqual(silent,lampFrame(s,0))
})

test('control.light · the percentage stays centred as the upper icon lights up, including non-round app values',()=>{
  for(const index of [0,1])for(let level=index?10:0;level<=100;level++){
    const readouts=[]
    for(const pulse of [0,.5]){
      const art=toMarkup(MenuArt({kind:'brightness',index,level,pulse}))
      const runs=[...art.matchAll(/M(\d+) (\d+)h(\d+)v1/g)]
        .map(([,x,y,w])=>[28+Number(x),Number(y),Number(w)])
      const icon=runs.filter(([,y])=>y<29)
      const value=runs.filter(([,y])=>y>=29)
      const bounds=parts=>[Math.min(...parts.map(([x])=>x)),Math.max(...parts.map(([x,,w])=>x+w-1))]
      for(const parts of [icon,value]){
        const [left,right]=bounds(parts)
        assert.equal((left+right)/2,80)
      }
      assert.deepEqual(bounds(icon),index?[71,89]:[70,90])
      assert.equal(Math.min(...icon.map(([,y])=>y)),index?7:8)
      const iconBottom=Math.max(...icon.map(([,y])=>y))
      assert.equal(iconBottom,index?21:20)
      assert.equal(Math.min(...value.map(([,y])=>y)),29)
      assert.equal(Math.max(...value.map(([,y])=>y)),50)
      readouts.push(value)
    }
    assert.deepEqual(...readouts)
  }
})
