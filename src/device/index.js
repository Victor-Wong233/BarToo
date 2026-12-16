import frontPanelSvg from './front-panel.svg?raw'
import { ui, word, getUiLocale, translateShell } from '../shell-i18n.js';
import { animate } from 'motion';
import { mountPixelStudio } from './pixel-studio.js';
import { playBootSound } from './boot-sound.js';
import { beginTurn, moveTurn, createEncoder } from './rotary.js';
import { isClockWheel, wheelPitch, wheelSteps, bandRadius, wheelY } from './clock-wheel.js';
import { lampFrame, lightRing } from './lamp.js';
// The boot sound as a file (rendered from boot-sound.js by scripts/render-boot-sound.mjs).
const bootSoundUrl=new URL('./audio/boot-sound.wav', import.meta.url).href;
import { DeviceModel, canControlPlayback, volumePressControlsSound, lampColor, dialRatio, volumeRatio, externalPlaybackAction, listGeometry, menu, moduleKeys, popupPages, sheetPages, fixedPages, pagedGrids, modules, regions, scenarios, settingsFeature, sourceName, booting, photoMoving, lightLooks, lightColorNames, deckOf, knobTargetMs, eqOptions, feedbackActive } from './model.js';
import './gestures.css';
import { screenLabel, screenMarkup } from './screen.js';
import { touchInk, shortcutInk } from './lcd-theme.js';
import './photo-assets.js';
import { lcdToolsMarkup, lcdViewportMarkup, mountLcdPreview } from './lcd-preview.js';

const icons={
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6.5V12l4 2"/>',
  photo:'<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8" cy="9" r="1.5"/><path d="m4 18 4-4 3 2 5-6 5 5"/>',
  pixel:'<path fill="currentColor" stroke="none" d="M4 3h3v3H4zm13 0h3v3h-3zM7 6h10v3h3v3h2v7h-3v-4H5v4H2v-7h2V9h3zm0 4v2h3v-2zm7 0v2h3v-2zM6 18h4v3H6zm8 0h4v3h-4z" fill-rule="evenodd"/>',
  lyrics:'<path d="M9 17V6l11-2v11M9 10l11-2"/><ellipse cx="6" cy="17" rx="3" ry="2.5"/><ellipse cx="17" cy="15" rx="3" ry="2.5"/>',
  settings:'<path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>',
  rotate:'<path d="M19 11a7 7 0 0 0-12-4L4 10m0-5v5h5m-4 3a7 7 0 0 0 12 4l3-3m0 5v-5h-5"/>',
  minus:'<path d="M5 12h14"/>',
  plus:'<path d="M5 12h14M12 5v14"/>',
  previous:'<path d="M4 5v14m14-14L7 12l11 7z"/>',
  next:'<path d="M20 5v14M6 5l11 7-11 7z"/>',
  power:'<path d="M12 2v10m-5-7a8 8 0 1 0 10 0"/>',
  mute:'<path d="M3 9h4l5-4v14l-5-4H3zm13 0q3 3 0 6m3-9q6 6 0 12"/>',
  silence:'<path d="M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5"/>',
  play:'<path d="M6 4v16l13-8z" fill="currentColor"/>',
  pause:'<path d="M8 5v14M16 5v14" stroke-width="4"/>',
  lamp:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2m0-14-2 2M7 17l-2 2"/>',
  // The round vermilion key: a pixel capital M, for Mode (Victor, 2026-12-14).
  source:'<path fill="currentColor" stroke="none" d="M4.5 4.5h3v3h-3zM16.5 4.5h3v3h-3zM4.5 7.5h6v3h-6zM13.5 7.5h6v3h-6zM4.5 10.5h3v3h-3zM10.5 10.5h3v3h-3zM16.5 10.5h3v3h-3zM4.5 13.5h3v3h-3zM16.5 13.5h3v3h-3zM4.5 16.5h3v3h-3zM16.5 16.5h3v3h-3z"/>',
  eq:'<path d="M6 4v16M12 4v16M18 4v16"/><path d="M4 9h4m2 6h4m2-8h4"/>',
  volumePress:'<path d="M5 5v14l8-7zM15 5v14m4-14v14"/>',
  screenLight:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',
  staticLight:'<circle cx="12" cy="10" r="8"/><path d="M8 10a4 4 0 0 1 4-4M6 21h12M8 18v3m8-3v3"/>',
  lightEffect:'<path d="M3 12h2l3-7 4 14 4-12 3 5h2"/>',
  lightPress:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  horizontal:'<path d="M7 7l-5 5 5 5m10-10 5 5-5 5M3 12h18"/>',
  vertical:'<path d="M7 7l5-5 5 5M7 17l5 5 5-5M12 3v18"/>',
  back:'<path d="M16 6l6 6-6 6M3 12h18"/>',
  tap:'<circle cx="12" cy="12" r="3" fill="currentColor"/><circle cx="12" cy="12" r="9"/>',
  hold:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>'
};
export const hardwareIcon=id=>'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[id]+'</svg>';
const icon=hardwareIcon;
const hwTitles={previous:'@上一首',next:'@下一首',source:'sourceToggle',eq:'eqKey',volumePress:'muteToggle',lightPress:'lampToggle'};
const lightTargets={
  strip:{name:'灯带亮度',icon:'lightPress',value:s=>s.light},
  screen:{name:'屏幕亮度',icon:'screenLight',value:s=>s.displayBrightness},
  static:{name:'静态灯光',icon:'staticLight',value:s=>word(lightColorNames[s.lightColor]+'色')},
  dynamic:{name:'动态灯效',icon:'lightEffect',value:s=>word(lightLooks[s.lightEffect])},
  eq:{name:'均衡器',icon:'eq',value:s=>word(eqOptions(s)[s.preset])}
};
const dialTarget=s=>deckOf(s)==='eq'?'eq':s.knobTarget;
// 1.5 controls: the VOL knob plays / pauses on a press and powers on or to
// standby on a hold; the LIGHT knob's press picks what it sets; the four keys
// are previous, next, EQ and source (hold: drop Bluetooth). No power key.
const holds={volumePress:'powerHold',source:'sourceHold'};
const touchHoldMs=620;
const idForModule=k=>'module.'+(k==='photo'?'photos':k);
const hwId={previous:'previous',next:'next',source:'source',sourceHold:'source',eq:'eq',powerHold:'power',volume:'volume',volumePress:'volume',mute:'volume',light:'light',lightPress:'light',lamp:'light'};
const moduleActions={
  clock:['快捷操作'], photo:['快捷操作','切换相簿'], pixel:['快捷操作'],
  lyrics:['歌词效果'], settings:[]
};
// nav.touch. Only advertise gestures supported on the current page.
function touchHints(s,m) {
  if(s.standby || s.screenOff || booting(s) || m?.page==='appPrompt')return [];
  const browse=['vertical',ui('swipeHint')], back=['back',ui('right')+' · '+ui('back')];
  if(deckOf(s)){
    if(deckOf(s)==='light')return [
      ['horizontal',s.overlay.index<2?word('滑动或旋转调节'):ui('lightOptionHint')],
      ['tap',ui('lightPageHint')]
    ];
    return [['horizontal',word(s.overlay.title)],['tap',deckOf(s)==='eq'?ui('eqPresetHint'):word('切换')]];
  }
  if(m?.page==='setupLanguage')return [browse,['tap',ui('tap')+' · '+word('选择语言')]];
  if(isClockWheel(m?.page))return [browse,['tap',ui('tap')+' · '+word(m.title)],back];
  if(popupPages.has(m?.page))return [['tap',ui('outsideHint')],back];
  if(m && m.page!=='settings'){
    const scroll=pagedGrids.has(m.page)||m.page==='photoView'||listGeometry(s,m.page,m.rows.length).max>0;
    return scroll?[browse,back]:[back];
  }
  return moduleHints(s.module);
}
function moduleHints(module){
  if(module==='settings')return [['horizontal',ui('moduleHint')],['tap',word('设置')]];
  const items=[['horizontal',ui('moduleHint')],['vertical',ui('swipeHint')]];
  const [tap,hold]=moduleActions[module];
  if(tap)items.push(['tap',ui('tap')+' · '+word(tap)]);
  if(hold)items.push(['hold',ui('hold')+' · '+word(hold)]);
  return items;
}
function gestureLabels(items,reserve=false){
  return items.map(([key,label])=>{
    const span=document.createElement('span');
    span.className='bt-gesture';
    if(!reserve)span.dataset.gesture=key;
    span.innerHTML=icon(key);
    span.append(label);
    return span;
  });
}
function swipeDirection(p,dx,dy){
  const x=Math.abs(dx),y=Math.abs(dy);
  if(Math.max(x,y)<(p.swipe ?? 12))return;
  if(x>=y*1.4)return dx<0?'left':'right';
  if(y>=x*1.4)return dy<0?'up':'down';
}

