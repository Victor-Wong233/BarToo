import frontPanelSvg from './front-panel.svg?raw'
import { ui, word, getUiLocale, translateShell } from '../shell-i18n.js';
import { animate } from 'motion';
import { playBootSound } from './boot-sound.js';
// The boot sound as a file (rendered from boot-sound.js by scripts/render-boot-sound.mjs).
const bootSoundUrl=new URL('./audio/boot-sound.wav', import.meta.url).href;
import { DeviceModel, canControlPlayback, lampColor, dialRatio, externalPlaybackAction, listGeometry, menu, moduleKeys, popupPages, sheetPages, modules, regions, scenarios, settingsFeature, sourceName, booting, photoMoving, lightLooks } from './model.js';
import { screenLabel, screenMarkup } from './screen.js';
import './photo-assets.js';
import { lcdToolsMarkup, lcdViewportMarkup, mountLcdPreview } from './lcd-preview.js';

const icons={
  previous:'<path d="M4 5v14m14-14L7 12l11 7z"/>',
  next:'<path d="M20 5v14M6 5l11 7-11 7z"/>',
  power:'<path d="M12 2v10m-5-7a8 8 0 1 0 10 0"/>',
  mute:'<path d="M3 9h4l5-4v14l-5-4H3zm13 0q3 3 0 6m3-9q6 6 0 12"/>',
  lamp:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2m0-14-2 2M7 17l-2 2"/>',
  // The round vermilion key: a pixel capital M, for Mode (Victor, 2026-12-14).
  source:'<path fill="currentColor" stroke="none" d="M4.5 4.5h3v3h-3zM16.5 4.5h3v3h-3zM4.5 7.5h6v3h-6zM13.5 7.5h6v3h-6zM4.5 10.5h3v3h-3zM10.5 10.5h3v3h-3zM16.5 10.5h3v3h-3zM4.5 13.5h3v3h-3zM16.5 13.5h3v3h-3zM4.5 16.5h3v3h-3zM16.5 16.5h3v3h-3z"/>',
  eq:'<path d="M6 4v16M12 4v16M18 4v16"/><path d="M4 9h4m2 6h4m2-8h4"/>',
  volumePress:'<path d="M5 5v14l8-7zM15 5v14m4-14v14"/>',
  lightPress:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>'
};
export const hardwareIcon=id=>'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[id]+'</svg>';
const icon=hardwareIcon;
const hwTitles={previous:'@上一首',next:'@下一首',source:'sourceToggle',eq:'eqKey',volumePress:'muteToggle',lightPress:'lampToggle'};
// 1.5 controls: the VOL knob plays / pauses on a press and powers on or to
// standby on a hold; the LIGHT knob's press picks what it sets; the four keys
// are previous, next, EQ and source (hold: drop Bluetooth). No power key.
const holds={volumePress:'powerHold',source:'sourceHold'};
const idForModule=k=>'module.'+(k==='photo'?'photos':k);
const hwId={previous:'previous',next:'next',source:'source',sourceHold:'source',eq:'eq',powerHold:'power',volume:'volume',volumePress:'volume',mute:'volume',light:'light',lightPress:'light',lamp:'light'};
const moduleActions={
  clock:['快捷操作'], photo:['照片','切换相簿'], pixel:['快捷操作'],
  lyrics:['歌词效果'], settings:[]
};
function touchHint(s) {
  if(s.standby || s.screenOff)return '';
  if(!s.setupComplete)return ui('swipeHint');
  if(menu(s) && menu(s).page!=='settings')return ui('menuHint');
  const [tap,hold]=moduleActions[s.module];
  return [ui('swipeHint'), tap && ui('tap')+' · '+word(tap), hold && ui('hold')+' · '+word(hold)].filter(Boolean).join('  |  ');
}

