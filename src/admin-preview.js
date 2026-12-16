import { t, adminLocale } from './admin-i18n.js'
import { DeviceModel, deckOf, feedbackActive, available, canControlPlayback, externalPlaybackAction, holdSeconds, moduleKeys, modules, regions, scenarios, sourceName, trackName } from './device/model.js'
import { shellMessages } from './shell-words.js'
import { lcdThemes } from './device/lcd-theme.js'
import { screenMarkup, screenLabel } from './device/screen.js'
import './device/photo-assets.js'
import { createLcdRaster } from './device/lcd-raster.js'
import { el, button, field, link } from './admin-dom.js'
import { localizeDevice } from './device/device-words.js'
import './admin-preview.css'

// Keep the chosen preview through draft updates and navigation in this document.
// A fresh standards tab starts with the device default and never writes to its profile.
let previewTheme

export function lcdPreview(spec, initial = 'clock') {
  const model = new DeviceModel(Date.now(), spec, {profile:{setupComplete:true,locale:adminLocale(),faceId:'digital'}})
  if (previewTheme) model.dispatch('theme', previewTheme)
  const size = model.rules.screen || {width:160, height:128}
  const canvas = el('canvas', {role:'img', 'aria-label':t('BarToo 2× 点阵屏幕')})
  const raster = createLcdRaster(canvas, size)
  const frame = el('div', {class:'adm-lcd-frame'}, canvas)
  const origin = el('div', {class:'adm-lcd-origin'}, frame)
  const surface = el('div', {class:'adm-lcd', tabindex:'0', role:'region', 'aria-label':t('屏幕预览，可横向滚动')}, origin)
  const grid = el('input', {type:'checkbox', 'on:change':e=>frame.classList.toggle('with-grid', e.target.checked)})
  const label = el('output')
  const pagePicker = el('select', {'aria-label':t('预览页面')})
  const words = shellMessages[adminLocale()]
  const themePicker = el('select', {'data-preview-theme':'', 'on:change':event=>{
    previewTheme = event.target.value
    dispatch('theme', previewTheme)
  }}, Object.keys(lcdThemes).map(value=>{
    const name = words['theme-' + value]
    return el('option', {value}, value === 'lime' ? name + ' · ' + t('当前候选') : name)
  }))
  const choices = labels=>Object.entries(labels).map(([value, name])=>el('option', {value}, t(name)))
  const regionPicker = el('select', {'on:change':e=>dispatch('region', e.target.value)}, choices(regions))
  const scenePicker = el('select', {'on:change':e=>dispatch('scenario', e.target.value)}, choices(scenarios))
  const transport = el('button', {type:'button', 'data-external-playback':'', 'on:click':()=>dispatch('externalPlayback', !model.state.playing)})
  const external = el('div', {class:'adm-field',role:'group','aria-label':t('模拟手机／电脑')}, el('span',{},t('模拟手机／电脑')), transport)
  const media = el('p', {class:'adm-muted', 'data-preview-media':''})
  const actions = el('div', {class:'adm-tools'})
  const volumeStep = model.rules.model?.volumeStep ?? 1
  const lightStep = model.rules.model?.lightStep ?? 10
  const inputs = [
    [t('上滑'), 'gesture', 'up'], [t('下滑'), 'gesture', 'down'], [t('左滑'), 'gesture', 'left'], [t('右滑'), 'gesture', 'right'],
    [t('长按'), 'gesture', 'hold'], [t('轻点'), 'gesture', 'tap'], [t('返回'), 'gesture', 'back'],
    ['VOL −', 'volume', -volumeStep], ['VOL ＋', 'volume', volumeStep], [t('VOL 短按'), 'volumePress'],
    ['LIGHT −', 'light', -lightStep], ['LIGHT ＋', 'light', lightStep], [t('LIGHT 短按'), 'lightPress'],
  ]
  for (const [name, type, value] of inputs) actions.append(button(name, ()=>dispatch(type, value)))
  const hardware = el('div', {class:'adm-tools'})
  for (const [name, action] of [[t('上一首'),'previous'], [t('下一首'),'next'], ['EQ','eq'], [words.sourceToggle,'source'], [t('音源长按'),'sourceHold']]) {
    hardware.append(button(name, ()=>dispatch(action)))
  }
  const powerHold = button(t('VOL 长按（') + holdSeconds(model.rules) + t(' 秒）'), startPowerHold)
  hardware.append(powerHold)
  const sceneControls = el('details', {class:'adm-scene-controls'}, el('summary', {}, t('场景与实体键')),
    el('div', {class:'adm-row'}, field(t('模块配置'), regionPicker), field(t('场景'), scenePicker), external), hardware, media)
  const download = button(t('导出 2× PNG'), ()=>{
    const a = link('', canvas.toDataURL('image/png'))
    a.download = 'BarToo-' + model.state.module + '-2x.png'
    a.click()
  })
  // The LCD and the standards preview use the same row and card geometry.
  const svgHost = el('div', {class:'adm-lcd-hit','aria-hidden':'true'})
  frame.append(svgHost)
  svgHost.addEventListener('click',event=>{
    const hit=event.target.closest('[data-action-row],[data-screen-command],[data-screen-back]')
    if(model.state.screenOff)return dispatch('gesture','tap')
    if(!hit)return
    if(hit.hasAttribute('data-screen-back'))return dispatch('gesture','back')
    if(hit.hasAttribute('data-action-row'))return dispatch('select',Number(hit.dataset.actionRow))
    if(hit.hasAttribute('data-slider-track')){
      const [start,length]=hit.dataset.sliderTrack.split(' ').map(Number)
      const local=new DOMPoint(event.clientX,event.clientY).matrixTransform(hit.getScreenCTM().inverse())
      return dispatch('slider',{ratio:(local.x-start)/(length-1)})
    }
    dispatch('command',hit.dataset.screenCommand)
  })
  let motionFrame, lastMotion=0
  function animateDeck(){
    motionFrame=null
    const now=Date.now()
    if(!deckOf(model.state)&&!feedbackActive(model.state,now))return
    if(now-lastMotion >= (!deckOf(model.state)||now-model.state.overlay.at<270?15:42)){
      lastMotion=now
      model.tick(now)
      draw()
    }else motionFrame=requestAnimationFrame(animateDeck)
  }
  let previousMarkup, lastRegion, powerProgress = null, powerFrame
  function draw() {
    const state = model.state
    if((deckOf(state)||feedbackActive(state,state.now))&&!motionFrame)motionFrame=requestAnimationFrame(animateDeck)
    const markup = screenMarkup(state, powerProgress)
    // HTML fragment parsing creates SVG elements in the SVG namespace, just
    // like the device's hit layer. The same SVG node can be reused on a tick.
    if (previousMarkup !== markup) {
      svgHost.innerHTML = markup
      previousMarkup = markup
    }
    raster.update(svgHost.firstElementChild, {feedbackUntil:state.overlay?.until, feedbackMs:model.rules.overlayMs ?? 1000})
    if (lastRegion !== state.region) {
      pagePicker.replaceChildren(...moduleKeys(state).map(value=>el('option', {value}, t(modules[value]))))
      lastRegion = state.region
    }
    themePicker.value = state.lcdTheme
    pagePicker.value = state.module
    pagePicker.disabled = !state.setupComplete || state.standby || state.screenOff
    regionPicker.value = state.region
    scenePicker.value = state.scenario
    transport.disabled = !canControlPlayback(state)
    const action = localizeDevice(externalPlaybackAction(state),adminLocale())
    if (transport.textContent !== action) transport.textContent = action
    powerHold.disabled = powerProgress !== null
    const playback = state.standby ? t('音频关闭') : state.muted ? t('已静音') : state.playing ? t('播放中') : t('已暂停')
    const song = !state.standby && available(state) && state.metadataAvailable ? ' · ' + trackName(state) : ''
    const mediaStatus = localizeDevice(sourceName(state),adminLocale()) + ' · ' + playback + song
    if (media.textContent !== mediaStatus) media.textContent = mediaStatus
    const caption = localizeDevice(screenLabel(state),adminLocale()) + (state.overlay ? ' · ' + localizeDevice(state.overlay.text,adminLocale()) : '')
    if (label.textContent !== caption) label.textContent = caption
  }
  function dispatch(type, value) {
    cancelAnimationFrame(powerFrame)
    powerProgress = null
    model.tick(Date.now())
    model.dispatch(type, value)
    draw()
  }
  function startPowerHold() {
    const start = performance.now()
    const duration = model.rules.powerHoldMs ?? 1000
    function step() {
      powerProgress = (performance.now() - start) / duration
      if (powerProgress >= 1) return dispatch('powerHold')
      model.tick(Date.now())
      draw()
      powerFrame = requestAnimationFrame(step)
    }
    step()
  }
  pagePicker.addEventListener('change', ()=>dispatch('module', pagePicker.value))
  if (initial === 'mute') dispatch('mute')
  else if (initial === 'volume' || initial === 'light') dispatch(initial, initial === 'volume' ? volumeStep : lightStep)
  else dispatch('module', initial === 'photos' ? 'photo' : initial)
  const interval = setInterval(()=>{
    if(!deckOf(model.state)){model.tick(Date.now());draw()}
  }, 220)

  // Backing pixels and the 8-point grid use monitor pixels. Snap the origin
  // after layout so a 2× pixel remains a solid 2×2 tile at fractional DPR.
  const controller = new AbortController()
  const {signal} = controller
  let alignment = 0
  function align() {
    alignment = 0
    const dpr = window.devicePixelRatio || 1
    const {left, top} = origin.getBoundingClientRect()
    const offset = value=>(Math.round(value * dpr) / dpr - value) + 'px'
    frame.style.left = offset(left)
    frame.style.top = offset(top)
  }
  function queueAlign() {
    if (!alignment) alignment = requestAnimationFrame(align)
  }
  function resize() {
    const dpr = window.devicePixelRatio || 1
    frame.style.width = 2 * size.width / dpr + 'px'
    frame.style.height = 2 * size.height / dpr + 'px'
    frame.style.setProperty('--adm-grid-step', 16 / dpr + 'px')
    frame.style.setProperty('--adm-grid-line', 1 / dpr + 'px')
    matchMedia('(resolution: ' + dpr + 'dppx)').addEventListener('change', resize, {once:true, signal})
    queueAlign()
  }
  raster.setOutputSize(2 * size.width, 2 * size.height)
  resize()
  const observer = new ResizeObserver(queueAlign)
  observer.observe(surface)
  window.addEventListener('scroll', queueAlign, {capture:true, passive:true, signal})
  window.addEventListener('resize', queueAlign, {signal})
  return {
    node: el('section', {class:'adm-preview'},
      el('div', {class:'adm-row'}, pagePicker, field(words.lcdTheme, themePicker), el('span', {class:'adm-mono'}, size.width + ' × ' + size.height + ' · 2×')),
      surface, el('div', {class:'adm-row'}, label, field(t('8 px 网格'), grid)), actions, sceneControls, download),
    dispose() {
      clearInterval(interval)
      observer.disconnect()
      controller.abort()
      cancelAnimationFrame(alignment)
      cancelAnimationFrame(motionFrame)
      cancelAnimationFrame(powerFrame)
      raster.destroy()
    }
  }
}
