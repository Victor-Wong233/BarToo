// Simulator fixtures are local examples. All public actions represent either a device
// input, a clock tick, or a test-bench input such as region or transport status.
export const modules = { clock: '表盘', photo: '照片', pixel: '像素', lyrics: '歌词', settings: '设置' };
export const regions = {'lyrics-enabled':'含歌词',basic:'基础'};
export const scenarios = {desk:'桌面播放', bluetooth:'蓝牙待连接', empty:'空内容 / 无会话', night:'夜间息屏', 'no-metadata':'有会话 / 无曲名歌词','first-boot':'首次开机'};
const demoFaces = [{id:'digital',title:'大字横排'},{id:'stacked',title:'上下分列'},{id:'analog',title:'模拟指针'},{id:'calendar',title:'日期日历'},{id:'seconds',title:'秒进度'},{id:'status',title:'时间与状态'}];
export const faces = demoFaces.map(f=>f.title);
export const faceList = s => s.rules?.watchfaces ?? demoFaces;
export const localeList = s => s.rules?.locales ?? [{id:'en',label:'English'},{id:'zh-Hans',label:'简体中文'},{id:'ja',label:'日本語'}];
export const photoSpeeds=[3000,5000,10000,15000,30000,60000];
export const pixelDurations=[0,3000,5000,10000,15000,30000,60000];
export const gridPages=new Set(['photoGrid']);
// List pages scroll continuously under the finger; rows are one 32 px target tall.
export const defaultLayout={headerHeight:32,backWidth:36,actionWidth:36,contentX:4,contentY:32,rowHeight:32,rowGap:0,gridRowHeight:44,gridCellWidth:75,gridColumnGap:2};
export const layoutOf=s=>({...defaultLayout,...s.rules?.wireframeLayout});
/** Scroll geometry of one list page, in native LCD pixels. */
export function listGeometry(s,page,count) {
  const g=layoutOf(s), grid=gridPages.has(page), columns=grid?2:1;
  const row=grid?g.gridRowHeight:g.rowHeight, pitch=row+(grid?g.gridColumnGap:g.rowGap);
  const top=g.contentY, viewport=(s.rules?.screen?.height ?? 128)-top;
  const lines=Math.ceil(count/columns), content=Math.max(0,lines*pitch-(lines?pitch-row:0));
  return {grid,columns,row,pitch,top,viewport,content,max:Math.max(0,content-viewport)};
}
const moduleSettings={clock:'clockSettings',photo:'photoSettings',pixel:'pixelSettings',lyrics:'lyricSettings'};
// A tap on level one opens a local popup over the content instead of a page:
// no title, the current choice marked, a tap outside the popup closes it.
export const popupPages=new Set(['faces','photoMenu','categories','themes']);
/** Popups that carry the shared settings gear (fixed at the top right). */
export const gearPages=new Set(['faces','themes']);
const modulePicker={clock:'faces',photo:'photoMenu',pixel:'categories',lyrics:'themes'};
export const albums = ['全部照片', '家人', '旅行'];
export const albumPhotos = [[0, 1, 2, 3], [2], [0, 1, 3]];
export const categories = ['我的创作', '推荐'];
export const works = [['桌面伙伴', '蓝色行星'], ['琥珀小猫', '夜航飞船', '像素电台']];
// The prototype's planet and radio have a short two-frame loop. The other
// works are stills with a five-second dwell when "play once" is selected.
const animatedWorks=[[false,true],[false,false,true]];
export const animatedWork=(s,i=s.work[s.category])=>Boolean(animatedWorks[s.category]?.[i]);
export const workFrame=(s)=>animatedWork(s)?Math.floor(Math.max(0,s.now-s.pixelAt)/500)%2:0;
export const themes = ['深色大字', '暖调唱片', '极简双行'];
export const presets = ['Original', 'Hi-Fi', 'Outdoor', 'Retro', 'Gaming'];
export const settingGroups = ['声音', '显示', 'RGB 灯光', '连接', '时间', '定时', '系统'];
export const settingKeys = ['sound', 'display', 'rgb', 'connection', 'time', 'timer', 'system'];
export const lampColors = ['琥珀', '冰蓝', '青绿', '玫红', '白色'];
export const colorValues = ['#ffc354', '#65c5ff', '#77e8ab', '#fd78b1', '#f7f3df'];
const dayNames = ['日', '一', '二', '三', '四', '五', '六'];
const trackNames = ['夜航', '窗边', '归途'];
const clamp = (n, min=0, max=100) => Math.min(max, Math.max(min, n));
const cycle = (n, size) => size ? (n % size + size) % size : 0;
const digits = n => String(n).padStart(2, '0');
export const holdSeconds = rules => ((rules?.powerHoldMs ?? 1000)/1000).toLocaleString('zh-CN', {maximumFractionDigits:3});
export function dialRatio(s,value) {
  const low=s.rules?.model?.rangeMin ?? 0, high=s.rules?.model?.rangeMax ?? 100;
  return clamp((value-low)/Math.max(1,high-low),0,1);
}
const newTimer = (hour) => ({ enabled:false, hour, minute:0, days:[0,1,2,3,4,5,6], last:'' });
function makeState(now) {
  return {
    now, region:'lyrics-enabled', module:'clock', standby:false, screenOff:false, volume:32, muted:false,
    light:50, lightOn:true, color:0, lightMode:0, lightEffect:1, lightSpeed:2, source:'USB', btConnected:false,
    usbReady:true, playing:true, hasLyrics:true, metadataAvailable:true, pendingTrack:null, trackIndex:0, progress:0, mediaRemainder:0,
    setupComplete:true, locale:'zh-Hans',faceId:'digital',clockFace:0, temperatureUnit:'C',
    album:0, photoIndex:0, photoPaused:false, photoAt:now, browseAlbum:0,
    photoSpeedMs:null, photoTheme:0, photoOrder:0, photoReverse:false, photoClock:false, photoWeather:false,weatherC:22,
    category:0, work:[0,0], singleWork:false,pixelDuration:0,pixelBorder:0,pixelAt:now,
    lyricMixed:false,
    lyricTheme:0, empty:false, preset:0, displayBrightness:80, displayTimeout:0, lastTouch:now,
    use24:true, dateFormat:0, offsetMs:0, powerOnTimer:newTimer(8), powerOffTimer:newTimer(22),
    sleepAt:0, language:'简体中文', stack:[], settingsGroup:0, settingsCursor:0, overlay:null, powerStarted:null,
    scenario:'desk', event:'模拟器已启动'
  };
}
export function moduleKeys(s) { 
  const order=s.rules?.moduleOrder?.[s.region];
  return order ? order.map(id=>id.replace('module.','').replace('photos','photo')).filter(id=>id in modules) : Object.keys(modules).filter(k => k !== 'lyrics' || s.region === 'lyrics-enabled'); 
}
export function available(s) { return s.source === 'USB' ? s.usbReady : s.btConnected; }
export function canControlPlayback(s) {
  return s.setupComplete && !s.standby && available(s);
}
export function externalPlaybackAction(s) {
  if (!s.setupComplete) return '请先选择语言';
  if (s.standby) return '设备待机中';
  if (!available(s)) return '无可用媒体会话';
  return s.playing?'暂停音乐':'播放音乐';
}
export function sourceName(s) { return s.source === 'USB' ? 'USB 音频' : ('蓝牙 · ' + (s.btConnected ? '已连接' : '等待连接')); }
export function clockText(s) {
  const d = new Date(s.now+s.offsetMs);
  const h = d.getHours();
  return digits(s.use24?h:(h%12||12))+':'+digits(d.getMinutes());
}
const periodFormats=new Map();
export function clockPeriod(s) {
  if(s.use24)return '';
  const locale=s.locale || 'zh-Hans';
  if(!periodFormats.has(locale))periodFormats.set(locale,new Intl.DateTimeFormat(locale,{hour:'numeric',hourCycle:'h12'}));
  return periodFormats.get(locale).formatToParts(new Date(s.now+s.offsetMs)).find(part=>part.type==='dayPeriod')?.value || '';
}
export function dateText(s) {
  const d=new Date(s.now+s.offsetMs);
  if(s.dateFormat===2)return d.getFullYear()+'-'+digits(d.getMonth()+1)+'-'+digits(d.getDate());
  if(s.dateFormat===1)return digits(d.getMonth()+1)+'/'+digits(d.getDate());
  return new Intl.DateTimeFormat(s.locale || 'zh-Hans',{month:'short',day:'numeric'}).format(d);
}
export function trackName(s) { return trackNames[s.trackIndex] || ''; }
export function temperatureText(s) {
  if(s.weatherC==null)return '无天气数据';
  return (s.temperatureUnit==='F'?Math.round(s.weatherC*9/5+32)+'°F':s.weatherC+'°C');
}
export function photoCount(s) { return s.empty ? 0 : albumPhotos[s.album].length; }
export function photoOrderFor(s,album=s.album) {
  let sequence=albumPhotos[album].map((_,i)=>i);
  // A fixed shuffle keeps prototype sessions and manual picks reproducible.
  if(s.photoOrder===1 && sequence.length>2) sequence=[...sequence.filter(i=>i%2===0),...sequence.filter(i=>i%2)];
  return s.photoReverse?sequence.reverse():sequence;
}
function advancePhoto(s,step) {
  const sequence=photoOrderFor(s);
  if(!s.empty)s.photoIndex=sequence[cycle(sequence.indexOf(s.photoIndex)+step,sequence.length)];
}
export function workCount(s) { return s.empty && s.category === 0 ? 0 : works[s.category].length; }
const optionsLabel = {faces:'表盘列表', albums:'当前播放', works:'选择作品', themes:'歌词主题', quick:'快捷操作', preset:'声音预设', calibrate:'手动校时', hour:'时', minute:'分', powerOnTimer:'定时开机', powerOffTimer:'定时待机', days:'重复日', language:'语言', about:'设备信息', reset:'恢复出厂', confirmReset:'再次确认' };
const enabled = b => b ? '开启' : '关闭';
const newTitles={setupLanguage:'选择语言',clockSettings:'表盘设置',photoMenu:'照片',browseAlbums:'我的照片',photoGrid:'选择照片',photoSettings:'照片设置',photoSpeed:'播放速度',categories:'像素分类',pixelSettings:'像素设置',pixelDuration:'播放时长',pixelBorder:'播放边框',lyricSettings:'歌词设置'};
const secondsLabel=ms=>ms>=60000?'1 分钟':(ms/1000)+' 秒';
export const photoThemes=['原图','相框'];
export const photoOrders=['顺序播放','打乱顺序'];
export const borderNames=['无边框','细线','四角'];
export const effects=['呼吸','流动'];
export const lightSpeeds=['最慢','慢','中','快','最快'];
export const dateFormats=['月 日','MM/DD','yyyy-mm-dd'];
export const screenTimeouts=[0,30,60];
const timeoutNames=['常亮','30 秒','60 秒'];
const sleepMinutes=s=>s.sleepAt?Math.max(1,Math.ceil((s.sleepAt-s.now)/60000)):0;
const sleepOptions=[0,30,60];
// Values that used to cycle in place now open a short choice list: the row
// only shows a chevron, and the list marks the current value.
export const choices={
  dateFormat:{title:'日期格式',options:()=>dateFormats,get:s=>s.dateFormat,set:(s,i)=>{s.dateFormat=i;}},
  temperatureUnit:{title:'温度单位',raw:true,options:()=>['°C','°F'],get:s=>s.temperatureUnit==='F'?1:0,set:(s,i)=>{s.temperatureUnit=i?'F':'C';}},
  photoTheme:{title:'幻灯片主题',options:()=>photoThemes,get:s=>s.photoTheme,set:(s,i)=>{s.photoTheme=i;}},
  photoOrder:{title:'显示顺序',options:()=>photoOrders,get:s=>s.photoOrder,set:(s,i)=>{s.photoOrder=i;}},
  displayTimeout:{title:'自动息屏',options:()=>timeoutNames,get:s=>Math.max(0,screenTimeouts.indexOf(s.displayTimeout)),set:(s,i)=>{s.displayTimeout=screenTimeouts[i];s.lastTouch=s.now;}},
  sleepTimer:{title:'单次待机',options:()=>sleepOptions.map(n=>n?n+' 分钟':'关闭'),get:s=>{const left=sleepMinutes(s);return !left?0:left<=30?1:2;},set:(s,i)=>{s.sleepAt=sleepOptions[i]?s.now+sleepOptions[i]*60000:0;}}
};
const timerText=t=>digits(t.hour)+':'+digits(t.minute);
const presetName=s=>(s.rules?.soundPresets || presets)[s.preset];
const photoSpeed=s=>s.photoSpeedMs ?? s.rules?.model?.photoIntervalMs ?? 5000;
// One settings group is one screen. Each control states its kind so the
// renderer can draw the right touch targets; `label`/`value` stay device copy.
export function settingsPanel(s, group=s.settingsGroup) {
  switch (settingKeys[group]) {
    // Volume, mute, source, lamp power and brightness live on the knobs and
    // keys; the screen only shows their feedback, so they are not settings.
    case 'sound': return [
      {kind:'tile',label:'声音预设',icon:'preset',value:presetName(s),raw:!presets.includes(presetName(s))}];
    case 'display': return [
      {kind:'stepper',label:'屏幕亮度',key:'displayBrightness',icon:'sun',value:s.displayBrightness},
      {kind:'link',label:'自动息屏',icon:'timeout',choice:'displayTimeout',value:choices.displayTimeout.options(s)[choices.displayTimeout.get(s)]}];
    case 'rgb': return [
      {kind:'segment',label:'模式',options:['静态','动态'],index:s.lightMode?1:0},
      s.lightMode?{kind:'effects',label:'预设灯效',options:effects,index:s.lightMode-1,speed:s.lightSpeed}
        :{kind:'swatches',label:'静态颜色',options:lampColors,index:s.color}];
    case 'connection': return [
      {kind:'tile',label:'蓝牙设备',icon:'bluetooth',on:s.btConnected,value:s.btConnected?'已连接':'未连接'}];
    case 'time': return [
      {kind:'pair',label:'校时',options:['同步时间','手动校时'],icons:['sync','calibrate']},
      {kind:'switch',label:'24 小时制',icon:'clock',on:s.use24},
      {kind:'link',label:'日期格式',icon:'calendar',choice:'dateFormat',value:dateFormats[s.dateFormat]}];
    case 'timer': return [
      {kind:'timer',label:'定时开机',icon:'powerOn',value:timerText(s.powerOnTimer),on:s.powerOnTimer.enabled},
      {kind:'timer',label:'定时待机',icon:'powerOff',value:timerText(s.powerOffTimer),on:s.powerOffTimer.enabled},
      {kind:'link',label:'单次待机',icon:'sleep',choice:'sleepTimer',value:sleepMinutes(s)?sleepMinutes(s)+' 分钟':'关闭'}];
    case 'system': return [
      {kind:'link',label:'语言',icon:'language',value:s.language,raw:true},
      {kind:'link',label:'设备信息',icon:'info'},
      {kind:'link',label:'恢复出厂',icon:'reset',danger:true}];
    default: return [];
  }
}
export function settingsFeature(s) {
  if (s.stack.some(layer=>layer.page==='language')) return 'settings.language';
  if (s.module!=='settings') return null;
  const key=settingKeys[s.settingsGroup];
  return 'settings.'+(key==='timer'?'time':key);
}
const rowLabel=c=>{
  if(c.kind==='switch'||c.kind==='lamp')return c.label+' · '+enabled(c.on);
  if(c.kind==='segment'||c.kind==='effects'||c.kind==='swatches')return c.label+' · '+c.options[c.index];
  if(c.kind==='tile'&&c.on!==undefined)return c.label+' · '+c.value;
  return c.value!==undefined?c.label+' · '+c.value:c.label;
};
export function menu(s) {
  const layer=s.stack.at(-1);
  if (!layer && s.module!=='settings') return null;
  const page=layer?.page || 'settings';
  let rows=[], checked=-1, controls=null, title=null, raw=false;
  switch(page) {
    case 'settings': controls=settingsPanel(s); rows=controls.map(rowLabel); title=settingGroups[s.settingsGroup]; break;
    case 'quick': rows=[{clock:'表盘列表',photo:'选相簿',pixel:'选作品',lyrics:'歌词主题'}[s.module],...(s.module==='photo'?[s.photoPaused?'继续轮播':'停留此张']:[])]; break;
    case 'faces': rows=faceList(s).map(f=>f.title); checked=s.clockFace; break;
    case 'clockSettings':
      rows=['日期格式','24 小时制','温度单位'];
      controls=[{kind:'link',choice:'dateFormat'},{kind:'switch',on:s.use24},{kind:'link',choice:'temperatureUnit'}];
      break;
    case 'photoMenu':rows=['我的照片','当前播放',s.photoPaused?'幻灯片播放':'播放单张','照片设置'];break;
    case 'choice': { const c=choices[layer.key]; rows=c.options(s); checked=c.get(s); title=c.title; raw=Boolean(c.raw); break; }
    case 'browseAlbums':rows=albums;break;
    case 'photoGrid':rows=s.empty?[]:albumPhotos[s.browseAlbum].map((_,i)=>'照片 '+(i+1));checked=s.browseAlbum===s.album?s.photoIndex:-1;break;
    case 'photoSettings':
      rows=['播放速度','幻灯片主题','显示顺序','倒转顺序','显示时钟','显示天气'];
      controls=[{kind:'link',value:secondsLabel(photoSpeed(s))},{kind:'link',choice:'photoTheme'},{kind:'link',choice:'photoOrder'},
        {kind:'switch',on:s.photoReverse},{kind:'switch',on:s.photoClock},{kind:'switch',on:s.photoWeather}];
      break;
    case 'photoSpeed':rows=photoSpeeds.map(secondsLabel);checked=photoSpeeds.indexOf(photoSpeed(s));break;
    case 'categories':rows=[...categories,'像素设置'];checked=s.singleWork?-1:s.category;break;
    case 'pixelSettings':
      rows=['播放时长','播放边框'];
      controls=[{kind:'link',value:s.pixelDuration?secondsLabel(pixelDurations[s.pixelDuration]):'播放一遍'},{kind:'link',value:borderNames[s.pixelBorder]}];
      break;
    case 'pixelDuration':rows=pixelDurations.map(n=>n?secondsLabel(n):'播放一遍');checked=s.pixelDuration;break;
    case 'pixelBorder':rows=borderNames;checked=s.pixelBorder;break;
    case 'lyricSettings':rows=['固定样式','自动混合'];checked=Number(s.lyricMixed);break;
    case 'albums': rows=albums; checked=s.album; break;
    case 'works': rows=workCount(s)?works[s.category]:[]; checked=workCount(s)?s.work[s.category]:-1; break;
    case 'themes': rows=themes; checked=s.lyricTheme; break;
    case 'preset': rows=s.rules?.soundPresets || presets; checked=s.preset; break;
    case 'calibrate': { const d=new Date(s.now+s.offsetMs); rows=['小时','分钟']; controls=[{kind:'link',value:digits(d.getHours())},{kind:'link',value:digits(d.getMinutes())}]; break; }
    case 'powerOnTimer': case 'powerOffTimer': {
      const t=s[page]; rows=['定时','小时','分钟','重复日'];
      controls=[{kind:'switch',on:t.enabled},{kind:'link',value:digits(t.hour)},{kind:'link',value:digits(t.minute)},{kind:'link',value:t.days.length+' 天'}];
      break;
    }
    case 'hour': case 'minute': { const owner=s.stack.at(-2)?.page; const d=new Date(s.now+s.offsetMs); checked=owner==='calibrate'?(page==='hour'?d.getHours():d.getMinutes()):s[owner]?.[page]; rows=Array.from({length:page==='hour'?24:60},(_,i)=>digits(i)); break; }
    case 'days': { const t=s[s.stack.at(-2)?.page]; rows=dayNames.map((name,i)=>(t.days.includes(i)?'● ':'○ ')+'星期'+name); break; }
    case 'setupLanguage':case 'language': rows=localeList(s).map(l=>l.label);checked=page==='setupLanguage'?-1:localeList(s).findIndex(l=>l.id===s.locale);break;
    case 'about': rows=['BarToo · 模拟设备','电竞音响','浏览器模拟固件','真机版本待接入']; break;
    case 'reset': rows=['将清除本机模拟设置','取消','继续']; break;
    case 'confirmReset': rows=['取消','确认恢复出厂']; break;
  }
  return {page,title:title || newTitles[page] || optionsLabel[page] || '设置',rows,checked,controls,raw,cursor:layer?.cursor ?? s.settingsCursor};
}

