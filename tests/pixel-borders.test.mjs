import test from 'node:test'
import assert from 'node:assert/strict'
import { DeviceModel, borderNames } from '../src/device/model.js'
import { screenMarkup } from '../src/device/screen.js'
import { PixelBorder } from '../src/device/lcd/pixel-borders.js'
import { toMarkup } from '../src/device/lcd/html.js'

const border = (mode,small,t=0,hue) => toMarkup(PixelBorder({mode,small,t,hue}))
const moving = [3,4,5,7]

test('module.pixel · all eight borders fit the two native side strips without any resampling',()=>{
  assert.deepEqual(borderNames,['无边框','氛围光','像素框','霓虹双线','扫描线','流光渐变','像素砖块','律动光柱'])
  for(const small of [false,true]){
    const width=small?5:16, height=small?40:128
    assert.equal(border(0,small),'')
    assert.equal(new Set(borderNames.map((_,i)=>border(i,small))).size,8)
    for(let i=1;i<8;i++){
      const svg=border(i,small)
      assert.ok(svg.includes('matrix(-1 0 0 1 '+(height+2*width)+' 0)'))
      assert.doesNotMatch(svg,/scale\(|NaN|undefined/)
      const runs=[...svg.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)]
      assert.ok(runs.length>0)
      assert.ok(runs.every(([,x,y,w])=>+x + +w<=width && +y<height),borderNames[i])
    }
  }
})

test('module.pixel · static motifs stay still, ambient light follows the work and the four moving styles loop',()=>{
  for(const small of [false,true]){
    assert.ok(border(1,small,0,'#aa3388')!==border(1,small,0,'#0ceb98'))
    for(let i=0;i<8;i++){
      const frames=[0,500,1750,3200].map(t=>border(i,small,t))
      assert.equal(new Set(frames).size,moving.includes(i)?4:1,borderNames[i])
      assert.ok(frames[1]===border(i,small,4500),borderNames[i])
    }
  }
})

test('module.pixel · the border clock survives artwork changes and respects reduced motion in both views',()=>{
  const d=new DeviceModel(0)
  d.dispatch('module','pixel')
  const s=d.state
  s.pixelBorder=5
  d.tick(900)
  const first=screenMarkup(s)
  assert.ok(first.includes(border(5,false,900)))
  d.dispatch('gesture','up')
  assert.equal(s.pixelAt,900)
  assert.ok(screenMarkup(s).includes(border(5,false,900)))
  assert.ok(screenMarkup(s,null,{reduceMotion:true}).includes(border(5,false,0)))
  d.dispatch('gesture','tap')
  d.dispatch('select',2)
  const grid=screenMarkup(s)
  assert.ok(grid.includes(border(5,true,900)))
  assert.ok(screenMarkup(s,null,{reduceMotion:true}).includes(border(5,true,0)))
  assert.equal((grid.match(/data-border-area="1"/g)||[]).length,4)
  assert.equal((grid.match(/data-border-chosen="1"/g)||[]).length,1)
})
