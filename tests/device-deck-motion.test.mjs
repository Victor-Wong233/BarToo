import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DeviceModel, deckSlideMs, knobTargets, menu } from '../src/device/model.js'
import { screenMarkup } from '../src/device/screen.js'

const spec=JSON.parse(readFileSync(new URL('../public/spec/features.json',import.meta.url),'utf8'))

function pages(d,reduceMotion=false){
  const svg=screenMarkup(d.state,null,{reduceMotion})
  assert.doesNotMatch(svg,/data-deck-card|data-card-rim|data-card-fill|data-type-position|data-screen-back|data-sketch-region="header"/)
  assert.equal(svg.split('data-deck-position=').length-1,1)
  return [...svg.matchAll(/<g data-deck-page="([^"]+)" data-page-x="(-?\d+)" transform="translate\((-?\d+) 0\)">/g)].map(([,name,x,dx])=>{
    assert.equal(+x,80+Number(dx))
    return {name,x:+x}
  })
}

test('control.light · 功能与底部标题整页平移，停稳后只有一页，跨末尾循环连续',()=>{
  const d=new DeviceModel(0,spec)
  d.dispatch('lightPress')
  for(const [i,from] of knobTargets.entries()){
    const to=knobTargets[(i+1)%knobTargets.length]
    const t=d.state.now
    d.dispatch('lightPress')
    assert.deepEqual(pages(d),[{name:from,x:80}])
    let previous=80
    for(let frame=1;frame<10;frame++){
      d.tick(t+Math.round(frame*deckSlideMs/10))
      const [a,b]=pages(d)
      assert.deepEqual([a.name,b.name],[from,to])
      assert.equal(b.x-a.x,160)
      assert.ok(a.x<previous)
      previous=a.x
      if(frame===5)assert.deepEqual([a.x,b.x],[0,160])
    }
    d.tick(t+deckSlideMs)
    assert.deepEqual(pages(d),[{name:to,x:80}])
  }
})

test('control.light · 旋转不重启动画，连续按压与中途反向保持当前帧，减弱动态直接显示目标页',()=>{
  const d=new DeviceModel(0,spec)
  d.dispatch('lightPress')
  d.dispatch('lightPress')
  d.tick(86)
  const mid=pages(d)
  d.dispatch('light',-10)
  assert.deepEqual(pages(d),mid)
  assert.equal(d.state.displayBrightness,90)
  assert.deepEqual(pages(d,true),[{name:'screen',x:80}])
  d.dispatch('lightPress')
  assert.deepEqual(pages(d),mid)
  d.tick(86+deckSlideMs)
  assert.deepEqual(pages(d),[{name:'static',x:80}])
  d.dispatch('lightPress')
  d.tick(d.state.now+105)
  const reversal=pages(d)
  d.dispatch('command','page:2')
  assert.deepEqual(pages(d),reversal)
  d.tick(d.state.now+deckSlideMs)
  assert.deepEqual(pages(d),[{name:'static',x:80}])
})

test('control.light · 点位置直接跳页，选择功能不会套用灯效，滑动和箭头只改当前功能',()=>{
  const d=new DeviceModel(0,spec),s=d.state
  d.dispatch('lightPress')
  d.dispatch('command','page:3')
  d.tick(deckSlideMs/2)
  assert.deepEqual(pages(d),[{name:'strip',x:0},{name:'dynamic',x:160}])
  assert.equal(s.lightMode,0)
  d.tick(deckSlideMs)
  for(const [i,field,prevOne,prevTwo] of [[3,'lightEffect',8,7],[2,'lightColor',0,9]]){
    d.dispatch('command','page:'+i)
    d.tick(s.now+deckSlideMs)
    assert.equal(s[field],1)
    for(const [type,key,value] of [['gesture','left',2],['command','next',3],['gesture','right',2],['command','prev',1],['light',-10,prevOne],['light',-10,prevTwo]]){
      d.dispatch(type,key)
      assert.equal(s.knobTarget,knobTargets[i])
      assert.equal(s[field],value)
      assert.equal(s.lightMode,i===3?value:0)
      assert.deepEqual(pages(d),[{name:knobTargets[i],x:80}])
      assert.ok(screenMarkup(s).includes('data-deck-position="'+(i+1)+'/4"'))
    }
  }
  d.dispatch('command','page:4')
  assert.equal(s.knobTarget,'static')
  d.dispatch('command','page:1')
  d.dispatch('gesture','left')
  assert.equal(s.displayBrightness,90)
  d.dispatch('gesture','right')
  assert.equal(s.displayBrightness,100)
  assert.equal(s.knobTarget,'screen')
  d.tick(s.now+2900)
  d.dispatch('command','page:1')
  d.tick(s.now+2999)
  assert.equal(s.knobTarget,'screen')
  d.tick(s.now+1)
  assert.equal(s.knobTarget,'strip')
  assert.equal(s.overlay,null)
})