export function hardwareButton(action, live=false){
  const key=hwTitles[action];
  const code={source:'SRC',eq:'EQ'}[action];
  const label=live ? (action==='source'?icon('source'):code ?? icon(action)) : icon(action==='lightPress'?'rotate':action)+'<span data-ui="'+key+'">'+ui(key)+'</span>';
  const prefix = live && code ? ' data-ui-aria-prefix="'+code+'"' : '';
  const hold = holds[action] ? ' data-hold="'+holds[action]+'"' : '';
  return '<button type="button"'+prefix+hold+' data-act="'+action+'" data-ui-title="'+key+'" data-ui-aria="'+key+'" aria-label="'+ui(key)+'">'+label+'</button>';
}
// Both views of a dial share one input path and the same model value.
const rotarySelector='[data-knob],[data-console-knob]';
const consoleLightKey='.bt-dial-line > [data-act="lightPress"]';
const dialType=el=>el?.dataset.knob ?? el?.dataset.consoleKnob;
const dialAction=el=>el.dataset.act ?? (dialType(el)==='volume'?'volumePress':'lightPress');
function knob(type, action, large=false) {
  const mount=large ? 'class="bt-rotary" data-console-knob="'+type+'"' : 'class="bt-knob-row" data-knob="'+type+'" data-act="'+action+'"';
  const cap=large ? '<i class="bt-cap" aria-hidden="true"><i class="bt-index"></i></i>' : '<i aria-hidden="true"></i>';
  return '<button type="button" '+mount+' data-ui-aria-prefix="'+(type==='volume'?'VOL':'LIGHT')+'"'+(holds[action]?' data-hold="'+holds[action]+'"':'')+' data-ui-title="dialHint" data-ui-aria="'+hwTitles[action]+'">'+cap+'</button>';
}
function slider(type,title,code,action){
  const stepKey=(delta,label,symbol)=>'<button type="button" data-dial="'+type+'" data-step="'+delta+'" aria-label="'+label+' '+word(title)+'">'+icon(symbol)+'</button>';
  return '<div class="bt-dial-line">'+
    '<div class="bt-control-name"><span class="bt-control-icon">'+icon(type==='volume'?'mute':action)+'</span><b data-dial-label="'+type+'" data-ui="@'+title+'"></b><small>'+code+'</small></div>'+
    knob(type,action,true)+
    '<div class="bt-stepper">'+stepKey(-1,'−','minus')+'<output data-val="'+type+'" data-ui-aria="@'+title+'"></output>'+stepKey(1,'+','plus')+'</div>'+
    hardwareButton(action)+'</div>';
}
// Spatial model for motion: modules sit side by side, same-level content is
// stacked vertically, sub pages push in from the right, and popups fade in
// over the content they belong to.
function motionKey(s){
  const m=menu(s);
  return {dark:s.screenOff||s.standby,module:s.module,depth:s.stack.length,page:m?.page,deck:deckOf(s),
    content:[s.clockFace,s.photoIndex,s.work[s.category],s.lyricTheme,s.stack.at(-1)?.index,m?.page==='browseAlbums'||m?.page==='pixelBorder'?Math.floor(m.cursor/4):''].join('/'),
    keys:moduleKeys(s)};
}
function motionKind(a,b,type,value){
  if(type==='clockStep')return null;
  if(a.page===b.page && (sheetPages.has(a.page)||a.page==='bluetooth'||a.page==='photoSettings'))return null;
  if(type==='slider' || a.deck || b.deck)return null; // the LCD animates its own page transitions
  if(a.dark!==b.dark)return b.dark?null:'fade';
  if(b.dark)return null;
  if(a.module!==b.module){
    if(type==='gesture')return value==='left'?'left':'right';
    return b.keys.indexOf(b.module)>a.keys.indexOf(a.module)?'left':'right';
  }
  // Popups (the photo overlay, confirmations) fade over the page they belong to.
  if(popupPages.has(a.page)&&a.depth===b.depth+1 || popupPages.has(b.page)&&b.depth===a.depth+1)return 'fade';
  if(b.depth>a.depth)return 'push';
  if(b.depth<a.depth)return 'pop';
  if(a.page!==b.page)return 'fade';
  // Groups wrap round: follow the swipe, not the index order.
  // Photos move with the slideshow theme instead (screen.js PhotoTransition).
  if(a.content!==b.content && b.module==='photo' && !b.depth)return null;
  if(a.content!==b.content && type==='gesture' && (value==='up'||value==='down'))return value;
  return 'fade';
}
// Lists follow the finger. Past either end the strip stretches with a
// rubber band that tends to 24 px, however far the finger travels.
const stretch=over=>24*(1-1/(over/40+1));
function rubber(value,max){
  if(value<0)return -stretch(-value);
  if(value>max)return max+stretch(value-max);
  return value;
}
// The front-panel screen is also its own touch surface, so it only fades:
// moving it would shift live targets under a finger mid-gesture.
function animateMini(svg,kind,from){
  if(!svg?.animate || matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
  if(kind==='key' && from){
    const image=document.createElementNS('http://www.w3.org/2000/svg','image');
    image.setAttribute('width','160');image.setAttribute('height','128');
    image.setAttribute('pointer-events','none');
    image.setAttribute('href',from.toDataURL());
    svg.append(image);
    image.animate([{opacity:1},{opacity:0}],{duration:160,easing:'cubic-bezier(.4,0,.45,1)'}).onfinish=()=>image.remove();
    return;
  }
  svg.animate([{opacity:kind==='fade'?.5:.3},{opacity:1}],{duration:kind==='fade'?140:240,easing:'cubic-bezier(.22,1,.36,1)'});
}
function hitRect(target){
  const el=target?.closest?.('[data-screen-command],[data-action-row],[data-screen-back]');
  // The full-screen controls have invisible touch areas. Their artwork and
  // position indicators give feedback without flashing a rectangular panel.
  if(el?.closest('[data-control-deck]'))return null;
  // The first rect is the generous hit box. Illuminate only its visible face.
  const face=el?.querySelector(':scope > rect[data-glass-key],:scope > rect[data-confirm-button],:scope > rect[data-press-face]');
  const r=face ?? el?.querySelector(':scope > rect');
  if(!r)return null;
  const shortcut=!!face?.matches('[data-glass-key]') && !!el.closest('[data-popup-layer]');
  return {shortcut,x:+r.getAttribute('x'),y:+r.getAttribute('y'),w:+r.getAttribute('width'),h:+r.getAttribute('height'),r:Number(r.getAttribute('rx') ?? el.dataset.pressR ?? 8)};
}
function touchHit(target) {
  const command=target.closest('[data-screen-command]');
  if(command)return 'command/'+command.dataset.screenCommand;
  const row=target.closest('[data-action-row]');
  if(row)return Number(row.dataset.actionRow);
  if(target.closest('[data-screen-back]'))return 'back';
  // Blank space on a popup sheet is part of the popup: it does nothing.
  return target.closest('[data-popup-layer]')?'sheet':'background';
}
export const frontKeys=['previous','next','eq','source'];
let panelInstance = 0
function enclosure() {
  // Each embedded SVG owns its gradients and patterns, even when two simulators share a page.
  const prefix = 'panel' + (++panelInstance) + '-'
  const artwork = frontPanelSvg.replaceAll('id="fp-', 'id="' + prefix).replaceAll('#fp-', '#' + prefix)
  return '<div class="bt-chassis"><div class="bt-panel-art" aria-hidden="true">'+artwork+'</div>'+
    '<div class="bt-mini-screen" data-touch="mini" role="application" tabindex="0" data-ui-aria="screen"></div>'+
    '<div class="bt-knobs">'+knob('volume','volumePress')+knob('light','lightPress')+'</div>'+
    '<div class="bt-keys">'+frontKeys.map(action=>hardwareButton(action,true)).join('')+'</div>'+
    '<div class="bt-strip" aria-hidden="true"></div></div>'
}
export function environmentControls(){
  // First-run replay has its own control in the independent wireframe workspace.
  const scenarioOptions=Object.fromEntries(Object.entries(scenarios).filter(([id])=>id!=='first-boot'));
  const keys={'lyrics-enabled':'withLyrics',basic:'basic',desk:'desk',bluetooth:'pairing',empty:'empty',night:'night','no-metadata':'noMetadata'};
  const options=labels=>Object.keys(labels).map(value=>'<option value="'+value+'" data-ui="'+keys[value]+'">'+ui(keys[value])+'</option>').join('');
  const themes=['lime','orange','night','ultra','air'].map(id=>'<option value="'+id+'" data-ui="theme-'+id+'">'+ui('theme-'+id)+'</option>').join('');
  return '<label><span data-ui="profile"></span> <select data-region>'+options(regions)+'</select></label><label><span data-ui="scenario"></span> <select data-scenario>'+options(scenarioOptions)+'</select></label><label><span data-ui="lcdTheme"></span> <select data-lcd-theme>'+themes+'</select></label><div class="bt-source-transport" role="group" data-ui-aria="external"><span data-ui="external"></span><button type="button" data-external-playback></button><button type="button" data-pair-phone></button><button type="button" data-app-wake></button><button type="button" data-ui="@像素设置" data-pixel-studio></button></div>';
}
function template(rules){
  return '<section class="bt-device" role="group" data-testid="device" tabindex="0" data-ui-aria="studio">'+
    '<div class="bt-labs"><section class="bt-card"><header><h2 data-ui="screen"></h2><span data-screen-geometry></span></header>'+
    '<div class="bt-module-slot"><p class="bt-module-notice" role="status" hidden></p><div class="bt-modules" role="group" data-ui-aria="map"></div></div>'+
    lcdToolsMarkup+'<div class="bt-touch-lab">'+lcdViewportMarkup+'</div>'+
    '<div class="bt-hint-slot"><p class="bt-hint bt-hint-reserve" aria-hidden="true" inert></p><p class="bt-hint" data-touch-hint></p></div></section>'+
    '<section class="bt-card"><header><h2 data-ui="hardware"></h2><div class="bt-telemetry"><i class="bt-signal" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></i><span data-status-source></span><span data-status-media></span><span data-status-lamp></span></div></header>'+
    '<div class="bt-channels">'+slider('volume','音量','VOL','volumePress')+slider('light','灯带亮度','LIGHT','lightPress')+'</div>'+
    '<div class="bt-buttons">'+frontKeys.map(x=>hardwareButton(x)).join('')+'</div><p class="bt-hint"><span data-ui="dialHint"></span> <span data-ui="wheel"></span> <span data-power-hint></span></p></section></div>'+
    '<section class="bt-stage"><header class="bt-stage-head"><span class="bt-plate-label"><i></i> <b data-ui="front"></b></span><span class="bt-device-state"></span></header><div class="bt-product">'+enclosure()+'</div><footer class="bt-stage-foot"><span>BarToo</span><div>'+environmentControls()+'</div></footer></section></section>';
}

function ensureStyle(){
  const href=new URL('./device.css',import.meta.url).href;
  if([...document.styleSheets].some(sheet=>sheet.href===href) || [...document.querySelectorAll('link[rel=stylesheet]')].some(el=>el.href===href))return;
  const style=document.createElement('link'); style.rel='stylesheet';style.href=href;document.head.append(style);
}

export function mountDevice(root,options={}){
  ensureStyle();
  let savedProfile=null;
  if(options.storageKey){
    try{savedProfile=JSON.parse(localStorage.getItem(options.storageKey));}catch{}
  }
  const model=new DeviceModel(Date.now(),options.spec,options.storageKey?{profile:savedProfile}:undefined);
  const rules=model.rules, controller=new AbortController();
  if(options.wireframe && options.initialState)Object.assign(model.state,options.initialState);
  // The LCD theme is a simulator preference, stored apart from the device profile.
  const themeKey='bartoo.lcd-theme.v1';
  try{const saved=localStorage.getItem(themeKey);if(saved)model.dispatch('theme',saved);}catch{}
  let lastProfile=JSON.stringify(model.getProfile());
  function persistProfile(){
    if(!options.storageKey)return;
    const next=JSON.stringify(model.getProfile());
    if(next===lastProfile)return;
    try{localStorage.setItem(options.storageKey,next);lastProfile=next;}catch{}
  }
  const listen=(el,event,fn,more={})=>el.addEventListener(event,fn,{...more,signal:controller.signal});
  root.innerHTML=(options.renderLayout ?? template)(rules);
  const host=root.querySelector('.bt-device'), $=sel=>host.querySelector(sel), all=sel=>Array.from(host.querySelectorAll(sel));
  function localizeControls(){
    translateShell(host);
    const powerHint=$('[data-power-hint]');
    if(powerHint)powerHint.textContent=ui('power')+' · '+ui('shortPower');
    for(const b of all('[data-dial=volume]'))b.setAttribute('aria-label',(b.dataset.step==='-1'?'−':'+')+' '+word('音量'));
    updateLightTarget(dialTarget(model.state));
  }
  function updateLightTarget(target){
    const {name,icon}=lightTargets[target], label=word(name);
    const title=$('[data-dial-label=light]'), output=$('[data-val=light]');
    const symbol=title.closest('.bt-dial-line, .mobile-dial').querySelector('svg');
    symbol.innerHTML=icons[icon];
    title.dataset.ui='@'+name;title.textContent=label;
    output.dataset.uiAria='@'+name;output.setAttribute('aria-label',label);
    for(const b of all('[data-dial=light]'))b.setAttribute('aria-label',(b.dataset.step==='-1'?'−':'+')+' '+label);
  }
  localizeControls();
  const volumeKey=$('.bt-dial-line [data-act=volumePress]');
  const volumeDials=all('[data-knob=volume],[data-console-knob=volume]');
  const lightDials=all('[data-knob=light],[data-console-knob=light]');
  function renderVolumeAction(s){
    const [key,symbol]=s.standby?['standbyNotice','power']
      :volumePressControlsSound(s)?(s.muted?['unmute','mute']:['@静音','silence'])
      :s.playing?['@暂停','pause']:['@播放','play'];
    if(volumeDials[0].dataset.uiAria===key)return;
    for(const dial of volumeDials){
      dial.dataset.uiAria=key;
      translateShell(dial);
    }
    if(volumeKey){
      volumeKey.dataset.uiTitle=key;
      volumeKey.dataset.uiAria=key;
      volumeKey.querySelector('span').dataset.ui=key;
      volumeKey.querySelector('svg').innerHTML=icons[symbol];
      translateShell(volumeKey);
    }
  }
  const miniScreen=$('[data-touch=mini]'), hitLayer=$('.bt-lcd-hit');
  const moduleBar=$('.bt-modules'), moduleNotice=$('.bt-module-notice');
  const hintEl=$('[data-touch-hint]'), reserve=$('.bt-hint-reserve');
  let lastHint='',reserveLocale='';
  function renderHints(s,m){
    const signature=[getUiLocale(),s.module,m?.page,s.knobTarget,m?.rows.length,s.standby,s.screenOff,booting(s)].join('/');
    if(signature===lastHint)return;
    lastHint=signature;
    // The four photo gestures size the slot even when only Back is visible.
    // CSS reflows the reference along with the real hints on resize / zoom.
    if(reserve && reserveLocale!==getUiLocale()){
      reserveLocale=getUiLocale();
      reserve.replaceChildren(...gestureLabels(moduleHints('photo'),true));
    }
    const items=touchHints(s,m);
    hintEl.hidden=!items.length;
    hintEl.replaceChildren(...gestureLabels(items));
  }
  function indicate(direction){
    const target=direction==='right' && hintEl.querySelector('[data-gesture=back]')?'back':
      ['left','right'].includes(direction)?'horizontal':['up','down'].includes(direction)?'vertical':direction;
    for(const item of hintEl.children)item.toggleAttribute('data-active',item.dataset.gesture===target);
  }
  const step={volume:rules.model?.volumeStep ?? 1,light:rules.model?.lightStep ?? 10};
  const detents=rules.model?.detentsPerTurn ?? 20;
  const maxVolume=rules.model?.volumeMax ?? 16;
  const encoders={volume:createEncoder(volumeDials,detents),light:createEncoder(lightDials,detents)};
  const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
  let lampTimer=0, lampKey='', volumeKeyLevel=-1;
  function drawLighting(){
    if(destroyed||!active)return;
    const s=model.state,target=dialTarget(s);
    const moving=s.lightMode && s.lightOn && !s.standby && !motionPreference.matches;
    const frame=lampFrame(s,moving?performance.now():0);
    const pattern=frame.length===1?'none':'linear-gradient(90deg,'+frame.join(',')+')';
    host.style.setProperty('--bt-lamp-pattern',pattern);
    const colors=lightRing(s,target,frame);
    const position=target==='eq'?s.preset:target==='screen'?Math.ceil(s.displayBrightness/step.light)-1:
      target==='strip'?Math.round(dialRatio(s,s.light)*colors.length)-1:Math.floor(colors.length/2);
    encoders.light.ring(colors,Math.max(0,position));
    // The lamp continues after the LCD menu times out without rerasterising it.
    if(moving&&!lampTimer)lampTimer=setTimeout(()=>{lampTimer=0;drawLighting();},50);
  }
  listen(motionPreference,'change',drawLighting);
  const geom=rules.screen || {width:160,height:128};
  const raster=mountLcdPreview(host,geom,controller.signal,options.lcdStorageKey ?? (options.wireframe?'bartoo.wireframe.lcd-preview.v1':undefined),rules.mobileDisplays);
  function markMini(rect){
    const svg=miniScreen?.firstElementChild;
    if(!svg)return;
    svg.querySelector('[data-touch-wash]')?.remove();
    if(!rect)return;
    const {x,y,w,h,r}=rect, mark=document.createElementNS('http://www.w3.org/2000/svg','rect');
    const ink=rect.shortcut?shortcutInk:touchInk;
    const attrs={x:x+.5,y:y+.5,width:w-1,height:h-1,rx:r,fill:ink.wash,stroke:ink.rim,'pointer-events':'none','data-touch-wash':'1'};
    for(const [key,value] of Object.entries(attrs))mark.setAttribute(key,value);
    svg.append(mark);
  }
  function pressFace(rect){
    raster.setPress(rect);
    markMini(rect);
  }
  const feedbackMs=rules.overlayMs ?? 1000;
  let previousFeedback=null;
  $('[data-screen-geometry]').textContent=geom.width+' × '+geom.height+' PX';
  host.style.setProperty('--bt-screen-ratio',geom.width+'/'+geom.height);
  let transition=null, transitionCount=0, miniTransition=0;
  let scrollMotion=null;
  let wheelSnap=null, lastWheelAt=-Infinity;
  let pointer=null, powerFrame=0, holdTimer=0, lastSvg='', lastModules='', audioCtx=null, lastSignal='', destroyed=false, active=true;
  const featureList=(options.spec?.groups || []).flatMap(g=>g.features);
  const announce=(id,title)=>options.onContext?.({featureId:id,title:featureList.find(f=>f.id===id)?.title || title});
  // Boot: run the 32 ms animation loop and play its sound once per boot.
  // Browsers only let audio start from a user gesture, and the boot begins
  // when a hold completes (an animation frame, not a gesture), so pressing the
  // power button unlocks the audio context and loads the sound file first.
  let bootSound=null, bootSoundAt=null, bootFrame=0, lastBoot=0, bootBuffer=null, bootLoading=null;
  function unlockAudio(){
    try{
      const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
      audioCtx??=new Audio();void audioCtx.resume().catch(()=>{});
      bootLoading??=fetch(bootSoundUrl).then(r=>r.ok?r.arrayBuffer():Promise.reject(new Error(String(r.status))))
        .then(data=>audioCtx.decodeAudioData(data)).then(buffer=>{bootBuffer=buffer;}).catch(()=>{bootLoading=null;});
    }catch{/* Web Audio may be unavailable. */}
  }
  function playBootFile(ctx,buffer){
    const source=ctx.createBufferSource(), master=ctx.createGain();
    source.buffer=buffer;master.gain.value=0;source.connect(master).connect(ctx.destination);source.start();
    return {
      setLevel(volume,muted){master.gain.setTargetAtTime(muted?0:Math.max(0,Math.min(100,volume))/100,ctx.currentTime,0.03);},
      stop(){master.gain.setTargetAtTime(0,ctx.currentTime,0.02);setTimeout(()=>{try{source.stop();}catch{/* already ended */}source.disconnect();master.disconnect();},200);}
    };
  }
  function followBoot(s){
    if(booting(s)){
      if(bootSoundAt!==s.bootAt){
        bootSoundAt=s.bootAt;bootSound?.stop();bootSound=null;
        try{
          unlockAudio();
          // The file when it has loaded; the same sound synthesised otherwise.
          if(audioCtx)bootSound=bootBuffer?playBootFile(audioCtx,bootBuffer):playBootSound(audioCtx);
          host.dataset.bootSound=bootBuffer?'file':audioCtx?'synth':'none';
        }catch{/* Web Audio may be unavailable. */}
      }
      bootSound?.setLevel(100*volumeRatio(s),s.muted);
      if(!bootFrame)bootFrame=requestAnimationFrame(bootLoop);
    }else if(bootSound && s.standby){bootSound.stop();bootSound=null;}
    if((photoMoving(s,Date.now())||isAnimatingMenu(s,Date.now()))&&!bootFrame)bootFrame=requestAnimationFrame(bootLoop);
  }
  function render(){
    if(destroyed || !active)return;
    const s=model.state;
    followBoot(s);
    const el=$('.bt-device-state'), keys=moduleKeys(s), state=s.standby?word('待机'):s.screenOff?word('息屏'):ui('active');
    const currentMenu=menu(s);
    renderHints(s,currentMenu);
    host.dataset.page=currentMenu?.page || s.module;
    host.dataset.pixelCategory=String(s.category);
    host.dataset.cursor=String(currentMenu?.cursor ?? '');
    host.dataset.scroll=currentMenu&&!fixedPages.has(currentMenu.page)?String(Math.round(s.stack.at(-1)?.scroll ?? 0)):'';
    host.dataset.controlDeck=deckOf(s) ?? '';
    host.dataset.btAutoConnect=s.btAutoConnect;
    host.dataset.btPaired=s.btPaired;
    host.dataset.scrolling=scrollMotion?'true':'false';
    for(const field of ['module','volume','source','playing','standby','screenOff','muted','lightOn','light','region','locale','faceId','clockFace','setupComplete'])host.dataset[field]=s[field];
    el.textContent=state;
    const notice=s.standby?ui('standbyNotice'):s.screenOff?ui('wake'):currentMenu?.page==='appPrompt'?ui('qrHint'):!s.setupComplete?ui('onboard'):'';
    if(moduleNotice.textContent!==notice)moduleNotice.textContent=notice;
    moduleNotice.hidden=!notice;
    if(moduleBar)moduleBar.inert=Boolean(notice);
    const sig=getUiLocale()+'/'+keys.join('/');
    if(moduleBar && sig!==lastModules){
      moduleBar.innerHTML=keys.map(k=>'<button data-module-key="'+k+'">'+icon(k)+'<span>'+word(modules[k])+'</span></button>').join('');lastModules=sig;
    }
    all('[data-module-key]').forEach(b=>{b.setAttribute('aria-pressed',String(s.setupComplete && s.module===b.dataset.moduleKey));b.disabled=!s.setupComplete || s.standby || s.screenOff;});
    $('[data-scenario]').disabled=!s.setupComplete;
    const transport=$('[data-external-playback]'), playbackAction=!s.setupComplete?word('选择语言'):s.standby?word('待机'):word(externalPlaybackAction(s));
    transport.disabled=!canControlPlayback(s);
    if(transport.textContent!==playbackAction)transport.textContent=playbackAction;
    $('[data-region]').value=s.region;$('[data-scenario]').value=s.scenario;
    const themeSelect=$('[data-lcd-theme]');if(themeSelect)themeSelect.value=s.lcdTheme;
    const pair=$('[data-pair-phone]');
    if(pair){const label=ui(s.btConnected?'unpairPhone':'pairPhone');if(pair.textContent!==label)pair.textContent=label;pair.disabled=!s.setupComplete||s.standby;}
    // Scheduled power on lives in the phone app; the bench sets it to the next minute.
    const wake=$('[data-app-wake]');
    if(wake){const label=ui(s.powerOnTimer.enabled?'appWakeOff':'appWake');if(wake.textContent!==label)wake.textContent=label;wake.disabled=!s.setupComplete;}
    const target=dialTarget(s);
    if(host.dataset.knobTarget!==target)updateLightTarget(target);
    renderVolumeAction(s);
    for(const type of ['volume','light']){
      // LIGHT shows what the knob sets now: strip, screen brightness or effect.
      const value=type==='light'?lightTargets[target].value(s):s.volume;
      const out=$('[data-val="'+type+'"]'), text=typeof value==='number'?value+(type==='light'?'%':''):value;
      if(out.textContent!==text)out.textContent=text;
    }
    if(volumeKeyLevel!==s.volume){
      volumeKeyLevel=s.volume;
      const colors=Array.from({length:maxVolume},(_,i)=>i<s.volume?'var(--dial-ink)':'#454a50');
      encoders.volume.ring(colors,Math.max(0,s.volume-1));
    }
    host.dataset.knobTarget=target;host.dataset.preset=s.preset;
    const color=lampColor(s), lvl=s.lightOn&&!s.standby?dialRatio(s,s.light):0;
    host.style.setProperty('--bt-lamp-color',color);host.style.setProperty('--bt-lamp-power',lvl);
    host.dataset.lightMode=s.lightMode;
    const lampState=[target,s.lightMode,s.lightSpeed,color,lvl,s.displayBrightness,s.preset,s.standby,s.muted,s.playing,s.volume].join('|');
    if(lampKey!==lampState){lampKey=lampState;drawLighting();}
    host.style.setProperty('--bt-lcd-intensity',String(s.screenOff||s.standby?1:Math.max(.08,s.displayBrightness/100)));
    const progress=pointer?.hold==='powerHold' && !pointer.completed && !pointer.moved && !s.standby ? Math.min(1,(performance.now()-pointer.at)/(rules.powerHoldMs ?? 1000)):null;
    const frame=pixelStudio?.frame(s) ?? s;
    const keyDown=pointer?.deckKey&&!pointer.moved&&pointer.deckOverlay===s.overlay;
    const wheelMotion=pointer?.wheel ?? wheelSnap;
    const moving=isClockWheel(currentMenu?.page) && wheelMotion?.layer===s.stack.at(-1);
    const view=keyDown?{...frame,deckKeyDown:pointer.deckKey}:moving?{...frame,wheelMotion}:frame;
    const svg=screenMarkup(view,progress,{sketch:options.wireframe===true});
    const svgChanged=svg!==lastSvg;
    if(svgChanged){
      if(miniScreen){
        miniScreen.innerHTML=svg;
        if(pointer?.face && !pointer.moved && !pointer.held)markMini(pointer.face);
      }
      hitLayer.innerHTML=svg;lastSvg=svg;
      const visible=Array.from(hitLayer.querySelectorAll('desc'),item=>item.textContent).filter(Boolean).join('，');
      for(const screen of all('[data-touch]'))screen.setAttribute('aria-label',ui('screen')+' · '+(visible || state));
    }
    raster.update(hitLayer.firstElementChild,{feedbackUntil:s.overlay?.until,feedbackMs,transition});
    if(svgChanged && transition && transition.id!==miniTransition){
      miniTransition=transition.id;
      animateMini(miniScreen?.firstElementChild,transition.kind,transition.from);
    }
    if(s.overlay && !deckOf(s) && (svgChanged || s.overlay!==previousFeedback)){
      // Keep both LCD views on the same deadline even when their content redraws.
      const elapsed=Math.max(0,feedbackMs-(s.overlay.until-Math.max(s.now,Date.now())));
      for(const layer of all('[data-feedback-overlay]')){
        for(const running of layer.getAnimations())running.cancel();
        layer.animate([{opacity:1,offset:0},{opacity:1,offset:0.75},{opacity:0,offset:1}],
          {duration:feedbackMs,delay:-elapsed,fill:'both'});
      }
    }
    previousFeedback=s.overlay;
    const caption=$('.bt-lcd-caption'), name=screenLabel({...s,locale:getUiLocale()});
    if(caption.textContent!==name)caption.textContent=name;
    $('[data-status-source]').textContent=word(sourceName(s));
    $('[data-status-media]').textContent=s.standby?ui('audioOff'):s.muted?word('已静音'):s.playing?ui('playing'):ui('paused');
    $('[data-status-lamp]').textContent=!s.standby&&s.lightOn?word('灯带')+' '+Math.round(dialRatio(s,s.light)*100)+'%':ui('lampOff');
    const eventSig=[s.btConnected,s.usbReady,s.standby,s.screenOff,s.module,s.volume,s.light,s.muted,s.lightOn,s.source,s.playing,s.region,s.scenario,s.overlay?.text,s.photoIndex,currentMenu?.page,currentMenu?.cursor,s.event,s.locale,s.faceId,s.setupComplete,s.category,s.work[s.category],s.lyricTheme,s.offsetMs,s.dateFormat].join('|');
    if(eventSig!==lastSignal){lastSignal=eventSig;options.onChange?.(model.getState());}
  }
  function dispatch(type,value) {
    if(destroyed)return model.getState();
    const previousSvg=lastSvg;
    const prior=model.state, was=menu(prior), wasDark=prior.screenOff;
    if(type!=='tick')model.tick(Date.now());
    if(type!=='tick')stopScroll();
    const before=motionKey(model.state), beforeLayer=model.state.stack.at(-1), beforeScroll=beforeLayer?.scroll ?? 0;
    model.dispatch(type,value);
    const s=model.state;
    if((type==='volume'||type==='light')&&Number.isFinite(value)&&value){
      const ticks=Math.round(value/step[type]);
      const target=dialTarget(s);
      const ratio=type==='volume'?volumeRatio(s):target==='strip'?dialRatio(s,s.light):
        target==='screen'?(s.displayBrightness-10)/90:null;
      const edge=ratio===1&&ticks>0?1:ratio===0&&ticks<0?-1:0;
      if(ticks)encoders[type].turn(ticks,edge);
    }
    if(was?.page==='confirm' && beforeLayer?.key==='confirmReset' && !s.setupComplete)pixelStudio?.reset();
    const afterLayer=s.stack.at(-1);
    if(type!=='tick' && afterLayer && afterLayer===beforeLayer && (afterLayer.scroll ?? 0)!==beforeScroll){
      const target=afterLayer.scroll;glide(beforeScroll,target);
    }
    if(type!=='tick'){
      const kind=motionKind(before,motionKey(s),type,value);
      if(kind==='push' && sheetPages.has(before.page)){
        const key=hitLayer.querySelector('[data-action-row="'+beforeLayer.cursor+'"]');
        const from=raster.snapshotKey(hitRect(key));
        transition={kind:from?'key':kind,from,id:++transitionCount};
      }else if(kind)transition={kind,id:++transitionCount};
    }
    if(type!=='tick'){
      const settingsId=settingsFeature(s);
      let id=hwId[type]?'control.'+hwId[type]:settingsId || idForModule(s.module);
      if(!hwId[type] && (!s.setupComplete || was?.page==='setupLanguage' || was?.page==='appPrompt'))id='nav.onboarding';
      if(was?.page==='language' || menu(s)?.page==='language')id='settings.language';
      if(type==='region')id='nav.modules';if(type==='scenario')id='prototype.fixtures';
      if(wasDark && type==='gesture')id='screen.sleep';
      if(type==='externalPlayback')id='media.session';
      announce(id,modules[s.module]);
      persistProfile();
      lastSignal='';
    }
    render();
    if(type==='gesture' && ['left','right','up','down'].includes(value) && lastSvg!==previousSvg &&
        !matchMedia('(prefers-reduced-motion: reduce)').matches){
      const label=$('.bt-lcd-caption');
      label.getAnimations().forEach(a=>a.cancel());
      label.animate([{color:'var(--focus)'},{}],
        {duration:320,easing:'cubic-bezier(.2,.8,.25,1)'});
    }
    return model.getState();
  }
  // Scrolling the top list: drags write the offset directly, releases and
  // focus moves hand it to a spring that starts at the finger's velocity.
  function listScroll(){
    const s=model.state, m=menu(s), layer=s.stack.at(-1);
    if(!m || !layer || m.page==='settings' || fixedPages.has(m.page) || s.screenOff || s.standby)return null;
    return {layer,geo:listGeometry(s,m.page,m.rows.length)};
  }
  function stopScroll(){
    if(!scrollMotion)return false;
    const running=scrollMotion;scrollMotion=null;running.stop();
    const list=listScroll();
    if(list && list.layer===running.layer)model.scrollList(list.layer.scroll);
    return true;
  }
  function glide(from,to,velocity=0){
    const list=listScroll();
    if(!list)return;
    stopScroll();
    const {layer}=list;
    if(Math.abs(to-from)<0.5 && Math.abs(velocity)<20){model.scrollList(to);render();return;}
    if(matchMedia?.('(prefers-reduced-motion: reduce)').matches){model.scrollList(to);render();return;}
    model.scrollList(from,true);
    const running=animate(from,to,{type:'spring',velocity,stiffness:170,damping:26,restDelta:.5,restSpeed:8,
      onUpdate:value=>{
        if(scrollMotion!==running || model.state.stack.at(-1)!==layer)return;
        model.scrollList(rubber(value,list.geo.max),true);render();
      },
      onComplete:()=>{
        if(scrollMotion!==running)return;
        scrollMotion=null;
        if(model.state.stack.at(-1)===layer){model.scrollList(to);render();}
      }});
    scrollMotion=running;running.layer=layer;
    render();
  }
  function fling(p){
    const list=listScroll();
    if(!list)return;
    const {geo,layer}=list, now=performance.now();
    // Release velocity from the last 80 ms of samples, in LCD px per second.
    const recent=p.samples.filter(sample=>now-sample.t<=80);
    let velocity=0;
    if(recent.length>1){
      const a=recent[0], b=recent.at(-1), dt=(b.t-a.t)/1000;
      if(dt>0)velocity=-(b.y-a.y)/dt;
    }
    velocity=Math.max(-2400,Math.min(2400,velocity));
    const from=layer.scroll ?? 0;
    // Momentum carries the strip about a third of a second further, then the
    // rest lands on a row boundary inside the list.
    const projected=from+velocity*0.32;
    const target=Math.min(geo.max,Math.max(0,Math.round(projected/geo.pitch)*geo.pitch));
    glide(from,Math.min(geo.max,Math.max(0,target)),velocity);
  }
  function maintainDeck(now){
    const s=model.state;
    if(deckOf(s)&&pointer&&['touch','knob','slider'].includes(pointer.kind)){
      s.lastTouch=now;
      s.overlay.until=now+knobTargetMs;
    }
  }
  function stopPointer(){
    maintainDeck(Date.now());
    const p=pointer;pointer=null;
    p?.holdCue?.cancel();
    indicate(null);
    pressFace(null);
    if(p?.el && p.id!==undefined && p.el.hasPointerCapture?.(p.id))p.el.releasePointerCapture(p.id);
    clearTimeout(holdTimer);cancelAnimationFrame(powerFrame);render();
  }
  function delta(p,e){
    const x=e.clientX-p.x,y=e.clientY-p.y,m=p.inverse;
    return m?[m.a*x+m.c*y,m.b*x+m.d*y]:[x,y];
  }
  // The clock reels share one gesture path on the front panel, zoom view and
  // mobile display. Lock the finger to its starting column until release.
  function cancelSnap(){
    if(wheelSnap)cancelAnimationFrame(wheelSnap.frame);
    wheelSnap=null;
  }
  function settleClock(column,steps,offset=0){
    cancelSnap();
    // Commit once at release, then ease the remaining pixels to the new
    // centre. A second tap or Back can interrupt without losing the edit.
    const from=offset-steps, start=performance.now();
    const duration=motionPreference.matches?0:Math.min(380,130+Math.abs(from)*74);
    const snap=wheelSnap={column,offset:duration?from:0,layer:model.state.stack.at(-1)};
    function advance(now){
      if(snap!==wheelSnap)return;
      if(snap.layer!==model.state.stack.at(-1) || now-start>=duration+150)wheelSnap=null;
      else{
        snap.offset=duration?from*Math.max(0,1-(now-start)/duration)**3:0;
        snap.frame=requestAnimationFrame(advance);
      }
      render();
    }
    snap.frame=requestAnimationFrame(advance);
    if(steps)dispatch('clockStep',{column,steps});
    else render();
  }
  function rollClock(p,dx,dy,e,release=false){
    const w=p.wheel, x=Math.abs(dx),y=Math.abs(dy);
    if(model.state.stack.at(-1)!==w.layer || deckOf(model.state) || model.state.screenOff || model.state.standby)return;
    w.travel=Math.max(w.travel,Math.hypot(dx,dy));
    if(!w.axis && w.travel>=6){
      if(y>=x*1.15)w.axis='y';
      else if(x>=y*1.4)w.axis='x';
    }
    if(w.axis==='y'){
      w.offset=-dy/wheelPitch;
      p.samples.push({t:e.timeStamp,y:dy});
      while(e.timeStamp-p.samples[0].t>95)p.samples.shift();
      indicate(dy<0?'up':'down');
    }else if(w.axis==='x')indicate(dx>0?'right':null);
    if(!release)return render();
    p.wheel=null;
    if(w.axis==='x' && dx>=18 && dx>=y*1.4)return dispatch('gesture','right');
    if(w.axis==='y'){
      const sample=p.samples[0], speed=(dy-sample.y)/Math.max(40,e.timeStamp-sample.t);
      return settleClock(w.column,wheelSteps(dy,speed),w.offset);
    }
    const released=p.el.ownerDocument.elementFromPoint(e.clientX,e.clientY);
    if(w.travel>8 || !p.el.contains(released) || released.closest('[data-clock-column]')?.dataset.clockColumn!==String(w.column))return;
    if(w.y<wheelY-bandRadius || w.y>=wheelY+bandRadius)settleClock(w.column,w.y<wheelY?-1:1);
  }
  // Press-and-hold controls: the VOL knob (hold = power) and SRC (hold =
  // drop Bluetooth). A release before the hold time is an ordinary press.
  function holdMs(hold){return hold==='powerHold'?(rules.powerHoldMs ?? 1000):(rules.sourceHoldMs ?? 1000);}
  function watchHold(){
    const draw=()=>{
      const p=pointer;
      if(!p?.hold || p.completed || p.moved)return;
      if(performance.now()-p.at>=holdMs(p.hold)){p.completed=true;dispatch(p.hold);render();}
      else{if(p.hold==='powerHold' && !model.state.standby && performance.now()-p.at>120)render();powerFrame=requestAnimationFrame(draw);}
    };powerFrame=requestAnimationFrame(draw);
  }
  function startHold(e,el,act,hold){
    pointer={kind:'press',id:e.pointerId,el,act,hold,at:performance.now(),completed:false,moved:false,x:e.clientX ?? 0,y:e.clientY ?? 0};
    if(hold==='powerHold')unlockAudio();
    watchHold();
  }
  listen(host,'pointerdown',e=>{
    if(e.button!==0 || pointer)return;
    // The desktop touch console can miss compatibility clicks after a swipe
    // or cancellation. Use the same pointer lifecycle as the physical dial.
    if(e.pointerType==='touch'){
      const key=e.target.closest(consoleLightKey);
      if(key){
        key.setPointerCapture(e.pointerId);
        pointer={kind:'key',el:key,id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
        return;
      }
    }
    const el=e.target.closest('[data-touch],[data-hold],'+rotarySelector);if(!el)return;
    el.focus({preventScroll:true});el.setPointerCapture(e.pointerId);
    if(el.dataset.hold && !dialType(el))return startHold(e,el,el.dataset.act,el.dataset.hold);
    if(dialType(el)){
      // The icon shares the dial's axes. Ignore its SVG scale so each tick
      // still spans nine CSS pixels even when the whole panel is turned.
      const matrix=el.querySelector('svg')?.getScreenCTM()?.inverse();
      const scale=matrix && Math.hypot(matrix.a,matrix.b);
      const inverse=scale?{a:matrix.a/scale,b:matrix.b/scale,c:matrix.c/scale,d:matrix.d/scale}:null;
      const rim=el.matches('.bt-rotary')?el:el.querySelector('.mobile-metal');
      const turn=beginTurn(e.clientX,e.clientY,rim?.getBoundingClientRect(),detents);
      pointer={kind:'knob',inverse:turn.detents?null:inverse,el,id:e.pointerId,x:e.clientX,y:e.clientY,
        turn,slop:turn.slop,moved:false,hold:el.dataset.hold,at:performance.now(),completed:false};
      if(el.dataset.hold){unlockAudio();watchHold();}
      return;
    }
    // Measure swipes in the LCD drawing's coordinates at every preview size.
    const inverse=el.querySelector('svg')?.getScreenCTM()?.inverse();
    const caught=stopScroll();
    const list=listScroll();
    // Resolve the press at the exact point, as the release does: browsers may
    // retarget a touch to a nearby row on a small preview.
    const target=el.ownerDocument.elementFromPoint(e.clientX,e.clientY);
    const at=target && el.contains(target)?target:e.target;
    // Touch slop in LCD pixels. At real size on a phone one LCD pixel is about
    // 0.23 mm, so a fixed 7 px slop (1.6 mm) and 12 px swipe (2.8 mm) let a
    // resting finger turn taps into drags, swipes or nothing at all. The tap
    // slop is at least 16 CSS px (about 2.5 mm) and a swipe at least 32 CSS px,
    // in LCD pixels at this preview size, capped at 16 and 32 LCD px so tiny
    // thumbnails still tell a swipe from a tap.
    const scale=inverse?Math.hypot(inverse.a,inverse.b):1;
    const slop=Math.min(16,Math.max(7,16*scale)), swipe=Math.min(32,Math.max(12,32*scale));
    // Only a stroke starting on the track seeks to an absolute brightness.
    const track=!caught && !model.state.screenOff && at?.closest?.('[data-slider-track]');
    const slider=track?(([x0,len])=>({row:Number(track.dataset.screenCommand.split(':')[1]),x0,len}))(track.dataset.sliderTrack.split(' ').map(Number)):null;
    pointer={kind:'touch',inverse,el,id:e.pointerId,x:e.clientX,y:e.clientY,hit:touchHit(at),page:menu(model.state)?.page,moved:false,held:false,
      caught,list:list?{layer:list.layer,start:list.layer.scroll ?? 0}:null,dragging:false,samples:[],slop,swipe,slider};
    if(caught){render();return;}
    if(isClockWheel(pointer.page) && !model.state.screenOff && inverse){
      cancelSnap();
      const col=at.closest('[data-clock-column]');
      if(col){
        const y=inverse.b*e.clientX+inverse.d*e.clientY+inverse.f;
        pointer.wheel={column:Number(col.dataset.clockColumn),y,offset:0,travel:0,layer:model.state.stack.at(-1)};
        pointer.samples.push({t:e.timeStamp,y:0});
        model.state.lastTouch=Date.now();
        indicate('tap');
        return render();
      }
      pointer.swipe=18;
    }
    if(!popupPages.has(pointer.page)||pointer.hit==='background')indicate('tap');
    pointer.face=hitRect(at);
    if(pointer.face)pressFace(pointer.face);
    const dial=hintEl.querySelector('[data-gesture=hold] circle');
    if(dial && !matchMedia('(prefers-reduced-motion: reduce)').matches){
      pointer.holdCue=dial.animate([{strokeDasharray:'0 57',strokeWidth:3},{strokeDasharray:'57 57',strokeWidth:3}],
        {duration:touchHoldMs,easing:'linear'});
    }
    if(deckOf(model.state)){
      maintainDeck(Date.now());
      const key=at?.closest('[data-screen-command]')?.dataset.screenCommand;
      if(['less','more','prev','next'].includes(key)){
        pointer.deckKey=key;
        pointer.deckOverlay=model.state.overlay;
        render();
      }
      return;
    }
    if(isClockWheel(pointer.page)||['settings','bluetooth','about','clockSettings'].includes(pointer.page))return;
    holdTimer=setTimeout(()=>{
      if(!pointer || pointer.moved || pointer.kind!=='touch')return;
      pointer.held=true;
      indicate(null);
      pressFace(null);
      dispatch('gesture','hold');
    },touchHoldMs);
  });
  function slide(e){
    const svg=pointer.el.querySelector('svg'), m=svg?.getScreenCTM();
    if(!m)return;
    const x=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse()).x;
    dispatch('slider',{row:pointer.row,ratio:(x-pointer.x0)/Math.max(1,pointer.len-1)});
  }
  listen(host,'pointermove',e=>{
    if(!pointer || pointer.id!==e.pointerId || pointer.kind==='press')return;
    if(pointer.kind==='slider')return slide(e);
    const [dx,dy]=delta(pointer,e);
    if(pointer.wheel)return rollClock(pointer,dx,dy,e);
    if(!pointer.moved && Math.max(Math.abs(dx),Math.abs(dy))>(pointer.slop ?? 7)){
      pointer.moved=true;
      pointer.holdCue?.cancel();
      clearTimeout(holdTimer);
      pressFace(null);
      if(pointer.deckKey)render();
    }
    if(pointer.kind==='touch' && pointer.moved && !pointer.held)indicate(swipeDirection(pointer,dx,dy));
    if(pointer.kind==='touch' && pointer.slider && pointer.moved && Math.abs(dx)>Math.abs(dy)){
      pointer={...pointer.slider,kind:'slider',el:pointer.el,id:pointer.id};return slide(e);
    }
    if(pointer.kind==='touch' && pointer.list && !pointer.held){
      if(!pointer.dragging && pointer.moved && Math.abs(dy)>=Math.abs(dx))pointer.dragging=true;
      const list=listScroll();
      if(pointer.dragging && list && list.layer===pointer.list.layer){
        model.scrollList(rubber(pointer.list.start-dy,list.geo.max),true);
        pointer.samples.push({t:performance.now(),y:dy});
        if(pointer.samples.length>12)pointer.samples.shift();
        render();
      }
    }
    if(pointer.kind==='knob' && pointer.moved && !pointer.completed){
      const ticks=moveTurn(pointer.turn,dx,dy);
      if(ticks){const type=dialType(pointer.el);dispatch(type,ticks*step[type]);}
    }
  });
  listen(host,'pointerup',e=>{
    if(!pointer || pointer.id!==e.pointerId)return;
    if(pointer.kind==='slider'){slide(e);return stopPointer();}
    const p=pointer,[dx,dy]=delta(p,e);
    if(p.wheel){rollClock(p,dx,dy,e,true);return stopPointer();}
    if(p.kind==='key' && !p.moved && p.el.contains(document.elementFromPoint(e.clientX,e.clientY)))dispatch(p.el.dataset.act);
    if(p.kind==='press' && !p.completed)dispatch(p.act);
    if(p.kind==='knob' && !p.moved && !p.completed)dispatch(dialAction(p.el));
    if(p.kind==='touch' && p.dragging){stopPointer();fling(p);return;}
    if(p.kind==='touch' && p.slider && !p.moved && !p.held){pointer={...p.slider,kind:'slider',el:p.el,id:p.id};slide(e);return stopPointer();}
    if(p.kind==='touch' && !p.held && !p.caught){
      const x=Math.abs(dx),y=Math.abs(dy);
      // A swipe needs its own distance and a clear direction (1.4 : 1).
      if(Math.max(x,y)>=(p.swipe ?? 12)){
        const direction=swipeDirection(p,dx,dy);
        if(direction && (x>y || !p.page || p.page==='settings' || p.page==='photoView' || pagedGrids.has(p.page)))dispatch('gesture',direction);
      }else if(!p.moved && Math.max(x,y)<=(p.slop ?? 7))tapScreen(p,e);
    }
    stopPointer();
  });
  function tapScreen(press,event){
    // Pointer capture retargets pointerup to the screen, even when released off the row.
    const released=press.el.ownerDocument.elementFromPoint(event.clientX,event.clientY);
    if(!released || !press.el.contains(released))return;
    if(model.state.screenOff)return dispatch('gesture','tap');
    const page=menu(model.state)?.page;
    if(page!==press.page || touchHit(released)!==press.hit)return;
    if(typeof press.hit==='number')return dispatch('select',press.hit);
    if(press.hit.startsWith('command/'))return dispatch('command',press.hit.slice(8));
    // A tap outside a popup closes it.
    if(press.hit==='sheet')return;
    if(press.hit==='back' || page==='quick' || popupPages.has(page))return dispatch('gesture','back');
    // A tap on a single photo shows or hides its icon sheet.
    if(page==='photoView')return dispatch('gesture','tap');
    if(!page)dispatch('gesture','tap');
  }
  for(const event of ['pointercancel','lostpointercapture'])listen(host,event,e=>{if(pointer?.id===e.pointerId)stopPointer();});
  listen(window,'blur',stopPointer);
  listen(host,'wheel',e=>{
    const el=e.target.closest('[data-touch],'+rotarySelector);
    if(!el || !e.deltaY || (el.dataset.touch==='zoom' && (e.shiftKey || e.ctrlKey || Math.abs(e.deltaX)>Math.abs(e.deltaY))))return;e.preventDefault();
    const type=dialType(el);
    if(type)dispatch(type,(e.deltaY<0?1:-1)*step[type]);
    else if(isClockWheel(menu(model.state)?.page) && !model.state.screenOff){
      const col=e.target.closest('[data-clock-column]');
      if(!col || pointer || e.timeStamp-lastWheelAt<80)return;
      lastWheelAt=e.timeStamp;
      settleClock(Number(col.dataset.clockColumn),Math.sign(e.deltaY));
    }
    else dispatch('gesture',e.deltaY>0?'up':'down');
  },{passive:false});
  listen(host,'click',e=>{
    const btn=e.target.closest('button');if(!btn)return;
    if(btn.matches(consoleLightKey) && e.detail>0 && (e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents))return;
    if(btn.dataset.moduleKey)return dispatch('module',btn.dataset.moduleKey);
    if(btn.dataset.dial)return dispatch(btn.dataset.dial,Number(btn.dataset.step)*step[btn.dataset.dial]);
    if(btn.hasAttribute('data-external-playback'))return dispatch('externalPlayback',!model.state.playing);
    if(btn.hasAttribute('data-pair-phone'))return dispatch('pair');
    if(btn.hasAttribute('data-app-wake')){
      const s=model.state;if(s.powerOnTimer.enabled)return dispatch('app',{powerOnTimer:{enabled:false}});
      const next=new Date(s.now+s.offsetMs+60000);
      return dispatch('app',{powerOnTimer:{enabled:true,hour:next.getHours(),minute:next.getMinutes(),days:[0,1,2,3,4,5,6]}});
    }
    if(dialType(btn)){if(e.detail===0)dispatch(dialAction(btn));return;}
    if(!btn.dataset.act)return;
    if(btn.dataset.hold){if(e.detail===0)dispatch(btn.dataset.act);return;}
    dispatch(btn.dataset.act);
  });
  listen(host,'change',e=>{
    if(e.target.matches('[data-lcd-mode],[data-lcd-length],[data-lcd-adjust]'))announce('hardware.screen','横向显示区');
    if(e.target.matches('[data-region]'))dispatch('region',e.target.value);
    if(e.target.matches('[data-scenario]'))dispatch('scenario',e.target.value);
    if(e.target.matches('[data-lcd-theme]')){dispatch('theme',e.target.value);try{localStorage.setItem(themeKey,model.state.lcdTheme);}catch{}}
  });
  listen(host,'keydown',e=>{
    if(e.target.matches('select,input,textarea,[data-lcd-scroll]') || e.target.closest('.bt-preview-tools,.bt-calibration') || e.ctrlKey||e.metaKey||e.altKey)return;
    const holdKey=e.target.closest('[data-hold]');
    if((e.code==='Space'||e.code==='Enter') && holdKey){
      e.preventDefault();if(!e.repeat && !pointer)startHold({},holdKey,dialAction(holdKey),holdKey.dataset.hold);return;
    }
    if(e.target.closest('button') && ['Space','Enter'].includes(e.code))return;
    const knob=dialType(e.target.closest(rotarySelector));
    if(knob && ['ArrowUp','ArrowDown','ArrowRight','ArrowLeft'].includes(e.key)){
      e.preventDefault();dispatch(knob,(['ArrowUp','ArrowRight'].includes(e.key)?1:-1)*step[knob]);return;
    }
    const gestures={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',Enter:'tap',Escape:'back'};
    if(gestures[e.key]){e.preventDefault();dispatch('gesture',gestures[e.key]);return;}
    const key=e.key.toLowerCase();
    if(key==='+'||key==='='||key==='-'){e.preventDefault();dispatch('volume',(key==='-'?-1:1)*step.volume);}
    if(key==='['||key===']'){e.preventDefault();dispatch('light',(key==='['?-1:1)*step.light);}
    if(!e.repeat && ['m','l','e','s'].includes(key)){e.preventDefault();dispatch({m:'volumePress',l:'lightPress',e:'eq',s:'source'}[key]);}
    if(key==='p'){e.preventDefault();if(!e.repeat && !pointer)startHold({},host,null,'powerHold');}
  });
  listen(host,'keyup',e=>{
    if(pointer?.kind==='press' && pointer.id===undefined && ['KeyP','Space','Enter'].includes(e.code)){
      e.preventDefault();if(!pointer.completed && pointer.act)dispatch(pointer.act);stopPointer();
    }
  });
  listen(window,'bartoo:ui-language',()=>{localizeControls();lastSvg='';render();});
  const pixelStudio=options.wireframe?null:mountPixelStudio(host,model,render,controller.signal);
  // Same-page adapter for App delivery. No device discovery or background polling.
  if(!options.wireframe){
    listen(host,'bartoo:pixel-recommendations',e=>{
      if(Array.isArray(e.detail)){
        model.dispatch('app',{pixelRecommendations:e.detail});
        render();
      }
    });
    listen(host,'bartoo:pixel-spectrum',e=>{
      // Let the normal display clock consume samples without interrupting gestures.
      if(e.detail===null||Array.isArray(e.detail))model.dispatch('app',{pixelSpectrum:e.detail});
    });
  }
  render();
  // Animated content (pixel works at 125 ms a frame, lyric effects), also
  // under a manage sheet, ticks at
  // 100 ms; other pages at 220 ms. Unchanged frames are skipped by render().
  let lastTick=0;
  function isAnimatingMenu(s,now){
    return !!deckOf(s)||feedbackActive(s,now);
  }
  // Animate whole-page travel at display cadence, then sample the pulse and
  // ongoing EQ / lamp previews. A static page needs no continuous redraws.
  function bootLoop(){
    bootFrame=0;
    if(destroyed || !active)return;
    const now=Date.now(),s=model.state,deck=deckOf(s);
    if(deck)maintainDeck(now);
    const age=now-(deck?s.overlay.at:s.stack.at(-1)?.switchAt ?? -1000);
    const live=deck==='eq'||(deck==='light'&&s.knobTarget==='dynamic');
    if(!booting(s)&&!photoMoving(s,now)&&!isAnimatingMenu(s,now)){
      if(s.photoShift||s.bootAt!==null){model.tick(now);render();}
      return;
    }
    const delay=deck?(age<270?15:age<620||live?42:180):32;
    if(now-lastBoot>=delay||deck&&now>=s.overlay.until){
      lastBoot=now;model.tick(now);render();
    }
    if(!bootFrame)bootFrame=requestAnimationFrame(bootLoop);
  }
  const timer=setInterval(()=>{
    const now=Date.now(),s=model.state,top=s.stack.at(-1)?.page;
    if(active&&(booting(s)||photoMoving(s,now)||isAnimatingMenu(s,now))){
      if(!bootFrame)bootFrame=requestAnimationFrame(bootLoop);
      return;
    }
    const live=(!top||sheetPages.has(top))&&(s.module==='pixel'||s.module==='lyrics');
    if(!live&&now-lastTick<220)return;
    lastTick=now;model.tick(now);render();
  },100);
  function restartOnboarding(){
    if(!options.wireframe)return;
    stopPointer();dispatch('scenario','first-boot');
  }
  function jumpTo(key){
    if(!options.wireframe || !moduleKeys(model.state).includes(key))return;
    if(!model.state.setupComplete)model.dispatch('select',0);
    if(model.state.standby){model.dispatch('powerHold');model.state.bootAt=null;}
    if(model.state.screenOff)model.dispatch('gesture','tap');
    dispatch('module',key);
  }
  function setActive(visible){
    if(active===visible)return;
    active=visible;
    if(active){lampKey='';render();}else stopPointer();
  }
  function cancelGesture(){
    if(pointer)stopPointer();
  }
  return {getState:()=>model.getState(),dispatch,jumpTo,restartOnboarding,setActive,cancelGesture,destroy(){destroyed=true;cancelSnap();controller.abort();clearInterval(timer);clearTimeout(lampTimer);clearTimeout(holdTimer);cancelAnimationFrame(powerFrame);cancelAnimationFrame(bootFrame);if(audioCtx)void audioCtx.close().catch(()=>{});root.replaceChildren();}};
}

