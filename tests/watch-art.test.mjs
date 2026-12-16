import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DeviceModel, clockText, clockPeriod } from '../src/device/model.js'
import { screenMarkup } from '../src/device/screen.js'

const spec=JSON.parse(readFileSync(new URL('../public/spec/features.json',import.meta.url),'utf8'))

test('module.clock · 表盘按选择的 ID 绘制，跨越正午、午夜和末秒时保留时间与时段',()=>{
  for(const {id:locale} of spec.behavior.locales){
    const d=new DeviceModel(0,spec,{profile:{setupComplete:true,locale}})
    for(const [index,{id}] of spec.behavior.watchfaces.entries()){
      d.setFace(index)
      for(const [hour,minute,second] of [[0,0,0],[12,23,25],[20,48,58],[23,59,59]]){
        Object.assign(d.state,{
          offsetMs:new Date(2026,10,30,hour,minute,second).getTime(),
          use24:hour===20,muted:hour===23
        })
        const svg=screenMarkup(d.state), time=clockText(d.state), period=clockPeriod(d.state)
        const context=locale+' / '+id+' / '+time
        assert.ok(svg.includes('data-watch-art="'+id+'"'),context)
        assert.ok(!/<path d[ >]|NaN|undefined|…/.test(svg),context)
        const parts=id==='stacked'?time.split(':'):[time]
        if(period)parts.push(period)
        for(const part of parts)assert.ok(svg.includes('<desc>'+part+'</desc>'),context+' '+part)
      }
    }
  }
})