export function hardwareButton(action, live=false){
  const key=hwTitles[action];
  const code={source:'SRC',eq:'EQ'}[action];
  const label=live ? (action==='source'?icon('source'):code ?? icon(action)) : icon(action)+'<span data-ui="'+key+'">'+ui(key)+'</span>';
  const prefix = live && code ? ' data-ui-aria-prefix="'+code+'"' : '';
  const hold = holds[action] ? ' data-hold="'+holds[action]+'"' : '';
  return '<button type="button"'+prefix+hold+' data-act="'+action+'" data-ui-title="'+key+'" data-ui-aria="'+key+'" aria-label="'+ui(key)+'">'+label+'</button>';
}
function knob(type, action) {
  return '<button type="button" class="bt-knob-row" data-ui-aria-prefix="'+(type==='volume'?'VOL':'LIGHT')+'" data-knob="'+type+'" data-act="'+action+'"'+(holds[action]?' data-hold="'+holds[action]+'"':'')+' data-ui-title="dialHint" data-ui-aria="'+hwTitles[action]+'"><i aria-hidden="true"></i></button>'
}
function slider(type,title,code,action){
  return '<div class="bt-dial-line"><span class="bt-control-icon">'+icon(action)+'</span><div class="bt-control-name"><b data-ui="@'+title+'"></b><small>'+code+'</small></div><div class="bt-stepper"><button data-dial="'+type+'" data-step="-1" title="−" aria-label="− '+word(title)+'">−</button><output data-val="'+type+'"></output><button data-dial="'+type+'" data-step="1" title="+" aria-label="+ '+word(title)+'">＋</button></div>'+hardwareButton(action)+'</div>';
}
// Spatial model for motion: modules sit side by side, same-level content is
// stacked vertically, sub pages push in from the right, and popups fade in
// over the content they belong to.
function motionKey(s){
  const m=menu(s);
  return {dark:s.screenOff||s.standby,module:s.module,depth:s.stack.length,page:m?.page,group:s.settingsGroup,
    content:[s.clockFace,s.photoIndex,s.work[s.category],s.lyricTheme,s.stack.at(-1)?.index,m?.page==='browseAlbums'||m?.page==='pixelBorder'?Math.floor(m.cursor/4):''].join('/'),
    keys:moduleKeys(s)};
}
function motionKind(a,b,type,value){
  if(type==='slider')return null; // the thumb follows the finger without a page transition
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
  if(a.group!==b.group)return type==='gesture'&&(value==='up'||value==='down')?value:b.group>a.group?'up':'down';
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
function animateMini(svg,kind){
  if(!svg?.animate || matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
  svg.animate([{opacity:kind==='fade'?.5:.3},{opacity:1}],{duration:kind==='fade'?140:240,easing:'cubic-bezier(.22,1,.36,1)'});
}
function hitRect(target){
  const el=target?.closest?.('[data-screen-command],[data-action-row],[data-screen-back]');
  const r=el?.querySelector(':scope > rect');
  if(!r)return null;
  // A marked key (data-press="key") lights up as a whole while pressed.
  const key=el.dataset.press==='key';
  return {x:+r.getAttribute('x'),y:+r.getAttribute('y'),w:+r.getAttribute('width'),h:+r.getAttribute('height'),key,r:Number(el.dataset.pressR ?? 8)};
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
  return '<label><span data-ui="profile"></span> <select data-region>'+options(regions)+'</select></label><label><span data-ui="scenario"></span> <select data-scenario>'+options(scenarioOptions)+'</select></label><label><span data-ui="lcdTheme"></span> <select data-lcd-theme>'+themes+'</select></label><div class="bt-source-transport" role="group" data-ui-aria="external"><span data-ui="external"></span><button type="button" data-external-playback></button><button type="button" data-pair-phone></button><button type="button" data-app-wake></button></div>';
}
function template(rules){
  return '<section class="bt-device" data-testid="device" tabindex="0" data-ui-aria="studio">'+
    '<div class="bt-labs"><section class="bt-card"><header><h2 data-ui="screen"></h2><span data-screen-geometry></span></header><p class="bt-module-notice" role="status" hidden></p><div class="bt-modules" role="group" data-ui-aria="map"></div>'+lcdToolsMarkup+'<div class="bt-touch-lab">'+lcdViewportMarkup+'</div><p class="bt-hint" data-touch-hint></p></section>'+
    '<section class="bt-card"><header><h2 data-ui="hardware"></h2></header>'+slider('volume','音量','VOL','volumePress')+slider('light','灯带亮度','LIGHT','lightPress')+'<div class="bt-buttons">'+frontKeys.map(x=>hardwareButton(x)).join('')+'</div><div class="bt-telemetry"><span data-status-source></span><span data-status-media></span><span data-status-lamp></span></div><p class="bt-hint"><span data-ui="dialHint"></span> <span data-ui="wheel"></span> <span data-power-hint></span></p></section></div>'+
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
    for(const b of all('[data-dial]'))b.setAttribute('aria-label',(b.dataset.step==='-1'?'−':'+')+' '+word(b.dataset.dial==='volume'?'音量':'灯带亮度'));
  }
  localizeControls();
  const miniScreen=$('[data-touch=mini]'), hitLayer=$('.bt-lcd-hit');
  const moduleBar=$('.bt-modules'), moduleNotice=$('.bt-module-notice');
  const step={volume:rules.model?.volumeStep ?? 5,light:rules.model?.lightStep ?? 5};
  const geom=rules.screen || {width:160,height:128};
  const raster=mountLcdPreview(host,geom,controller.signal,options.lcdStorageKey ?? (options.wireframe?'bartoo.wireframe.lcd-preview.v1':undefined),rules.mobileDisplays);
  const feedbackMs=rules.overlayMs ?? 1000;
  let previousFeedback=null;
  $('[data-screen-geometry]').textContent=geom.width+' × '+geom.height+' PX';
  host.style.setProperty('--bt-screen-ratio',geom.width+'/'+geom.height);
  let transition=null, transitionCount=0, miniTransition=0;
  let scrollMotion=null;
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
      bootSound?.setLevel(s.volume,s.muted);
      if(!bootFrame)bootFrame=requestAnimationFrame(bootLoop);
    }else if(bootSound && s.standby){bootSound.stop();bootSound=null;}
    if(photoMoving(s,Date.now()) && !bootFrame)bootFrame=requestAnimationFrame(bootLoop);
  }
  function render(){
    if(destroyed || !active)return;
    const s=model.state;
    followBoot(s);
    const el=$('.bt-device-state'), keys=moduleKeys(s), state=s.standby?word('待机'):s.screenOff?word('息屏'):ui('active');
    const currentMenu=menu(s);
    const hint=touchHint(s);
    const hintEl=$('[data-touch-hint]');
    hintEl.hidden=!hint;
    if(hintEl.textContent!==hint)hintEl.textContent=hint;
    host.dataset.page=currentMenu?.page || s.module;
    host.dataset.cursor=String(currentMenu?.cursor ?? '');
    host.dataset.scroll=currentMenu && currentMenu.page!=='settings'?String(Math.round(s.stack.at(-1)?.scroll ?? 0)):'';
    host.dataset.scrolling=scrollMotion?'true':'false';
    for(const field of ['module','volume','source','playing','standby','screenOff','muted','lightOn','light','region','locale','faceId','clockFace','setupComplete'])host.dataset[field]=s[field];
    el.textContent=state;
    const notice=s.standby?ui('standbyNotice'):s.screenOff?ui('wake'):!s.setupComplete?ui('onboard'):'';
    if(moduleNotice.textContent!==notice)moduleNotice.textContent=notice;
    moduleNotice.hidden=!notice;
    if(moduleBar)moduleBar.hidden=Boolean(notice);
    const sig=getUiLocale()+'/'+keys.join('/');
    if(moduleBar && sig!==lastModules){
      moduleBar.innerHTML=keys.map(k=>'<button data-module-key="'+k+'">'+word(modules[k])+'</button>').join('');lastModules=sig;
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
    for(const type of ['volume','light']){
      // LIGHT shows what the knob sets now: strip, screen brightness or effect.
      const value=type==='light'&&s.knobTarget==='screen'?s.displayBrightness:type==='light'&&s.knobTarget==='effect'?word(lightLooks[s.lightMode] ?? lightLooks[0]):s[type];
      const out=$('[data-val="'+type+'"]');out.textContent=typeof value==='number'?String(value).padStart(2,'0'):value;
      const k=$('[data-knob="'+type+'"]');k.style.setProperty('--bt-angle',(-132+264*dialRatio(s,s[type]))+'deg');
    }
    host.dataset.knobTarget=s.knobTarget;host.dataset.preset=s.preset;
    const color=lampColor(s), lvl=s.lightOn&&!s.standby?dialRatio(s,s.light):0;
    host.style.setProperty('--bt-lamp-color',color);host.style.setProperty('--bt-lamp-power',lvl);
    host.style.setProperty('--bt-lamp-speed',(4.4-s.lightSpeed*.8)+'s');host.dataset.lightMode=s.lightMode;
    host.style.setProperty('--bt-lcd-intensity',String(s.screenOff||s.standby?1:Math.max(.08,s.displayBrightness/100)));
    const progress=pointer?.hold==='powerHold' && !pointer.completed && !pointer.moved && !s.standby ? Math.min(1,(performance.now()-pointer.at)/(rules.powerHoldMs ?? 1000)):null;
    const svg=screenMarkup(s,progress,{sketch:options.wireframe===true});
    const svgChanged=svg!==lastSvg;
    if(svgChanged){
      if(miniScreen)miniScreen.innerHTML=svg;
      hitLayer.innerHTML=svg;lastSvg=svg;
      const visible=Array.from(hitLayer.querySelectorAll('desc'),item=>item.textContent).filter(Boolean).join('，');
      for(const screen of all('[data-touch]'))screen.setAttribute('aria-label',ui('screen')+' · '+(visible || state));
    }
    raster.update(hitLayer.firstElementChild,{feedbackUntil:s.overlay?.until,feedbackMs,transition});
    if(svgChanged && transition && transition.id!==miniTransition){
      miniTransition=transition.id;
      animateMini(miniScreen?.firstElementChild,transition.kind);
    }
    if(s.overlay && (svgChanged || s.overlay!==previousFeedback)){
      // Keep both LCD views on the same deadline even when their content redraws.
      const elapsed=Math.max(0,feedbackMs-(s.overlay.until-Math.max(s.now,Date.now())));
      for(const layer of all('[data-feedback-overlay]')){
        for(const running of layer.getAnimations())running.cancel();
        layer.animate([{opacity:1,offset:0},{opacity:1,offset:0.75},{opacity:0,offset:1}],
          {duration:feedbackMs,delay:-elapsed,fill:'both'});
      }
    }
    previousFeedback=s.overlay;
    $('.bt-lcd-caption').textContent=screenLabel({...s,locale:getUiLocale()});
    $('[data-status-source]').textContent=word(sourceName(s));
    $('[data-status-media]').textContent=s.standby?ui('audioOff'):s.muted?word('已静音'):s.playing?ui('playing'):ui('paused');
    $('[data-status-lamp]').textContent=!s.standby&&s.lightOn?word('灯带')+' '+Math.round(dialRatio(s,s.light)*100)+'%':ui('lampOff');
    const eventSig=[s.btConnected,s.usbReady,s.standby,s.screenOff,s.module,s.volume,s.light,s.muted,s.lightOn,s.source,s.playing,s.region,s.scenario,s.overlay?.text,s.photoIndex,currentMenu?.page,currentMenu?.cursor,s.event,s.locale,s.faceId,s.setupComplete,s.work[s.category],s.lyricTheme].join('|');
    if(eventSig!==lastSignal){lastSignal=eventSig;options.onChange?.(model.getState());}
  }
  function audition(s){
    if(s.muted || !s.volume || s.standby)return;
    try{
      const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
      audioCtx??=new Audio();void audioCtx.resume().catch(()=>{});
      const t=audioCtx.currentTime, amp=audioCtx.createGain(), osc=audioCtx.createOscillator();
      osc.type=['sine','triangle','sine','square','sawtooth'][s.preset] || 'sine';
      osc.frequency.setValueAtTime(220,t);osc.frequency.setValueAtTime(329.63,t+.11);
      amp.gain.setValueAtTime(.001,t);amp.gain.linearRampToValueAtTime(.05*s.volume/100,t+.018);amp.gain.exponentialRampToValueAtTime(.001,t+.32);
      osc.connect(amp).connect(audioCtx.destination);osc.start(t);osc.stop(t+.33);osc.onended=()=>{osc.disconnect();amp.disconnect();};
    }catch{/* Web Audio may be unavailable on the current host. */}
  }
  function dispatch(type,value) {
    if(destroyed)return model.getState();
    const prior=model.state, was=menu(prior), wasDark=prior.screenOff;
    if(type!=='tick')model.tick(Date.now());
    if(type!=='tick')stopScroll();
    const before=motionKey(model.state), beforeLayer=model.state.stack.at(-1), beforeScroll=beforeLayer?.scroll ?? 0;
    model.dispatch(type,value);
    const s=model.state;
    const afterLayer=s.stack.at(-1);
    if(type!=='tick' && afterLayer && afterLayer===beforeLayer && (afterLayer.scroll ?? 0)!==beforeScroll){
      const target=afterLayer.scroll;glide(beforeScroll,target);
    }
    if(type!=='tick'){
      const kind=motionKind(before,motionKey(s),type,value);
      if(kind)transition={kind,id:++transitionCount};
    }
    if(!wasDark && was?.page==='preset' && (type==='select'||(type==='gesture'&&value==='tap')))audition(s);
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
    render();return model.getState();
  }
  // Scrolling the top list: drags write the offset directly, releases and
  // focus moves hand it to a spring that starts at the finger's velocity.
  function listScroll(){
    const s=model.state, m=menu(s), layer=s.stack.at(-1);
    if(!m || !layer || m.page==='settings' || s.screenOff || s.standby)return null;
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
  function stopPointer(){
    const p=pointer;pointer=null;
    raster.setPress?.(null);
    if(p?.el && p.id!==undefined && p.el.hasPointerCapture?.(p.id))p.el.releasePointerCapture(p.id);
    clearTimeout(holdTimer);cancelAnimationFrame(powerFrame);render();
  }
  function delta(p,e){
    const x=e.clientX-p.x,y=e.clientY-p.y,m=p.inverse;
    return m?[m.a*x+m.c*y,m.b*x+m.d*y]:[x,y];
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
    const el=e.target.closest('[data-touch],[data-knob],[data-hold]');if(!el)return;
    el.focus({preventScroll:true});el.setPointerCapture(e.pointerId);
    if(el.dataset.hold && !el.dataset.knob)return startHold(e,el,el.dataset.act,el.dataset.hold);
    if(el.dataset.knob){
      // The icon shares the dial's axes. Ignore its SVG scale so each tick
      // still spans nine CSS pixels even when the whole panel is turned.
      const matrix=el.querySelector('svg')?.getScreenCTM()?.inverse();
      const scale=matrix && Math.hypot(matrix.a,matrix.b);
      const inverse=scale?{a:matrix.a/scale,b:matrix.b/scale,c:matrix.c/scale,d:matrix.d/scale}:null;
      pointer={kind:'knob',inverse,el,id:e.pointerId,x:e.clientX,y:e.clientY,ticks:0,moved:false,hold:el.dataset.hold,at:performance.now(),completed:false};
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
    // Settings sliders follow the finger once it moves sideways; a vertical
    // move is a group swipe, and a tap jumps the thumb to the finger.
    const track=!caught && !model.state.screenOff && at?.closest?.('[data-slider-track]');
    const slider=track?(([x0,len])=>({row:Number(track.dataset.screenCommand.split(':')[1]),x0,len}))(track.dataset.sliderTrack.split(' ').map(Number)):null;
    pointer={kind:'touch',inverse,el,id:e.pointerId,x:e.clientX,y:e.clientY,hit:touchHit(at),page:menu(model.state)?.page,moved:false,held:false,
      caught,list:list?{layer:list.layer,start:list.layer.scroll ?? 0}:null,dragging:false,samples:[],slop,swipe,slider};
    if(caught){render();return;}
    const pressed=hitRect(at);
    if(pressed)raster.setPress?.(pressed);
    holdTimer=setTimeout(()=>{if(!pointer || pointer.moved || pointer.kind!=='touch')return;pointer.held=true;dispatch('gesture','hold');},620);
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
    if(Math.max(Math.abs(dx),Math.abs(dy))>(pointer.slop ?? 7)){pointer.moved=true;clearTimeout(holdTimer);raster.setPress?.(null);}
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
    if(pointer.kind==='knob'){
      const ticks=Math.trunc((Math.abs(dy)>=Math.abs(dx)?-dy:dx)/9);
      if(ticks!==pointer.ticks){dispatch(pointer.el.dataset.knob,(ticks-pointer.ticks)*step[pointer.el.dataset.knob]);pointer.ticks=ticks;}
    }
  });
  listen(host,'pointerup',e=>{
    if(!pointer || pointer.id!==e.pointerId)return;
    if(pointer.kind==='slider')return stopPointer();
    const p=pointer,[dx,dy]=delta(p,e);
    if(p.kind==='press' && !p.completed)dispatch(p.act);
    if(p.kind==='knob' && !p.moved && !p.completed)dispatch(p.el.dataset.act);
    if(p.kind==='touch' && p.dragging){stopPointer();fling(p);return;}
    if(p.kind==='touch' && p.slider && !p.moved && !p.held){pointer={...p.slider,kind:'slider',el:p.el,id:p.id};slide(e);return stopPointer();}
    if(p.kind==='touch' && !p.held && !p.caught){
      const x=Math.abs(dx),y=Math.abs(dy);
      // A swipe needs its own distance and a clear direction (1.4 : 1).
      if(Math.max(x,y)>=(p.swipe ?? 12)){
        if(x>=y*1.4)dispatch('gesture',dx<0?'left':'right');
        else if(y>=x*1.4 && (!p.page || p.page==='settings' || p.page==='photoView' || p.page==='browseAlbums' || p.page==='pixelBorder'))dispatch('gesture',dy<0?'up':'down');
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
    const el=e.target.closest('[data-knob],[data-touch]');
    if(!el || !e.deltaY || (el.dataset.touch==='zoom' && (e.shiftKey || e.ctrlKey || Math.abs(e.deltaX)>Math.abs(e.deltaY))))return;e.preventDefault();
    if(el.dataset.knob)dispatch(el.dataset.knob,(e.deltaY<0?1:-1)*step[el.dataset.knob]);
    else dispatch('gesture',e.deltaY>0?'up':'down');
  },{passive:false});
  listen(host,'click',e=>{
    const btn=e.target.closest('button');if(!btn)return;
    if(btn.dataset.moduleKey)return dispatch('module',btn.dataset.moduleKey);
    if(btn.dataset.dial)return dispatch(btn.dataset.dial,Number(btn.dataset.step)*step[btn.dataset.dial]);
    if(btn.hasAttribute('data-external-playback'))return dispatch('externalPlayback',!model.state.playing);
    if(btn.hasAttribute('data-pair-phone'))return dispatch('pair');
    if(btn.hasAttribute('data-app-wake')){
      const s=model.state;if(s.powerOnTimer.enabled)return dispatch('app',{powerOnTimer:{enabled:false}});
      const next=new Date(s.now+s.offsetMs+60000);
      return dispatch('app',{powerOnTimer:{enabled:true,hour:next.getHours(),minute:next.getMinutes(),days:[0,1,2,3,4,5,6]}});
    }
    if(!btn.dataset.act)return;
    if(btn.dataset.knob || btn.dataset.hold){if(e.detail===0)dispatch(btn.dataset.act);return;}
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
      e.preventDefault();if(!e.repeat && !pointer)startHold({},holdKey,holdKey.dataset.act,holdKey.dataset.hold);return;
    }
    if(e.target.closest('button') && ['Space','Enter'].includes(e.code))return;
    const knob=e.target.closest('[data-knob]')?.dataset.knob;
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
  render();
  // Animated content (pixel works at 125 ms a frame, lyric effects), also
  // under a manage sheet, ticks at
  // 100 ms; other pages at 220 ms. Unchanged frames are skipped by render().
  let lastTick=0;
  // The boot animation and photo slideshow themes run at about 30 fps.
  function bootLoop(){
    bootFrame=0;
    if(destroyed)return;
    const now=Date.now();
    if(!(booting(model.state) || photoMoving(model.state,now))){if(model.state.photoShift){model.tick(now);render();}return;}
    if(now-lastBoot>=32){lastBoot=now;model.tick(now);render();}
    bootFrame=requestAnimationFrame(bootLoop);
  }
  const timer=setInterval(()=>{
    if(booting(model.state) || photoMoving(model.state,Date.now())){if(!bootFrame)bootFrame=requestAnimationFrame(bootLoop);return;}
    const s=model.state, top=s.stack.at(-1)?.page, live=((!top || sheetPages.has(top)) && (s.module==='pixel' || s.module==='lyrics')) || (s.overlay?.kind==='eq' && s.now<s.overlay.until);
    const now=Date.now();if(!live && now-lastTick<220)return;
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
    if(active)render();else stopPointer();
  }
  function cancelGesture(){
    if(pointer)stopPointer();
  }
  return {getState:()=>model.getState(),dispatch,jumpTo,restartOnboarding,setActive,cancelGesture,destroy(){destroyed=true;controller.abort();clearInterval(timer);clearTimeout(holdTimer);cancelAnimationFrame(powerFrame);cancelAnimationFrame(bootFrame);if(audioCtx)void audioCtx.close().catch(()=>{});root.replaceChildren();}};
}

