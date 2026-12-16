// Simulator fixtures are local examples. All public actions represent either a device
// input, a clock tick, or a test-bench input such as region or transport status.
import { categories, defaultLists, pixelItems, workCount, applyPixelUpdate } from './pixel-library.js';
import { isClockWheel, stepClock } from './clock-wheel.js';
export { categories, workCount, workFrame, animatedWork } from './pixel-library.js';
export const works=defaultLists.map(list=>list.map(item=>item.name));
export const modules = { clock: '表盘', photo: '照片', pixel: '像素', lyrics: '歌词', settings: '设置' };
export const regions = {'lyrics-enabled':'含歌词',basic:'基础'};
export const scenarios = {desk:'桌面播放', bluetooth:'蓝牙待连接', empty:'空内容 / 无会话', night:'夜间息屏', 'no-metadata':'有会话 / 无曲名歌词','first-boot':'首次开机'};
const demoFaces = [{id:'digital',title:'大字横排'},{id:'stacked',title:'上下分列'},{id:'analog',title:'模拟指针'},{id:'calendar',title:'日期日历'},{id:'seconds',title:'秒进度'},{id:'status',title:'时间与状态'}];
export const faces = demoFaces.map(f=>f.title);
export const faceList = s => s.rules?.watchfaces ?? demoFaces;
// Faces still on the device: deleted ones come back from the App. At least
// one face always stays.
export const installedFaces = s => faceList(s).filter(f=>!(s.removedFaces ?? []).includes(f.id));
export const localeList = s => s.rules?.locales ?? [{id:'en',label:'English'},{id:'zh-Hans',label:'简体中文'},{id:'ja',label:'日本語'}];
export const photoSpeeds=[3000,5000,10000,15000,30000,60000];
export const pixelDurations=[0,3000,5000,10000,15000,30000,60000];
// Grid pages and their cells. Choose album is whole screens of four
// screen-shaped (5:4) 50 × 40 stacked previews, 2 × 2 without names, switched
// up and down with carousel dots; an album's photos are a 3 × 3 grid of
// 44 × 30 crops, nine fully on screen with even gaps, scrolling with the bar.
export const gridPages=new Set(['photoGrid','browseAlbums','pixelBorder']);
export const gridSpecs={browseAlbums:{columns:2,width:50,height:40,gapX:16,gapY:8,left:20,top:7,perPage:4},photoGrid:{columns:3,width:44,height:30,gapX:5,gapY:4,left:9,top:2},
  // Play border: the same 2 × 2 screen-shaped previews as Choose album, without the stacked cards.
  pixelBorder:{columns:2,width:50,height:40,gapX:16,gapY:12,left:20,top:5,perPage:4}};
/** Grid pages that turn whole screens of four with up and down. */
export const pagedGrids=new Set(['browseAlbums','pixelBorder']);
export const albumPage=(s,layer=s.stack.at(-1))=>Math.floor((layer?.cursor ?? 0)/(gridSpecs[layer?.page]?.perPage ?? gridSpecs.browseAlbums.perPage));
// Pages that never scroll under the finger: overlays, popups and pages that
// switch whole screens.
export const appPromptTitle='请使用「点音」APP连接', appPromptBody='在软件商城搜索「点音」，或扫描右侧二维码下载';
// The app download link behind the QR code on the first-run app page.
export const appDownloadUrl='http://www.divoom.com/AppDownLoad';
export const fixedPages=new Set(['appPrompt','photoMenu','clockMenu','clockSettings','timeWheel','dateWheel','pixelMenu','photoView','confirm','browseAlbums','pixelBorder','settings','bluetooth','about','lightMenu','eqMenu','sourceMenu']);
// List pages scroll continuously under the finger; rows are one 32 px target tall.
// The header is a 24 px band; rows start 2 px under it with a 2 px gap between
// them, so three rows fill the 102 px below with the same space top and bottom.
// Content keeps 7 px from both screen edges; the right gutter holds the rail.
export const defaultLayout={headerHeight:24,backWidth:36,actionWidth:36,contentX:7,contentY:26,rowHeight:32,rowGap:2,gridRowHeight:44,gridCellWidth:72,gridColumnGap:2};
export const layoutOf=s=>({...defaultLayout,...s.rules?.wireframeLayout});
/** Scroll geometry of one list page, in native LCD pixels. */
export const headlessTop=0;
export function listGeometry(s,page,count) {
  const g=layoutOf(s), grid=gridPages.has(page), spec=gridSpecs[page], columns=grid?spec.columns:1;
  // First-run language list (1.5): no title; four 32 px targets fill the
  // screen edge to edge (the pills are drawn on an even 7 / 6 px rhythm).
  const headless=page==='setupLanguage';
  const row=grid?spec.height:headless?32:g.rowHeight, pitch=row+(grid?spec.gapY:headless?0:g.rowGap);
  const top=headless?headlessTop:g.contentY+(spec?.top ?? 0), viewport=(s.rules?.screen?.height ?? 128)-top;
  const lines=fixedPages.has(page)?0:Math.ceil(count/columns), content=Math.max(0,lines*pitch-(lines?pitch-row:0));
  return {grid,columns,row,pitch,top,viewport,content,max:Math.max(0,content-viewport),cell:spec};
}
// Long presses retain their original shortcuts.
const moduleSettings={photo:'photoSettings'};
// Every module's manage keys share the photo overlay: a tap on the content
// opens a local sheet of large icons over it, no title; a tap on blank space
// closes it. Watch face: face list, temperature unit, hour cycle, settings.
// Pixel: source (mine / recommended), play time, play border.
// Lyrics have one thing to manage, so a tap opens the effect list directly.
export const popupPages=new Set(['photoMenu','clockMenu','pixelMenu','confirm']);
export const sheetPages=new Set(['photoMenu','clockMenu','pixelMenu']);
/** Pages whose header carries the settings gear at the top right (none since 1.4). */
export const gearPages=new Set();
const modulePicker={clock:'clockMenu',photo:'photoMenu',pixel:'pixelMenu',lyrics:'themes'};
// Albums work like the iPhone's: named albums hold some of the photos, three
// of them start empty, and the last album, All photos, holds every photo on
// the device. Deleting a photo removes it from the device and every album.
export const albums = ['家人', '旅行', '夜景', '星空', '全部照片'];
export const allAlbum = albums.length-1;
export const albumSets = [[1, 3, 9, 13], [0, 2, 5, 6, 8, 11, 12, 14], [], []];
// The six sample photos (160 × 128, supplied by the product owner).
// Fifteen library photos reuse the six bitmaps (as shot, mirrored, closer crop)
// so All photos is longer than one screen.
export const photoNames = Array.from({length:15},(_,i)=>['风景', '人像', '纪实', '宠物', '美食', '海岸'][i%6]);
export const photoIds = photoNames.map((_,i)=>i);
/** Photo ids in album `k` that are still on the device. */
export const albumList = (s,k=s.album) => s.empty ? [] : k===allAlbum ? s.library : (s.albumSets?.[k] ?? albumSets[k] ?? []).filter(id=>s.library.includes(id));
// Kept for the wireframe: album sizes as shipped.
export const albumPhotos = albums.map((_,k)=>k===allAlbum?photoIds:albumSets[k]);
// Lyric effects: five widely used animated lyric styles. The first, a
// karaoke fill that sweeps each line, animates continuously and is the default.
// The effect list ends with Mixed, which moves to the next style on each new
// track.
export const themes = ['卡拉OK填充', '逐字弹跳', '渐隐上滚', '打字机', '霓虹呼吸'];
export const mixedTheme = '混合效果';
export const presets = ['Original', 'Hi-Fi', 'Outdoor', 'Retro', 'Gaming'];
// Sound presets on the EQ key: each has a three-band shape (low, mid, high,
// in dB) that the screen draws when the key changes it.
export const presetBands = [[0,0,0],[2,0,3],[4,1,2],[1,3,-2],[3,-1,4]];
// modules.settings is a single three-row home. The LIGHT / EQ / SRC decks
// sit above the navigation stack, so timeout and back restore the exact page.
export const settingGroups = ['蓝牙','语言','关于'];
export const settingKeys = ['bluetooth','language','about'];
export const knobTargets = ['strip','screen','static','dynamic'];
export const knobLabels = ['灯带亮度','屏幕亮度','静态灯光','动态灯效'];
export const knobTargetMs = 3000;
export const deckSlideMs = 230;
export const switchMs = 160;
export const sheetPulseMs = 480;
export const sheetLightMs = 270;
export const sheetStaggerMs = 80;