test('control.eq · 五个位置可直达，旋钮、箭头、滑动与再次按下循环预设',()=>{
  const d=new DeviceModel(0,spec)
  d.dispatch('eq')
  assert.equal(d.state.preset,0)
  d.dispatch('command','page:4')
  d.tick(deckSlideMs/2)
  assert.deepEqual(pages(d),[{name:'eq-0',x:0},{name:'eq-4',x:160}])
  assert.ok(screenMarkup(d.state).includes('data-deck-position="5/5"'))
  for(const [type,key,n] of [['eq',null,0],['light',10,1],['command','next',2],['gesture','left',3],['gesture','right',2],['command','prev',1],['command','middle',2]]){
    d.dispatch(type,key)
    d.tick(d.state.now+deckSlideMs)
    assert.equal(d.state.preset,n)
    assert.deepEqual(pages(d),[{name:'eq-'+n,x:80}])
    assert.ok(screenMarkup(d.state).includes('data-deck-position="'+(n+1)+'/5"'))
  }
})

test('overlay.feedback · 左右键对齐，按下只提亮单侧，按键操作与滑动的反馈分开',()=>{
  const d=new DeviceModel(0,spec)
  function keys(down,reduceMotion=false){
    const svg=screenMarkup({...d.state,deckKeyDown:down},null,{reduceMotion})
    return [...svg.matchAll(/data-deck-key="(\w+)"( data-key-pressed="1")? transform="translate\((\d+) (\d+)\)"><path fill="(#[a-f0-9]+)"/g)]
      .map(([,name,held,x,y,fill])=>({name,held:!!held,x:+x,y:+y,fill}))
  }
  for(const input of ['lightPress','lightPress','lightPress','lightPress','eq']){
    d.dispatch(input)
    d.tick(d.state.now+600)
    const idle=keys()
    assert.deepEqual(idle.map(({x,y})=>[x,y]),[[15,64],[145,64]])
    for(const [i,{name}] of idle.entries()){
      for(const reduced of [false,true]){
        const down=keys(name,reduced)
        assert.deepEqual(down[1-i],idle[1-i])
        assert.deepEqual(down[i],{...idle[i],held:true,y:reduced?64:65,fill:'#fffaf3'})
      }
    }
    d.dispatch('command',idle[1].name)
    assert.equal(keys()[1].fill,'#fffaf3')
    assert.equal(keys()[1].y,65)
    d.tick(d.state.now+80)
    assert.equal(keys()[1].y,64)
    d.tick(d.state.now+100)
    assert.ok(keys().every(k=>!k.held&&k.y===64&&k.fill!=='#fffaf3'))
    d.dispatch('gesture','right')
    assert.ok(keys().every(k=>k.y===64&&k.fill!=='#fffaf3'))
  }
})

test('control.light / control.eq · 五页主区域及侧键延伸触区逐像素检查，滑条与轮播点不重叠',()=>{
  const d=new DeviceModel(0,spec)
  for(const index of [0,1,2,3,4]){
    d.dispatch(index===4?'eq':'lightPress')
    d.tick(d.state.now+deckSlideMs)
    const svg=screenMarkup(d.state)
    const hits=Array(160*86)
    for(const [,key,rects] of svg.matchAll(/<g data-screen-command="(less|more|slider:\d|prev|middle|next)"[^>]*>(.*?)<\/g>/g)){
      for(const [,x,y,w,h] of rects.matchAll(/<rect x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)"/g)){
        for(let r=+y;r<+y+Number(h);r++)for(let c=+x;c<+x+Number(w);c++){
          assert.ok(r<86&&c<160)
          assert.equal(hits[r*160+c],undefined)
          hits[r*160+c]=key
        }
      }
    }
    for(let y=0;y<86;y++)for(let x=0;x<160;x++){
      const center=x>=32&&x<128
      let expected
      if(y>=74&&center) expected=undefined // Reserved for the position selector.
      else if(index<2) expected=y>=42&&center?'slider:'+index:x<80?'less':'more'
      else expected=x<36?'prev':x<124?'middle':'next'
      assert.equal(hits[y*160+x],expected,'page '+index+' at '+x+','+y)
    }
  }
})

test('control.source · 两项同屏，点已选音源保持播放，最后输入后三秒恢复原二级页',()=>{
  const d=new DeviceModel(0,spec)
  d.dispatch('module','settings')
  d.dispatch('select',2)
  d.dispatch('externalPlayback',true)
  d.dispatch('source')
  const svg=screenMarkup(d.state)
  assert.equal(svg.split('data-source-item=').length-1,2)
  assert.doesNotMatch(svg,/data-type-position|data-deck-position|data-deck-card|data-screen-back|data-sketch-region="header"/)
  for(const [x,key] of [[0,'USB'],[80,'BT']])assert.ok(svg.includes('data-screen-command="'+key+'"><rect x="'+x+'" y="0" width="80" height="128"'))
  d.tick(2700)
  d.dispatch('command','USB')
  assert.equal(d.state.playing,true)
  d.tick(5699)
  assert.equal(menu(d.state).page,'sourceMenu')
  d.tick(5700)
  assert.equal(menu(d.state).page,'about')
  assert.equal(d.state.progress,5)
})