export class DeviceModel {
  constructor(now=Date.now(), spec={}, options) {
    this.rules=spec?.behavior || {};
    this.reset(now);
    if(options && Object.hasOwn(options,'profile'))this.restoreProfile(options.profile);
  }
  restoreProfile(profile) {
    const s=this.state;
    const locale=localeList(s).find(item=>item.id===profile?.locale);
    const firstLanguage=localeList(s)[0];
    const chosen=locale || (profile?.setupComplete?localeList(s).find(item=>item.id==='zh-Hans'):null) || firstLanguage;
    s.setupComplete=profile?.setupComplete===true && Boolean(locale);
    s.locale=chosen.id;s.language=chosen.label;
    this.setFace(Math.max(0,faceList(s).findIndex(f=>f.id===profile?.faceId)));
    if(!s.setupComplete){s.playing=false;s.stack=[{page:'setupLanguage',cursor:0}];s.overlay=null;}
  }
  getProfile() {
    const {setupComplete,locale,faceId}=this.state;
    return {setupComplete,locale,faceId};
  }
  setFace(i) {
    const face=faceList(this.state)[i];
    if(face){this.state.clockFace=i;this.state.faceId=face.id;}
  }
  reset(now) {
    this.state=makeState(now);this.state.rules=this.rules;
    for(const k of ['volume','light'])this.state[k]=clamp(this.state[k],this.rules.model?.rangeMin ?? 0,this.rules.model?.rangeMax ?? 100);
  }
  getState() { return structuredClone(this.state); }
  note(text, kind='toast', value, literal=false) {
    const s=this.state; s.event=text;
    s.overlay = s.screenOff || s.standby ? null : {text,kind,value,literal,until:s.now+(this.rules.overlayMs ?? 1000)};
  }
  open(page,key) {
    const s=this.state;
    s.stack.push(key?{page,key,cursor:0,scroll:0}:{page,cursor:0,scroll:0});
    const m=menu(s);
    if (m.checked>0) s.stack.at(-1).cursor=m.checked;
    this.reveal(true);
    s.overlay=null;
  }
  // Scroll the top list so its focused row is fully visible; `centre` opens a
  // list with the checked row in the middle of the viewport where possible.
  reveal(centre=false) {
    const s=this.state, layer=s.stack.at(-1), m=menu(s);
    if(!layer || !m || m.page==='settings')return;
    const g=listGeometry(s,m.page,m.rows.length), top=Math.floor(m.cursor/g.columns)*g.pitch;
    let scroll=Math.min(g.max,Math.max(0,layer.scroll ?? 0));
    if(centre)scroll=top-Math.round((g.viewport-g.row)/2/g.pitch)*g.pitch;
    if(top<scroll)scroll=top;
    if(top+g.row>scroll+g.viewport)scroll=top+g.row-g.viewport;
    layer.scroll=Math.min(g.max,Math.max(0,scroll));
  }
  /** Finger scroll. `free` keeps an overscroll (rubber band) while dragging. */
  scrollList(px,free=false) {
    const s=this.state, layer=s.stack.at(-1), m=menu(s);
    if(!layer || !m || m.page==='settings' || !Number.isFinite(px))return;
    const g=listGeometry(s,m.page,m.rows.length);
    layer.scroll=free?Math.round(px*100)/100:Math.min(g.max,Math.max(0,Math.round(px)));
    s.lastTouch=s.now;
  }
  changeModule(key) {
    const s=this.state;
    if (!s.setupComplete || !moduleKeys(s).includes(key)) return;
    s.module=key; s.stack=[]; s.overlay=null;
    if (key==='photo') s.photoAt=s.now;
    if (key==='pixel') s.pixelAt=s.now;
  }
  power(standby) {
    const s=this.state;
    s.standby=standby; s.screenOff=false; s.playing=false; s.overlay=null; s.powerStarted=null;
    s.lastTouch=s.now; s.photoAt=s.now; s.event=standby?'已进入待机':'已唤醒设备';
    if(standby) {s.sleepAt=0;s.pendingTrack=null;}
  }
  setSource(key) {
    const s=this.state;
    if(s.source!==key) {s.source=key; s.playing=false; s.progress=0; s.mediaRemainder=0;s.pendingTrack=null;s.hasLyrics=s.metadataAvailable && available(s);}
    this.note(sourceName(s),'source');
  }
  gesture(key) {
    const s=this.state;
    if(s.screenOff) {s.screenOff=false;s.lastTouch=s.now;return;}
    s.lastTouch=s.now;
    const layer=s.stack.at(-1);
    if ((key==='back'||key==='right') && layer) {
      if(layer.page!=='setupLanguage')s.stack.pop();
      s.overlay=null;return;
    }
    if(key==='back') return;
    // Level one: left and right only move between the five modules.
    if(!layer && (key==='left'||key==='right')) {
      const ids=moduleKeys(s);
      const pos=ids.indexOf(s.module)+(key==='left'?1:-1);
      const next=ids[this.rules.model?.wrapModules===false?clamp(pos,0,ids.length-1):cycle(pos,ids.length)];
      const moved=next!==s.module;
      this.changeModule(next);
      if(moved && s.module===next)this.note(modules[next],'module');
      return;
    }
    // Settings: up and down move between groups (carousel dots); each group is one screen.
    if(!layer && s.module==='settings') {
      if(key==='up'||key==='down'){
        const next=clamp(s.settingsGroup+(key==='up'?1:-1),0,settingGroups.length-1);
        if(next!==s.settingsGroup){s.settingsGroup=next;s.settingsCursor=0;s.overlay=null;}
      }
      if(key==='tap') return this.select(s.settingsCursor);
      return;
    }
    const m=menu(s);
    if(m) {
      if(key==='tap') return this.select(m.cursor);
      if(key==='up'||key==='down'){layer.cursor=clamp(m.cursor+(key==='up'?1:-1),0,Math.max(0,m.rows.length-1));this.reveal();}
      return;
    }
    if(key==='tap') return this.open(modulePicker[s.module]);
    if(key==='hold') return this.open(s.module==='photo'?'albums':moduleSettings[s.module]);
    if(key!=='up' && key!=='down') return;
    const step=key==='up'?1:-1;
    // Content pages show the same-level position rail briefly after a switch.
    s.levelAt=s.now;
    switch(s.module){
      case 'clock': this.setFace(cycle(s.clockFace+step,faceList(s).length));s.overlay=null;break;
      case 'photo': advancePhoto(s,step);s.photoAt=s.now;break;
      case 'pixel': s.work[s.category]=cycle(s.work[s.category]+step,workCount(s));s.pixelAt=s.now;break;
      // The lyric style itself is the feedback: no name toast.
      case 'lyrics': s.lyricTheme=cycle(s.lyricTheme+step,themes.length);s.lyricMixed=false;s.overlay=null;break;
    }
  }
  command(key) {
    const s=this.state,m=menu(s);
    if(!m)return;
    s.lastTouch=s.now;
    if(key==='settings' && ['faces','categories','themes'].includes(m.page))return this.open(moduleSettings[s.module]);
    if(key==='next'||key==='previous') {
      // One viewport further; the focus lands on the first fully visible row.
      const layer=s.stack.at(-1), g=listGeometry(s,m.page,m.rows.length);
      if(!layer)return;
      const lines=Math.max(1,Math.floor(g.viewport/g.pitch));
      const line=clamp(Math.floor(m.cursor/g.columns)+(key==='next'?lines:-lines),0,Math.max(0,Math.ceil(m.rows.length/g.columns)-1));
      layer.cursor=clamp(line*g.columns,0,Math.max(0,m.rows.length-1));
      layer.scroll=Math.min(g.max,line*g.pitch);
      return;
    }
    // A settings row can hold several targets: `part:<row>:<target>`.
    const part=/^part:(\d+):(\d+)$/.exec(key);
    if(part && m.page==='settings')return this.panelAction(Number(part[1]),Number(part[2]));
  }
  step(key,direction) {
    const s=this.state, low=this.rules.model?.rangeMin ?? 0, high=this.rules.model?.rangeMax ?? 100;
    if(key==='displayBrightness'){s.displayBrightness=clamp(s.displayBrightness+direction*10,10,100);return;}
    const size=key==='volume'?(this.rules.model?.volumeStep ?? 5):(this.rules.model?.lightStep ?? 5);
    s[key]=clamp(s[key]+direction*size,low,high);
    if(key==='volume')s.muted=false;
    if(key==='light')s.lightOn=true;
  }
  panelAction(i,part) {
    const s=this.state, controls=settingsPanel(s), c=controls[i];
    if(!c)return;
    s.settingsCursor=i;
    const group=settingKeys[s.settingsGroup];
    if(c.kind==='stepper' && part!==undefined)return this.step(c.key,part===0?-1:1);
    if(c.choice)return this.open('choice',c.choice);
    switch(group+':'+i) {
      case 'sound:0': return this.open('preset');
      case 'rgb:0': {
        const dynamic=part===undefined?!s.lightMode:part===1;
        s.lightMode=dynamic?(s.lightEffect||1):0;s.lightOn=true;return;
      }
      case 'rgb:1':
        if(part===undefined)return;
        if(!s.lightMode){if(part<lampColors.length){s.color=part;s.lightOn=true;}return;}
        if(part<effects.length){s.lightMode=s.lightEffect=part+1;s.lightOn=true;return;}
        s.lightSpeed=cycle(s.lightSpeed+1,lightSpeeds.length);return;
      case 'connection:0':
        s.btConnected=!s.btConnected;
        if(s.source==='BT'){s.hasLyrics=s.btConnected&&s.metadataAvailable;if(!s.btConnected){s.playing=false;s.pendingTrack=null;}}
        return this.note(s.btConnected?'模拟手机已连接':'已断开蓝牙','bluetooth');
      case 'time:0':
        if(part===1)return this.open('calibrate');
        s.offsetMs=0;return this.note('已同步模拟主机时间','sync');
      case 'time:1': s.use24=!s.use24;return;
      case 'timer:0': case 'timer:1': {
        const name=i?'powerOffTimer':'powerOnTimer';
        if(part===1){s[name].enabled=!s[name].enabled;return;}
        return this.open(name);
      }
      case 'system:0': return this.open('language');
      case 'system:1': return this.open('about');
      case 'system:2': return this.open('reset');
    }
  }
  select(i) {
    const s=this.state, m=menu(s);
    if(!m || !Number.isInteger(i) || i<0 || i>=m.rows.length) return;
    s.lastTouch=s.now;
    if(m.page==='settings') return this.panelAction(i);
    s.stack.at(-1).cursor=i;
    const page=m.page, done=(msg)=>{s.stack=[];if(msg)this.note(msg);}, pop=(msg)=>{s.stack.pop();if(msg)this.note(msg);};
    switch(page) {
      case 'quick':
        if(i===0) return this.open({clock:'faces',photo:'albums',pixel:'works',lyrics:'themes'}[s.module]);
        if(s.module==='photo' && i===1) {s.photoPaused=!s.photoPaused;s.photoAt=s.now;return done(s.photoPaused?'已停留此张':'已继续轮播');}
        return;
      case 'faces':this.setFace(i);return done(faceList(s)[i].title);
      case 'clockSettings':
        if(i===1){s.use24=!s.use24;return;}
        return this.open('choice',i?'temperatureUnit':'dateFormat');
      case 'choice':choices[s.stack.at(-1).key].set(s,i);return pop();
      case 'photoMenu':
        if(i===2){s.photoPaused=!s.photoPaused;s.photoAt=s.now;return done(s.photoPaused?'已停留此张':'已继续轮播');}
        return this.open(['browseAlbums','albums',null,'photoSettings'][i]);
      case 'browseAlbums':s.browseAlbum=i;return this.open('photoGrid');
      case 'photoGrid':s.album=s.browseAlbum;s.photoIndex=i;s.photoPaused=true;s.photoAt=s.now;return done();
      case 'albums':s.album=i;s.photoIndex=photoOrderFor(s)[0];s.photoAt=s.now;return done(albums[i]);
      case 'photoSettings':
        if(i===0)return this.open('photoSpeed');
        if(i===1||i===2)return this.open('choice',i===1?'photoTheme':'photoOrder');
        {const key=['photoReverse','photoClock','photoWeather'][i-3];s[key]=!s[key];return;}
      case 'photoSpeed':s.photoSpeedMs=photoSpeeds[i];s.photoAt=s.now;return pop();
      case 'categories':
        if(i===2)return this.open('pixelSettings');
        s.category=i;s.singleWork=false;s.pixelAt=s.now;return done();
      case 'pixelSettings':return this.open(i?'pixelBorder':'pixelDuration');
      case 'pixelDuration':case 'pixelBorder':s[page]=i;s.pixelAt=s.now;return pop();
      case 'lyricSettings':s.lyricMixed=Boolean(i);return;
      case 'works':if(workCount(s)){s.work[s.category]=i;s.pixelAt=s.now;s.singleWork=true;}return done();
      case 'themes':s.lyricTheme=i;s.lyricMixed=false;return done(themes[i]);
      case 'preset':s.preset=i;return this.note('试听 · '+m.rows[i]);
      case 'calibrate':return this.open(i===0?'hour':'minute');
      case 'powerOnTimer':case 'powerOffTimer':
        if(i===0){s[page].enabled=!s[page].enabled;return;}
        return this.open(['','hour','minute','days'][i]);
      case 'hour':case 'minute':{
        const owner=s.stack.at(-2).page;
        if(owner==='calibrate'){
          const d=new Date(s.now+s.offsetMs);
          if(page==='hour')d.setHours(i);else d.setMinutes(i);
          s.offsetMs=d.getTime()-s.now;
        }else s[owner][page]=i;
        return pop();
      }
      case 'days': {const t=s[s.stack.at(-2).page];t.days=t.days.includes(i)?t.days.filter(n=>n!==i):[...t.days,i];return;}
      case 'setupLanguage':case 'language':
        s.locale=localeList(s)[i].id;s.language=m.rows[i];
        if(page==='setupLanguage'){s.setupComplete=true;s.module='clock';this.setFace(0);return done();}
        return pop('语言偏好 · '+s.language);
      case 'reset':if(i===1)return pop();if(i===2)return this.open('confirmReset');return;
      case 'confirmReset':if(i===0)return pop();{const region=s.region;this.reset(s.now);this.state.region=region;this.restoreProfile({});return;}
    }
  }
  hardware(type,value) {
    const s=this.state;
    switch(type){
      case 'volume':case 'light':
        if(!Number.isFinite(value) || !value) return;
        s[type]=clamp(s[type]+Math.trunc(value),this.rules.model?.rangeMin ?? 0,this.rules.model?.rangeMax ?? 100); if(type==='volume')s.muted=false;else s.lightOn=true;
        if (s.stack.at(-1)?.page===type) s.stack.at(-1).cursor=s[type]-(this.rules.model?.rangeMin ?? 0);
        return this.note(type==='volume'?'音量':'灯带',type,s[type]);
      case 'mute':s.muted=!s.muted;return this.note(s.muted?'已静音':'已恢复声音','mute');
      case 'lamp':s.lightOn=!s.lightOn;return this.note(s.lightOn?'已恢复灯光':'灯带已熄灭','lamp');
      case 'source':return this.setSource(s.source==='USB'?'BT':'USB');
      case 'previous':case 'next':
        if(!available(s))return this.note('无可用媒体会话');
        s.trackIndex=cycle(s.trackIndex+(type==='next'?1:-1),trackNames.length);s.progress=0;s.mediaRemainder=0;
        if(s.lyricMixed)s.lyricTheme=cycle(s.lyricTheme+1,themes.length);
        this.note(type==='next'?'下一首':'上一首','track');
        s.hasLyrics=false;s.pendingTrack=s.metadataAvailable?{at:s.now+440,action:s.overlay}:null;return;
      case 'powerShort':if(s.standby)return this.power(false);return this.note('按住约 '+holdSeconds(this.rules)+' 秒待机');
      case 'powerHold':if(!s.standby)return this.power(true);return;
    }
  }
  tick(now) {
    if(!Number.isFinite(now)) return;
    const s=this.state, dt=Math.max(0,now-s.now);s.now=now;
    if(s.overlay && now>=s.overlay.until)s.overlay=null;
    if(!s.standby && (s.sleepAt && now>=s.sleepAt))this.power(true);
    const d=new Date(now+s.offsetMs);
    for(const [name,off] of [['powerOffTimer',true],['powerOnTimer',false]]) {
      const t=s[name], slot=d.toDateString()+' '+d.getHours()+':'+d.getMinutes();
      if(t.enabled && t.last!==slot && t.days.includes(d.getDay()) && d.getHours()===t.hour && d.getMinutes()===t.minute) {
        t.last=slot;
        if(s.standby===off)continue;
        // settings.time: a scheduled wake restores the screen alone.
        if(!off)s.lightOn=false;
        this.power(off);
      }
    }
    if(s.standby)return;
    if(s.pendingTrack && now>=s.pendingTrack.at){
      const {action}=s.pendingTrack;s.pendingTrack=null;s.hasLyrics=true;
      if(action && action===s.overlay)this.note(trackName(s),'toast',undefined,true);
    }
    if(s.displayTimeout && now-s.lastTouch>=s.displayTimeout*1000){s.screenOff=true;s.overlay=null;}
    if(s.playing){const total=s.mediaRemainder+dt;s.progress=(s.progress+Math.floor(total/1000))%180;s.mediaRemainder=total%1000;}
    const photoInterval=s.photoSpeedMs ?? this.rules.model?.photoIntervalMs ?? 5000;
    if(s.module==='photo' && !s.screenOff && !s.photoPaused && !s.stack.length && now-s.photoAt>=photoInterval) {
      advancePhoto(s,Math.floor((now-s.photoAt)/photoInterval));s.photoAt=now;
    }
    if(s.module==='pixel' && !s.singleWork && !s.screenOff && !s.stack.length && workCount(s)){
      const times=works[s.category].map((_,i)=>pixelDurations[s.pixelDuration] || (animatedWork(s,i)?1000:5000));
      const round=times.reduce((sum,ms)=>sum+ms,0);
      s.pixelAt+=Math.floor(Math.max(0,now-s.pixelAt)/round)*round;
      while(now-s.pixelAt>=times[s.work[s.category]]){
        s.pixelAt+=times[s.work[s.category]];s.work[s.category]=cycle(s.work[s.category]+1,times.length);
      }
    }
  }
  dispatch(type,value) {
    const s=this.state;
    const photoMenuWasOpen=s.module==='photo' && s.stack.length>0;
    if(type==='tick')this.tick(value);
    else if(type==='region'){
      if(typeof value!=='string' || !Object.hasOwn(regions,value))return this.getState();
      s.region=value;if(!moduleKeys(s).includes(s.module))this.changeModule('settings');
    } else if(type==='scenario'){
      if(typeof value!=='string' || !Object.hasOwn(scenarios,value))return this.getState();
      const profile=this.getProfile(), region=s.region;
      this.reset(s.now);const n=this.state;n.region=region;n.scenario=value;
      if(value==='first-boot')this.restoreProfile({});
      else this.restoreProfile(profile);
      if(!n.setupComplete)return this.getState();
      if(value==='bluetooth'){n.source='BT';n.btConnected=false;n.playing=false;n.module='photo';}
      if(value==='empty'){n.empty=true;n.usbReady=false;n.playing=false;n.hasLyrics=false;n.weatherC=null;n.module='pixel';}
      if(value==='no-metadata'){n.metadataAvailable=false;n.hasLyrics=false;n.weatherC=null;n.module=n.region==='lyrics-enabled'?'lyrics':'clock';}
      if(value==='night'){n.screenOff=true;n.light=clamp(12,this.rules.model?.rangeMin ?? 0,this.rules.model?.rangeMax ?? 100);n.module='clock';}
    } else if(type==='externalPlayback'){
      if(typeof value==='boolean' && canControlPlayback(s))s.playing=value;
    } else if(type==='powerShort'||type==='powerHold')this.hardware(type,value);
    else if(!s.standby) {
      if(type==='module')this.changeModule(value);
      else if(type==='gesture')this.gesture(value);
      else if(type==='select' && !s.screenOff)this.select(value);
      else if(type==='command' && !s.screenOff)this.command(value);
      else if(type==='scroll' && !s.screenOff)this.scrollList(Number(value));
      else this.hardware(type,value);
    }
    if(photoMenuWasOpen && this.state.module==='photo' && !this.state.stack.length)this.state.photoAt=this.state.now;
    return this.getState();
  }
}