// Motion lives on the visible layer. Independent rows can move concurrently,
// and reversing a switch starts at the thumb's current position.
export function switchPosition(s,index,on) {
  const movement=s.stack.at(-1)?.toggles?.[index];
  const end=Number(on);
  if(!movement||s.reduceMotion)return end;
  const t=clamp((s.now-movement.at)/switchMs,0,1);
  return end+(movement.from-end)*(1-t)**3;
}
function toggleSetting(s,index,field) {
  const layer=s.stack.at(-1),from=switchPosition(s,index,s[field]);
  layer.toggles??={};
  layer.toggles[index]={at:s.now,from};
  layer.switchAt=s.now;
  s[field]=!s[field];
}
export function feedbackActive(s,now) {
  const age=now-(s.stack.at(-1)?.switchAt??-Infinity);
  const pulse=now-(s.overlay?.keyAt??-Infinity);
  const opening=now-(s.stack.at(-1)?.openedAt??-Infinity);
  return (age>=0&&age<switchMs+60)||(pulse>=0&&pulse<sheetPulseMs+60)||
    (opening>=0&&opening<sheetLightMs+3*sheetStaggerMs+60);
}
export const deckOf = s => s.overlay?.deck;
export function deckOffset(o,now) {
  const t=Math.max(0, Math.min(1,(now-o.slideAt)/deckSlideMs));
  return o.offset*(1-t)*(1-t)*(1+2*t);
}
// Keep only pages intersecting the LCD. A direct jump can skip any number
// of presets without briefly displaying or applying the intervening ones.
export function deckFrames(o,now) {
  const remaining=deckOffset(o,now);
  if(!remaining)return [{index:o.index,x:0}];
  return o.frames.map(({index,x})=>({index,x:x-o.offset+remaining})).filter(page=>Math.abs(page.x)<1);
}
export const effects=['呼吸','渐变','流光','波浪','彩虹','星光','跑马','律动'];
export const lightLooks=['静态',...effects];
// Static and dynamic targets remember their own last selections.
export const lightColors=['#ff3838','#ff851b','#ffd93d','#20e878','#00e5e0','#2080ff','#9855ff','#ff559c','#ffce91','#ffffff'];
export const lightColorNames=['红','橙','黄','绿','青','蓝','紫','粉','暖白','白'];
export const hueColor=h=>{
  const f=n=>{const k=(n+h/60)%6;return Math.round(255*(1-Math.max(0,Math.min(k,4-k,1))));};
  return '#'+[f(5),f(3),f(1)].map(v=>v.toString(16).padStart(2,'0')).join('');
};
export const lampColor=s=>lightColors[s.lightColor] ?? lightColors[0];
const dayNames = ['日', '一', '二', '三', '四', '五', '六'];
const trackNames = ['夜航', '窗边', '归途'];
const clamp = (n, min=0, max=100) => Math.min(max, Math.max(min, n));
const cycle = (n, size) => size ? (n % size + size) % size : 0;
const digits = n => String(n).padStart(2, '0');
// Boot animation length: 8 s, the hardware's cold-start time (250 frames of 32 ms).
export const bootMs=8000, bootFrameMs=32;
/** True while the boot animation plays after a long press from standby. */
export const booting=s=>s.bootAt!=null && s.now-s.bootAt<bootMs;
export const holdSeconds = rules => ((rules?.powerHoldMs ?? 1000)/1000).toLocaleString('zh-CN', {maximumFractionDigits:3});
// VOL has an independent silent position and 16 audible levels. Keep its
// scale separate from the strip's percentage range, including during boot.
export const volumeRatio=(s,value=s.volume)=>clamp(value/(s.rules?.model?.volumeMax ?? 16),0,1);
export function dialRatio(s,value) {
  const low=s.rules?.model?.rangeMin ?? 0, high=s.rules?.model?.rangeMax ?? 100;
  return clamp((value-low)/Math.max(1,high-low),0,1);
}
const newTimer = (hour) => ({ enabled:false, hour, minute:0, days:[0,1,2,3,4,5,6], last:'' });
function makeState(now, rules) {
  const maximum=rules.model?.rangeMax ?? 100;
  return {
    now, rules, bootAt:null, region:'lyrics-enabled', module:'clock', standby:false, screenOff:false, volume:rules.model?.volumeMax ?? 16, muted:false,
    light:maximum, lightOn:true, lightColor:1, lightMode:0, lightEffect:1, lightSpeed:2, source:'USB', btConnected:false,
    btPaired:false, btAutoConnect:true, btReconnectPaused:false, btReachable:false,
    usbReady:true, playing:true, hasLyrics:true, metadataAvailable:true, trackIndex:0, progress:0, mediaRemainder:0,
    setupComplete:true, locale:'zh-Hans',faceId:'digital',clockFace:0, temperatureUnit:'C',
    album:allAlbum, photoIndex:0, photoPaused:false, photoAt:now, browseAlbum:allAlbum, library:[...photoIds], albumSets:albumSets.map(a=>[...a]), removedFaces:[],
    photoSpeedMs:null, photoTheme:0, photoShift:null, photoOrder:0, photoReverse:false, photoClock:false, photoWeather:false,weatherC:22,
    category:0, work:categories.map(()=>0), pixelLists:defaultLists, pixelSpectrum:null,
    singleWork:false,pixelDuration:0,pixelBorder:0,pixelAt:now,
    lyricMixed:false,
    lyricTheme:0, empty:false, preset:0, knobTarget:'strip', storageFreeMb:86, firmware:'102601', displayBrightness:100, displayTimeout:0, lastTouch:now,
    use24:true, dateFormat:0, offsetMs:0, powerOnTimer:newTimer(8), powerOffTimer:newTimer(22),
    sleepAt:0, language:'简体中文', stack:[], settingsCursor:0, overlay:null, powerStarted:null,
    scenario:'desk', event:'模拟器已启动', lcdTheme:'air'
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
// Keep the VOL key legend and its short press on the same decision.
export function volumePressControlsSound(s) {
  return s.source==='USB' || !canControlPlayback(s) || s.muted || booting(s);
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
  const parts={yyyy:String(d.getFullYear()),mm:digits(d.getMonth()+1),dd:digits(d.getDate())};
  const format=dateFormats[s.dateFormat] ?? dateFormats[0];
  return format.replace(/yyyy|mm|dd/g,key=>parts[key]);
}
export function trackName(s) { return trackNames[s.trackIndex] || ''; }
export function temperatureText(s) {
  if(s.weatherC==null)return '无天气数据';
  return (s.temperatureUnit==='F'?Math.round(s.weatherC*9/5+32)+'°F':s.weatherC+'°C');
}
export function photoCount(s) { return albumList(s).length; }
export function photoOrderFor(s,album=s.album) {
  let sequence=albumList(s,album).map((_,i)=>i);
  // A fixed shuffle keeps prototype sessions and manual picks reproducible.
  if(s.photoOrder===1 && sequence.length>2) sequence=[...sequence.filter(i=>i%2===0),...sequence.filter(i=>i%2)];
  return s.photoReverse?sequence.reverse():sequence;
}
function advancePhoto(s,step) {
  const sequence=photoOrderFor(s), from=s.photoIndex;
  if(sequence.length)s.photoIndex=sequence[cycle(sequence.indexOf(s.photoIndex)+step,sequence.length)];
  // The slideshow theme animates the change from the previous photo.
  if(s.photoIndex!==from)s.photoShift={from,at:s.now,dir:step<0?-1:1};
}
// How long a slideshow theme takes to move to the next photo.
export const photoShiftMs=700;
// The dynamic light screen animates its preview while it is on screen.
export const photoMoving=(s,now=s.now)=>s.module==='photo' && !!s.photoShift && now-s.photoShift.at<photoShiftMs;
const optionsLabel = {clockMenu:'表盘',pixelMenu:'像素播放',faces:'表盘列表', albums:'当前播放', works:'选择作品', themes:'歌词效果', quick:'快捷操作', preset:'声音预设', calibrate:'手动校时', hour:'时', minute:'分', powerOnTimer:'定时开机', powerOffTimer:'定时待机', days:'重复日', language:'语言', bluetooth:'蓝牙', about:'关于', reset:'恢复出厂', confirmReset:'再次确认' };
// One popup for every confirmation: a local sheet over the page, the message
// on top and two buttons side by side, Cancel on the left.
export const confirmKinds={
  disconnect:{text:'断开连接？',action:'断开连接'},
  forget:{text:'取消配对？',action:'取消配对',danger:true},
  deletePhotos:{text:'删除所选照片？',action:'删除',danger:true},
  deletePhoto:{text:'删除这张照片？',action:'删除',danger:true},
  deleteFace:{text:'删除后可通过 App 下载使用',action:'删除',danger:true},
  reset:{text:'将清除本机模拟设置',action:'继续',danger:true},
  confirmReset:{text:'再次确认恢复出厂？',action:'恢复出厂',danger:true}
};
const newTitles={setupLanguage:'选择语言',photoMenu:'照片',browseAlbums:'选择相簿',photoGrid:'选择照片',photoView:'照片',photoSettings:'照片设置',photoSpeed:'播放速度',pixelDuration:'播放时长',pixelBorder:'播放边框'};
const secondsLabel=ms=>ms>=60000?'1 分钟':(ms/1000)+' 秒';
// Slideshow themes: how the full-screen photo moves to the next one, like the
// iPhone's slideshow themes but without zooming (screen.js PhotoTransition).
export const photoThemes=['溶解','推移','滑入','擦除','百叶窗','像素化'];
export const photoOrders=['顺序播放','打乱顺序'];
// Photo play modes on the overlay's third key, like a music player: single
// (repeat one photo), loop through the album, shuffle. Tapping cycles them.
export const photoModes=['单张播放','循环播放','随机播放'];
export const photoMode=s=>s.photoPaused?0:s.photoOrder===1?2:1;
// Pixel art fills a centred 128 × 128 square; the border fills the 16 px
// columns on either side.
// Eight play borders, shown as previews without names; the first is none.
export const borderNames=['无边框','氛围光','像素框','霓虹双线','扫描线','流光渐变','像素砖块','律动光柱'];
export const effectIcons=['breathe','flow','flash','rainbow','wave','sparkle','chase','beat'];
export const lightSpeeds=['最慢','慢','中','快','最快'];
export const dateFormats=['yyyy-mm-dd','dd-mm-yyyy','mm-dd-yyyy','yyyy.mm.dd','dd.mm.yyyy','mm.dd.yyyy','yyyy/mm/dd','dd/mm/yyyy','mm/dd/yyyy'];
export const screenTimeouts=[0,30,60];
// Values that used to cycle in place now open a short choice list: the row
// only shows a chevron, and the list marks the current value.
export const choices={
  dateFormat:{title:'日期格式',options:()=>dateFormats,get:s=>s.dateFormat,set:(s,i)=>{s.dateFormat=i;}},
  temperatureUnit:{title:'温度单位',raw:true,options:()=>['°C','°F'],get:s=>s.temperatureUnit==='F'?1:0,set:(s,i)=>{s.temperatureUnit=i?'F':'C';}},
  photoTheme:{title:'幻灯片主题',options:()=>photoThemes,get:s=>s.photoTheme,set:(s,i)=>{s.photoTheme=i;}}
};
export const eqOptions=s=>s.rules?.soundPresets?.length?s.rules.soundPresets:presets;
const photoSpeed=s=>s.photoSpeedMs ?? s.rules?.model?.photoIntervalMs ?? 5000;
export function settingsPanel() {
  return settingGroups.map((label,i)=>({kind:'link',label,key:settingKeys[i]}));
}
export function settingsFeature(s) {
  if(deckOf(s)==='light')return s.overlay.index>=2?'settings.rgb':'control.light';
  if(deckOf(s))return deckOf(s)==='eq'?'settings.sound':'control.source';
  if(s.module==='clock' && s.stack.some(layer=>layer.page==='clockSettings'))return 'settings.time';
  if(s.module!=='settings')return null;
  return {language:'settings.language',bluetooth:'settings.connection',about:'settings.system'}[s.stack[0]?.page] ?? 'module.settings';
}
export function menu(s) {
  if(deckOf(s))return {page:deckOf(s)+'Menu',title:s.overlay.title,rows:[],cursor:s.overlay.index,checked:-1};
  const layer=s.stack.at(-1);
  if (!layer && s.module!=='settings') return null;
  const page=layer?.page || 'settings';
  let rows=[], checked=-1, controls=null, title=null, raw=false;
  switch(page) {
    case 'settings': controls=settingsPanel(); rows=settingGroups; title='设置'; break;
    case 'bluetooth':
      rows=['自动连接',s.btConnected?'断开连接':s.btPaired?'已断开':'未连接',s.btPaired?'取消配对':'未配对'];
      controls=[{kind:'switch',on:s.btAutoConnect},{kind:'action',disabled:!s.btConnected},{kind:'action',disabled:!s.btPaired}];
      break;
    case 'quick': rows=[{clock:'表盘列表',photo:'选相簿',pixel:'选作品',lyrics:'歌词主题'}[s.module],...(s.module==='photo'?[s.photoPaused?'继续轮播':'停留此张']:[])]; break;
    // The face list: the header's right key is delete; in delete mode each
    // row carries a trash mark instead of the selected check.
    case 'faces': rows=installedFaces(s).map(f=>f.title); checked=layer.deleting?-1:s.clockFace; break;
    case 'clockMenu':rows=['表盘列表','温度单位','24 小时制','表盘设置'];break;
    case 'clockSettings':title='表盘设置';rows=['日期格式','设置时间','设置日期'];break;
    case 'timeWheel':title='设置时间';break;
    case 'dateWheel':title='设置日期';break;
    case 'photoMenu':rows=['我的照片','当前播放',photoModes[photoMode(s)],'照片设置'];break;
    case 'pixelMenu':rows=[categories[s.category],'播放时长','播放边框'];break;
    case 'choice': { const c=choices[layer.key]; rows=c.options(s); checked=c.get(s); title=c.title; raw=Boolean(c.raw); break; }
    case 'browseAlbums':rows=albums;break;
    // Inside an album the header shows its name and, at the right, the
    // multi-select key; picked photos are kept on the layer.
    case 'photoGrid':rows=albumList(s,s.browseAlbum).map(i=>photoNames[i]);title=albums[s.browseAlbum];break;
    case 'photoView':rows=['返回','从此张播放','删除照片'];title=albums[s.browseAlbum];break;
    case 'confirm': rows=['取消',confirmKinds[layer.key].action]; title=confirmKinds[layer.key].text; break;
    case 'photoSettings':
      // The play order is set on the photo overlay (single / loop / shuffle).
      rows=['播放速度','幻灯片主题','倒转顺序','显示时钟','显示天气'];
      controls=[{kind:'link',value:secondsLabel(photoSpeed(s))},{kind:'link',choice:'photoTheme'},
        {kind:'switch',on:s.photoReverse},{kind:'switch',on:s.photoClock},{kind:'switch',on:s.photoWeather}];
      break;
    case 'photoSpeed':rows=photoSpeeds.map(secondsLabel);checked=photoSpeeds.indexOf(photoSpeed(s));break;
    case 'pixelDuration':rows=pixelDurations.map(n=>n?secondsLabel(n):'播放一遍');checked=s.pixelDuration;break;
    case 'pixelBorder':rows=borderNames;checked=s.pixelBorder;break;
    case 'albums': rows=albums; checked=s.album; break;
    case 'works': rows=pixelItems(s).map(item=>item.name);checked=rows.length?s.work[s.category]:-1;break;
    case 'themes': rows=[...themes,mixedTheme]; checked=s.lyricMixed?themes.length:s.lyricTheme; break;
    // After the first-run language (1.5, Victor): get the app, with its
    // download QR code; the one key skips to the clock.
    case 'appPrompt': rows=['跳过']; title=appPromptTitle; break;
    case 'setupLanguage':case 'language': rows=localeList(s).map(l=>l.label);checked=page==='setupLanguage'?-1:localeList(s).findIndex(l=>l.id===s.locale);break;
    case 'about': {
      const total=s.rules?.model?.storageMb ?? 128;
      rows=['固件版本','剩余空间','恢复出厂'];
      controls=[{kind:'info',value:s.firmware},{kind:'info',value:Math.min(total,s.storageFreeMb)+' / '+total+' MB'},{kind:'action',danger:true}];
      break;
    }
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
    if(s.setupComplete){
      s.btAutoConnect=profile.btAutoConnect!==false;
      s.btPaired=profile.btPaired===true;
      if(Number.isSafeInteger(profile.offsetMs) && Number.isFinite(new Date(s.now+profile.offsetMs).getTime()))s.offsetMs=profile.offsetMs;
      if(Number.isInteger(profile.dateFormat) && dateFormats[profile.dateFormat])s.dateFormat=profile.dateFormat;
    }
    this.setFace(Math.max(0,installedFaces(s).findIndex(f=>f.id===profile?.faceId)));
    if(!s.setupComplete){s.playing=false;s.stack=[{page:'setupLanguage',cursor:0}];s.overlay=null;}
  }
  getProfile() {
    const {setupComplete,locale,faceId,btAutoConnect,btPaired,offsetMs,dateFormat}=this.state;
    return {setupComplete,locale,faceId,...(!btAutoConnect?{btAutoConnect}:{}),...(btPaired?{btPaired}:{}),
      ...(offsetMs?{offsetMs}:{}),...(dateFormat?{dateFormat}:{})};
  }
  setFace(i) {
    const face=installedFaces(this.state)[i];
    if(face){this.state.clockFace=i;this.state.faceId=face.id;}
  }
  reset(now) {
    // The LCD theme is a simulator preference: it survives resets and scenarios.
    const theme=this.state?.lcdTheme;
    this.state=makeState(now,this.rules);
    if(theme)this.state.lcdTheme=theme;
  }
  getState() {
    const {pixelLists,...state}=this.state;
    return {...structuredClone(state),pixelLists};
  }
  note(text, kind='toast', value, literal=false) {
    const s=this.state; this.closeDeck();s.event=text;
    s.overlay = s.screenOff || s.standby ? null : {text,kind,value,literal,until:s.now+(this.rules.overlayMs ?? 1000)};
    if(s.overlay && (kind==='sheet'||kind==='photoMode') && sheetPages.has(s.stack.at(-1)?.page)) {
      delete s.stack.at(-1).openedAt;
      s.overlay.keyAt=s.now;
      s.overlay.keyIndex=s.stack.at(-1).cursor;
    }
  }
  open(page,key,extra) {
    const s=this.state;
    s.stack.push({...(key?{page,key,cursor:0,scroll:0}:{page,cursor:0,scroll:0}),...extra});
    if(sheetPages.has(page))s.stack.at(-1).openedAt=s.now;
    const m=menu(s);
    if (m.checked>0) s.stack.at(-1).cursor=m.checked;
    if (page==='confirm') s.stack.at(-1).cursor=0;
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
    this.closeDeck();s.module=key; s.stack=[]; s.overlay=null;s.settingsCursor=0;
    if (key==='photo') s.photoAt=s.now;
    if (key==='pixel') s.pixelAt=s.now;
  }
  power(standby) {
    const s=this.state;
    this.closeDeck();s.bootAt=null;
    s.standby=standby; s.screenOff=false; s.playing=false; s.overlay=null; s.powerStarted=null;
    s.lastTouch=s.now; s.photoAt=s.now; s.event=standby?'已进入待机':'已唤醒设备';
    if(standby) {
      s.sleepAt=0;
      if(s.btConnected){s.btConnected=false;if(s.source==='BT')s.hasLyrics=false;}
    }else{
      s.btReconnectPaused=false;
      if(s.btAutoConnect && s.btPaired && s.btReachable)this.link('bt',true,true);
    }
  }
  dismissBluetoothDialog() {
    const s=this.state, dialog=s.stack.at(-1);
    if(dialog?.page==='confirm' && ['disconnect','forget'].includes(dialog.key))s.stack.pop();
  }
  // A phone (Bluetooth) or a computer (USB audio, UAC) connects or
  // disconnects. A new connection takes the speaker over; losing the one in
  // use pauses and falls back to the other if it is still connected. The
  // screen says what happened in a short toast with the connection's icon.
  link(kind,on,fromDevice=false) {
    const s=this.state, bt=kind==='bt', key=bt?'btConnected':'usbReady';
    if(kind!=='bt' && kind!=='uac')return;
    if(typeof on!=='boolean')on=!s[key];
    if(bt){
      // A manual disconnect does not put the simulated phone out of range.
      if(!fromDevice)s.btReachable=on;
      if(on)s.btPaired=true;
    }
    if(s[key]===on)return;
    // An incoming connection change invalidates a pending Bluetooth dialog.
    if(bt)this.dismissBluetoothDialog();
    s[key]=on;
    const mine=bt?'BT':'USB';
    if(on){s.source=mine;s.playing=false;s.progress=0;s.mediaRemainder=0;}
    else if(s.source===mine){s.playing=false;if(bt?s.usbReady:s.btConnected)s.source=bt?'USB':'BT';}
    s.hasLyrics=s.metadataAvailable && available(s);
    if(s.setupComplete && !booting(s) && !fromDevice)this.note((bt?'蓝牙':'USB 音频')+(on?'已连接':'已断开'),'link',{kind,on});
  }
  disconnect(forget=false) {
    const s=this.state;
    if(forget ? !s.btPaired : !s.btConnected)return;
    this.dismissBluetoothDialog();
    s.btReconnectPaused=true;
    this.link('bt',false,true);
    if(forget)s.btPaired=false;
    this.note(forget?'已取消配对':'蓝牙已断开','link',{kind:'bt',on:false,action:forget?'unpaired':'disconnected'});
  }
  setSource(key) {
    const s=this.state;
    if(s.source!==key) {s.source=key; s.playing=false; s.progress=0; s.mediaRemainder=0;s.hasLyrics=s.metadataAvailable && available(s);}
  }
  gesture(key) {
    const s=this.state;
    if(s.screenOff) {s.screenOff=false;s.lastTouch=s.now;return;}
    s.lastTouch=s.now;
    if(deckOf(s)){
      if(key==='back')return this.closeDeck();
      if(key==='left'||key==='right'){
        if(deckOf(s)==='light'&&s.overlay.index<2)return this.deckCommand(key==='left'?'less':'more');
        return this.deckCommand(key==='left'?'next':'prev');
      }
      if(key==='tap')return this.deckCommand('middle');
      return;
    }
    const layer=s.stack.at(-1);
    if ((key==='back'||key==='right') && layer) {
      // Back first leaves multi-select, then the page.
      if(layer.page==='photoGrid' && layer.selecting){layer.selecting=false;layer.picked=[];return;}
      if(layer.page==='faces' && layer.deleting){layer.deleting=false;return;}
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
    if(!layer && s.module==='settings') {
      if(key==='tap') return this.select(s.settingsCursor);
      return;
    }
    const m=menu(s);
    // A single photo: up and down page through the album, a tap on the photo
    // shows or hides the icon sheet at the top.
    if(m && m.page==='photoView') {
      const list=albumList(s,s.browseAlbum);
      if(key==='tap'){layer.sheet=!layer.sheet;return;}
      if((key==='up'||key==='down') && list.length){layer.index=cycle(layer.index+(key==='up'?1:-1),list.length);s.levelAt=s.now;}
      return;
    }
    // Choose album and the play borders turn whole screens of four: up and
    // down move a page.
    if(m && pagedGrids.has(m.page)) {
      if(key==='tap') return this.select(m.cursor);
      if(key==='up'||key==='down'){
        const per=gridSpecs[m.page].perPage, pages=Math.ceil(m.rows.length/per);
        const next=clamp(albumPage(s)+(key==='up'?1:-1),0,pages-1);
        if(next!==albumPage(s)){layer.cursor=next*per;layer.keyed=true;s.levelAt=s.now;}
      }
      return;
    }
    if(isClockWheel(m?.page))return;
    if(m && ['bluetooth','about','clockSettings'].includes(m.page) && (key==='up'||key==='down'))return;
    if(m) {
      if(key==='tap') return this.select(m.cursor);
      if(key==='up'||key==='down'){layer.keyed=true;layer.cursor=clamp(m.cursor+(key==='up'?1:-1),0,Math.max(0,m.rows.length-1));this.reveal();}
      return;
    }
    if(key==='tap') return this.open(modulePicker[s.module]);
    if(key==='hold') return this.open(s.module==='photo'?'albums':moduleSettings[s.module] ?? modulePicker[s.module]);
    if(key!=='up' && key!=='down') return;
    const step=key==='up'?1:-1;
    // Content pages show the same-level position rail briefly after a switch.
    s.levelAt=s.now;
    switch(s.module){
      case 'clock': this.setFace(cycle(s.clockFace+step,installedFaces(s).length));s.overlay=null;break;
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
    if(deckOf(s)){
      const before=s.overlay;
      this.deckCommand(key);
      // Touch releases keep a short afterglow. Swipes and hardware turns
      // enter deckCommand directly, without simulating a finger press.
      if(before!==s.overlay&&s.overlay&&['less','more','prev','next'].includes(key))s.overlay.stepKey=key;
      return;
    }
    if(key==='settings' && gearPages.has(m.page))return this.open(moduleSettings[s.module]);
    const layer=s.stack.at(-1);
    if(m.page==='photoGrid' && key==='select'){layer.selecting=!layer.selecting;layer.picked=[];return;}
    if(m.page==='faces' && key==='delete'){layer.deleting=!layer.deleting;return;}
    if(m.page==='photoGrid' && key==='delete' && layer.picked?.length)return this.open('confirm','deletePhotos');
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
  }
  select(i) {
    const s=this.state, m=menu(s);
    if(!m || !Number.isInteger(i) || i<0 || i>=m.rows.length) return;
    s.lastTouch=s.now;
    if(deckOf(s))return;
    if(m.page==='settings'){s.settingsCursor=i;return this.open(settingKeys[i]);}
    if(m.page==='bluetooth' && m.controls[i].disabled)return;
    s.stack.at(-1).cursor=i;
    const page=m.page, done=(msg)=>{s.stack=[];if(msg)this.note(msg);}, pop=(msg)=>{s.stack.pop();if(msg)this.note(msg);};
    switch(page) {
      case 'bluetooth':
        if(i===0){return toggleSetting(s,i,'btAutoConnect');}
        return this.open('confirm',i===1?'disconnect':'forget');
      case 'about':if(i===2)this.open('confirm','reset');return;
      case 'quick':
        if(i===0) return this.open({clock:'faces',photo:'albums',pixel:'works',lyrics:'themes'}[s.module]);
        if(s.module==='photo' && i===1) {s.photoPaused=!s.photoPaused;s.photoAt=s.now;return done(s.photoPaused?'已停留此张':'已继续轮播');}
        return;
      // In delete mode a row asks to delete that face; the last face stays,
      // it is the floor the clock always has to show.
      case 'faces':
        if(s.stack.at(-1).deleting){
          if(installedFaces(s).length<=1)return this.note('至少保留一个表盘');
          return this.open('confirm','deleteFace',{face:installedFaces(s)[i].id});
        }
        this.setFace(i);return done();
      // Watch face sheet: the unit and hour cycle switch in place and say
      // what they are now under the icons; list and gear open pages.
      case 'clockMenu':
        if(i===0)return this.open('faces');
        if(i===1){s.temperatureUnit=s.temperatureUnit==='F'?'C':'F';return this.note(s.temperatureUnit==='F'?'华氏度':'摄氏度','sheet');}
        if(i===2){s.use24=!s.use24;return this.note(s.use24?'当前为 24 小时制':'当前为 12 小时制','sheet');}
        return this.open('clockSettings');
      case 'clockSettings':
        if(i===0)return this.open('choice','dateFormat');
        return this.open(i===1?'timeWheel':'dateWheel');
      // Pixel sheet: the source switches in place (mine / recommended).
      case 'pixelMenu':
        if(i===0){
          s.category=cycle(s.category+1,categories.length);
          s.singleWork=false;s.pixelAt=s.now;
          return this.note(categories[s.category],'sheet');
        }
        return this.open(i===1?'pixelDuration':'pixelBorder');
      case 'confirm':return this.confirm(i===1);
      case 'choice':choices[s.stack.at(-1).key].set(s,i);return pop();
      // The overlay stays open after the single / slideshow toggle; its
      // feedback sits under the icons, and a tap on blank space closes it.
      case 'photoMenu':
        if(i===2){
          const next=(photoMode(s)+1)%photoModes.length;
          s.photoPaused=next===0;
          if(next)s.photoOrder=next===2?1:0;
          s.photoAt=s.now;
          return this.note(photoModes[next],'photoMode');
        }
        return this.open(['browseAlbums','albums',null,'photoSettings'][i]);
      case 'browseAlbums':s.browseAlbum=i;return this.open('photoGrid',null,{selecting:false,picked:[]});
      case 'photoGrid': {
        const layer=s.stack.at(-1), id=albumList(s,s.browseAlbum)[i];
        if(layer.selecting){layer.picked=layer.picked.includes(id)?layer.picked.filter(x=>x!==id):[...layer.picked,id];return;}
        return this.open('photoView',null,{index:i,sheet:true});
      }
      // Single photo sheet: back to the album, play the album from this photo, or delete it.
      case 'photoView': {
        const layer=s.stack.at(-1);
        if(i===0)return pop();
        if(i===2)return this.open('confirm','deletePhoto',{photo:albumList(s,s.browseAlbum)[layer.index]});
        s.album=s.browseAlbum;s.photoIndex=layer.index;s.photoPaused=false;s.photoAt=s.now;return done();
      }
      case 'albums':s.album=i;s.photoIndex=photoOrderFor(s)[0];s.photoAt=s.now;return done(albums[i]);
      case 'photoSettings':
        if(i===0)return this.open('photoSpeed');
        if(i===1)return this.open('choice','photoTheme');
        return toggleSetting(s,i,['photoReverse','photoClock','photoWeather'][i-2]);
      case 'photoSpeed':s.photoSpeedMs=photoSpeeds[i];s.photoAt=s.now;return pop();
      case 'pixelDuration':case 'pixelBorder':s[page]=i;s.pixelAt=s.now;return pop();
      case 'works':if(workCount(s)){s.work[s.category]=i;s.pixelAt=s.now;s.singleWork=true;}return done();
      case 'themes':if(i<themes.length){s.lyricTheme=i;s.lyricMixed=false;}else s.lyricMixed=true;return done();
      case 'appPrompt':return done();
      case 'setupLanguage':case 'language':
        s.locale=localeList(s)[i].id;s.language=m.rows[i];
        if(page==='setupLanguage'){s.setupComplete=true;s.module='clock';this.setFace(0);s.stack=[{page:'appPrompt',cursor:0}];return;}
        return pop('语言偏好 · '+s.language);
    }
  }
  // Confirmation popups: Cancel (left) closes the popup; the action (right)
  // runs it and returns to the page underneath, or further for a reset.
  confirm(ok) {
    const s=this.state, layer=s.stack.at(-1);
    if(layer?.page!=='confirm')return;
    s.stack.pop();
    if(!ok)return;
    switch(layer.key){
      case 'disconnect':return this.disconnect();
      case 'forget':return this.disconnect(true);
      case 'deletePhotos': {
        const grid=s.stack.at(-1);
        this.deletePhotos(grid?.picked ?? []);
        if(grid){grid.selecting=false;grid.picked=[];grid.cursor=0;grid.scroll=0;}
        return this.note('已删除');
      }
      case 'deletePhoto': this.deletePhotos([layer.photo]); s.stack.pop(); return this.note('已删除');
      case 'deleteFace': {
        const keep=s.faceId;
        s.removedFaces=[...s.removedFaces,layer.face];
        const at=installedFaces(s).findIndex(f=>f.id===keep);
        this.setFace(Math.max(0,at));
        const list=s.stack.at(-1);
        if(list)list.cursor=Math.min(list.cursor,installedFaces(s).length-1);
        return this.note('已删除');
      }
      case 'reset': return this.open('confirm','confirmReset');
      case 'confirmReset': {const region=s.region;this.reset(s.now);this.state.region=region;this.restoreProfile({});return;}
    }
  }
  /** Delete photos from the device: they leave every album. */
  deletePhotos(ids) {
    const s=this.state, playing=albumList(s)[s.photoIndex];
    s.library=s.library.filter(id=>!ids.includes(id));
    const list=albumList(s);
    s.photoIndex=Math.max(0,list.indexOf(playing));
    if(!list.includes(playing))s.photoIndex=Math.min(s.photoIndex,Math.max(0,list.length-1));
  }
  hardware(type,value) {
    const s=this.state;
    switch(type){
      case 'volume':case 'light': {
        if(!Number.isFinite(value) || !value) return;
        if(type==='light')return this.turnLight(value);
        s.volume=clamp(s.volume+Math.trunc(value),0,this.rules.model?.volumeMax ?? 16);
        s.muted=false;
        return this.note('音量','volume',s.volume);
      }
      case 'mute':s.muted=!s.muted;return this.note(s.muted?'已静音':'已恢复声音','mute');
      // The strip on / off now lives in the app; the knob turns it off at 0.
      case 'lamp':s.lightOn=!s.lightOn;if(s.lightOn&&!s.light)s.light=this.rules.model?.lightStep ?? 10;return this.note(s.lightOn?'已恢复灯光':'灯带已熄灭','lamp');
      // VOL press: play / pause a Bluetooth media session. USB audio from a
      // computer (games and any system sound) mutes and unmutes instead, and
      // so does a press with nothing to control (Victor, 2026-12-14).
      case 'volumePress':
        if(volumePressControlsSound(s))return this.hardware('mute');
        s.playing=!s.playing;return this.note(s.playing?'播放':'暂停','play');
      case 'lightPress':case 'eq':case 'source': {
        if(!s.setupComplete)return;
        const deck=type==='lightPress'?'light':type;
        if(deckOf(s)===deck)return this.shiftDeck(1);
        this.closeDeck();return this.showDeck(deck);
      }
      case 'sourceHold':
        if(!s.btConnected)return this.note('蓝牙未连接','link',{kind:'bt',on:false});
        return this.disconnect();
      case 'previous':case 'next':
        if(!available(s))return this.note('无可用媒体会话','track',type);
        s.trackIndex=cycle(s.trackIndex+(type==='next'?1:-1),trackNames.length);s.progress=0;s.mediaRemainder=0;
        if(s.lyricMixed)s.lyricTheme=cycle(s.lyricTheme+1,themes.length);
        // The fixture already knows whether lyrics exist. Do not schedule a
        // second message or flash the empty state while changing tracks.
        s.hasLyrics=s.metadataAvailable;
        return this.note(type==='next'?'下一首':'上一首','track',type);
      // Holding the VOL knob in standby starts the device: the boot animation
      // plays first, then the clock. Holding it while on goes to standby.
      // There is no separate power key and no short-press screen off (1.5).
      case 'powerHold':if(s.standby){this.power(false);s.bootAt=s.now;return;}if(booting(s))return;return this.power(true);
    }
  }
  closeDeck() {
    const s=this.state;
    if(deckOf(s)){
      s.overlay=null;
      if(s.module==='photo')s.photoAt=s.now;
      if(s.module==='pixel')s.pixelAt=s.now;
    }
    s.knobTarget='strip';
  }
  // These temporary controls never push a navigation frame.
  showDeck(deck,shift=0,changed=false) {
    const s=this.state;
    if(s.screenOff||!s.setupComplete)return;
    const prev=deckOf(s)===deck?s.overlay:null;
    const light=deck==='light',eq=deck==='eq';
    const target=s.knobTarget;
    const index=light?knobTargets.indexOf(target):eq?s.preset:Number(s.source==='BT');
    const title=light?knobLabels[index]:eq?'均衡器':'音源';
    const text=!light?(eq?eqOptions(s)[s.preset]:sourceName(s)):
      target==='static'?lightColorNames[s.lightColor]+'色':target==='dynamic'?lightLooks[s.lightEffect]:title;
    const value=light?[s.light,s.displayBrightness,s.lightColor,s.lightEffect][index]:index;
    const kind=light?['light','screenLight','static','dynamic'][index]:deck;
    // Continue from the visible pixels on a rapid press or reversal. A value
    // adjustment keeps the original transition clock and the same page.
    const slideAt=prev&&!shift?prev.slideAt:s.now;
    let offset=prev?.offset??0,frames=prev?.frames;
    if(prev&&shift){
      if(deck==='source')offset=shift+deckOffset(prev,s.now);
      else {
        frames=deckFrames(prev,s.now);
        const current=frames.find(page=>page.index===index);
        if(current)offset=current.x;
        else {
          const direction=Math.sign(shift);
          offset=direction+(direction>0?frames.at(-1):frames[0]).x;
          frames.push({index,x:offset});
          frames.sort((a,b)=>a.x-b.x);
        }
      }
    }
    s.event=text;s.lastTouch=s.now;
    s.overlay={deck,index,title,kind,text,value,at:s.now,until:s.now+knobTargetMs,slideAt,offset,frames,changed};
  }
  shiftDeck(delta) {
    const s=this.state,deck=deckOf(s);
    if(deck==='light'){
      s.knobTarget=knobTargets[cycle(knobTargets.indexOf(s.knobTarget)+delta,knobTargets.length)];
    }else if(deck==='eq'){
      s.preset=cycle(s.preset+delta,eqOptions(s).length);
    }else if(deck==='source'){
      delta=s.source==='USB'?1:-1;
      this.setSource(delta===1?'BT':'USB');
    }else return;
    this.showDeck(deck,delta,true);
  }
  turnLight(delta) {
    const s=this.state, model=this.rules.model;
    const step=model?.lightStep ?? 10;
    const ticks=Math.sign(delta)*Math.max(1,Math.round(Math.abs(delta)/step));
    if(deckOf(s)==='eq')return this.shiftDeck(ticks%eqOptions(s).length);
    if(deckOf(s)!=='light')this.closeDeck();
    const low=model?.rangeMin ?? 0, high=model?.rangeMax ?? 100;
    switch(s.knobTarget){
      case 'screen':s.displayBrightness=clamp(s.displayBrightness+delta,10,100);break;
      case 'strip':
        s.light=clamp(s.light+delta,low,high);s.lightOn=s.light>low;break;
      default:
        if(s.knobTarget==='static'){
          s.lightColor=cycle(s.lightColor+ticks,lightColors.length);s.lightMode=0;
        }else{
          s.lightEffect=cycle(s.lightEffect-1+ticks,effects.length)+1;s.lightMode=s.lightEffect;
        }
        s.lightOn=true;if(s.light<=low)s.light=Math.min(high,low+step);
    }
    this.showDeck('light',0,true);
  }
  slider({ratio}={}) {
    const s=this.state;
    if(!Number.isFinite(ratio)||!['strip','screen'].includes(s.knobTarget))return;
    const screen=s.knobTarget==='screen',m=this.rules.model;
    const lo=screen?10:m?.rangeMin??0,hi=screen?100:m?.rangeMax??100,step=m?.lightStep??10;
    const value=ratio>=1?hi:clamp(lo+step*Math.round(clamp(ratio,0,1)*(hi-lo)/step),lo,hi);
    this.turnLight(value-(screen?s.displayBrightness:s.light));
  }
  deckCommand(key) {
    const s=this.state,deck=deckOf(s);
    if(key==='prev'||key==='next'){
      const step=key==='prev'?-1:1;
      if(deck==='light')return this.turnLight(step*(this.rules.model?.lightStep??10));
      return this.shiftDeck(step);
    }
    if((deck==='light'||deck==='eq')&&/^page:\d+$/.test(key)){
      const index=Number(key.slice(5)),count=deck==='light'?knobTargets.length:eqOptions(s).length;
      if(index>=count)return;
      if(index!==s.overlay.index)return this.shiftDeck(index-s.overlay.index);
      s.overlay.until=s.now+knobTargetMs;
      return;
    }
    if(deck==='source' && (key==='USB'||key==='BT')){
      if(key!==s.source)return this.shiftDeck(1);
      s.overlay.until=s.now+knobTargetMs;return;
    }
    if(key==='middle'&&deck!=='light')return this.shiftDeck(1);
    if(deck!=='light')return;
    if(key==='middle'&&['static','dynamic'].includes(s.knobTarget))return this.turnLight(0);
    if(key==='less'||key==='more')return this.turnLight((key==='more'?1:-1)*(this.rules.model?.lightStep??10));
  }
  tick(now) {
    if(!Number.isFinite(now)) return;
    const s=this.state, dt=Math.max(0,now-s.now);s.now=now;
    if(s.overlay && now>=s.overlay.until){this.closeDeck();s.overlay=null;}
    if(s.photoShift && now-s.photoShift.at>=photoShiftMs)s.photoShift=null;
    if(s.bootAt!=null && now-s.bootAt>=bootMs){s.bootAt=null;s.lastTouch=now;s.photoAt=now;s.pixelAt=now;}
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
    if(s.displayTimeout && now-s.lastTouch>=s.displayTimeout*1000){this.closeDeck();s.screenOff=true;s.overlay=null;}
    if(s.playing){const total=s.mediaRemainder+dt;s.progress=(s.progress+Math.floor(total/1000))%180;s.mediaRemainder=total%1000;}
    const photoInterval=s.photoSpeedMs ?? this.rules.model?.photoIntervalMs ?? 5000;
    if(s.module==='photo' && !s.screenOff && !deckOf(s) && !s.photoPaused && !s.stack.length && now-s.photoAt>=photoInterval) {
      advancePhoto(s,Math.floor((now-s.photoAt)/photoInterval));s.photoAt=now;
    }
    if(s.module==='pixel' && !deckOf(s) && !s.singleWork && !s.screenOff && !s.stack.length && workCount(s)){
      const times=pixelItems(s).map(item=>pixelDurations[s.pixelDuration] || item.loop);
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
    const pixelMenuWasOpen=s.module==='pixel' && s.stack.length>0;
    if(type==='tick')this.tick(value);
    else if(type==='region'){
      if(typeof value!=='string' || !Object.hasOwn(regions,value))return this.getState();
      s.region=value;if(!moduleKeys(s).includes(s.module))this.changeModule('settings');
    } else if(type==='scenario'){
      if(typeof value!=='string' || !Object.hasOwn(scenarios,value))return this.getState();
      const profile=this.getProfile(), region=s.region;
      this.reset(s.now);const n=this.state;n.region=region;n.scenario=value;
      n.pixelLists=s.pixelLists;
      if(value==='first-boot')this.restoreProfile({});
      else this.restoreProfile(profile);
      if(!n.setupComplete)return this.getState();
      if(value==='bluetooth'){n.source='BT';n.btConnected=false;n.playing=false;n.module='photo';}
      if(value==='empty'){n.empty=true;n.usbReady=false;n.playing=false;n.hasLyrics=false;n.weatherC=null;n.module='pixel';}
      if(value==='no-metadata'){n.metadataAvailable=false;n.hasLyrics=false;n.weatherC=null;n.module=n.region==='lyrics-enabled'?'lyrics':'clock';}
      if(value==='night'){n.screenOff=true;n.module='clock';}
    } else if(type==='app'){
      // Settings that live in the phone app only: timers, one-off standby,
      // auto screen-off and screen brightness. The simulator's test bench
      // stands in for the app.
      if(value && typeof value==='object'){
        applyPixelUpdate(s,value);
        for(const name of ['powerOnTimer','powerOffTimer'])if(value[name] && typeof value[name]==='object'){
          const t=s[name], v=value[name];
          if(typeof v.enabled==='boolean')t.enabled=v.enabled;
          if(Number.isInteger(v.hour))t.hour=clamp(v.hour,0,23);
          if(Number.isInteger(v.minute))t.minute=clamp(v.minute,0,59);
          if(Array.isArray(v.days))t.days=v.days.filter(d=>Number.isInteger(d)&&d>=0&&d<7);
        }
        if([0,30,60].includes(value.sleepMinutes))s.sleepAt=value.sleepMinutes?s.now+value.sleepMinutes*60000:0;
        if([0,30,60].includes(value.displayTimeout)){s.displayTimeout=value.displayTimeout;s.lastTouch=s.now;}
        if(Number.isFinite(value.displayBrightness))s.displayBrightness=clamp(Math.round(value.displayBrightness),10,100);
      }
    } else if(type==='theme'){
      if(['lime','orange','night','ultra','air'].includes(value))s.lcdTheme=value;
    } else if(type==='pair'){
      // Test bench: the simulated phone pairs or disconnects from its own side.
      this.link('bt',typeof value==='boolean'?value:undefined);
    } else if(type==='link'){
      // Test bench: Bluetooth or USB audio (UAC) connects or disconnects.
      this.link(value?.kind,value?.on);
    } else if(type==='newUser'){
      // Test bench: a new user's first start, like a factory reset.
      const region=s.region;this.reset(s.now);this.state.region=region;this.restoreProfile({});
    } else if(type==='externalPlayback'){
      if(typeof value==='boolean' && canControlPlayback(s))s.playing=value;
    } else if(type==='powerHold')this.hardware(type,value);
    // During the boot animation only VOL reacts: it scales the animation and its sound.
    else if(booting(s)){if(type==='volume'||type==='mute')this.hardware(type,value);if(type==='volumePress')this.hardware('mute');}
    else if(!s.standby) {
      if(type==='slider' && deckOf(s)==='light')this.slider(value);
      else if(type==='module')this.changeModule(value);
      else if(type==='gesture')this.gesture(value);
      else if(type==='clockStep' && !s.screenOff && !deckOf(s))stepClock(s,value);
      else if(type==='select' && !s.screenOff)this.select(value);
      else if(type==='command' && !s.screenOff)this.command(value);
      else if(type==='scroll' && !s.screenOff)this.scrollList(Number(value));
      else this.hardware(type,value);
    }
    if(photoMenuWasOpen && this.state.module==='photo' && !this.state.stack.length)this.state.photoAt=this.state.now;
    if(pixelMenuWasOpen && this.state.module==='pixel' && !this.state.stack.length)this.state.pixelAt=this.state.now;
    return this.getState();
  }
}

