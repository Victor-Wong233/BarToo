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
export const gridPages=new Set(['photoMenu','photoGrid']);
const moduleSettings={clock:'clockSettings',photo:'photoSettings',pixel:'pixelSettings',lyrics:'lyricSettings'};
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
export const settingGroups = ['声音', '显示', 'RGB 灯光', '连接', '时间与定时', '系统'];
const settingKeys = ['sound', 'display', 'rgb', 'connection', 'time', 'system'];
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
    light:50, lightOn:true, color:0, lightMode:0, lightSpeed:2, source:'USB', btConnected:false,
    usbReady:true, playing:true, hasLyrics:true, metadataAvailable:true, pendingTrack:null, trackIndex:0, progress:0, mediaRemainder:0,
    setupComplete:true, locale:'zh-Hans',faceId:'digital',clockFace:0, temperatureUnit:'C',
    album:0, photoIndex:0, photoPaused:false, photoAt:now, browseAlbum:0,
    photoSpeedMs:null, photoTheme:0, photoOrder:0, photoReverse:false, photoClock:false, photoWeather:false,weatherC:22,
    category:0, work:[0,0], singleWork:false,pixelDuration:0,pixelBorder:0,pixelAt:now,
    lyricMixed:false,
    lyricTheme:0, empty:false, preset:0, displayBrightness:80, displayTimeout:0, lastTouch:now,
    use24:true, dateFormat:0, offsetMs:0, powerOnTimer:newTimer(8), powerOffTimer:newTimer(22),
    sleepAt:0, language:'简体中文', stack:[], settingsCursor:0, overlay:null, powerStarted:null,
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
const optionsLabel = {faces:'表盘列表', albums:'选择相簿', works:'选择作品', themes:'歌词主题', quick:'快捷操作', sound:'声音', display:'显示', rgb:'RGB 灯光', connection:'连接', time:'时间与定时', system:'系统', preset:'声音预设', volume:'音量', displayBrightness:'屏幕亮度', displayTimeout:'屏幕模式', light:'灯带亮度', lightMode:'灯光模式', color:'静态颜色', lightSpeed:'动态速度', source:'音源', bt:'蓝牙设备', dateFormat:'日期格式', calibrate:'手动校时', hour:'时', minute:'分', powerOnTimer:'定时开机', powerOffTimer:'定时待机', days:'重复日', sleepAt:'单次待机', language:'语言', about:'设备信息', version:'固件版本', reset:'恢复出厂', confirmReset:'再次确认' };
const enabled = b => b ? '开启' : '关闭';
const newTitles={setupLanguage:'选择语言',clockSettings:'表盘设置',temperature:'温度单位',photoMenu:'照片',browseAlbums:'我的照片',photoGrid:'选择照片',photoSettings:'照片设置',photoSpeed:'播放速度',photoTheme:'幻灯片主题',photoOrder:'显示顺序',categories:'像素分类',pixelSettings:'像素设置',pixelDuration:'播放时长',pixelBorder:'播放边框',lyricSettings:'歌词设置',lyricMode:'播放样式',lightEffect:'预设灯效'};
const secondsLabel=ms=>ms>=60000?'1 分钟':(ms/1000)+' 秒';
const photoThemes=['原图','相框'];
const borderNames=['无边框','细线','四角'];
const effects=['呼吸','流动'];
function settingsRows(s, page) {
  switch (page) {
    case 'sound': return ['声音预设', '音量 · '+s.volume, '静音 · '+enabled(s.muted)];
    case 'display': return ['屏幕亮度 · '+s.displayBrightness, s.displayTimeout?'自动息屏':'常亮', '立即息屏'];
    case 'rgb': return ['灯光 · '+enabled(s.lightOn),'灯带亮度 · '+s.light,'模式 · '+['静态','呼吸','流动'][s.lightMode],...(s.lightMode?['动态速度','预设灯效']:['静态颜色'])];
    case 'connection': return ['音源 · '+s.source,s.btConnected?'蓝牙 · 已连接':'蓝牙 · 未连接'];
    case 'time': return ['同步设备时间','手动校时',s.use24?'24 小时制':'12 小时制','日期格式','定时开机','定时待机','单次待机'];
    case 'system': return ['语言 · '+s.language,'设备信息','固件版本','恢复出厂'];
    default: return [];
  }
}
export function menu(s) {
  const layer=s.stack.at(-1);
  if (!layer && s.module!=='settings') return null;
  const page=layer?.page || 'settings';
  let rows=settingsRows(s,page), checked=-1;
  switch(page) {
    case 'settings': rows=settingGroups; break;
    case 'quick': rows=[{clock:'表盘列表',photo:'选相簿',pixel:'选作品',lyrics:'歌词主题'}[s.module],...(s.module==='photo'?[s.photoPaused?'继续轮播':'停留此张']:[])]; break;
    case 'faces': rows=faceList(s).map(f=>f.title); checked=s.clockFace; break;
    case 'clockSettings': rows=['日期格式',s.use24?'24 小时制':'12 小时制','温度单位']; break;
    case 'temperature': rows=['摄氏度','华氏度']; checked=s.temperatureUnit==='F'?1:0; break;
    case 'photoMenu':rows=['我的照片','切换相簿',s.photoPaused?'幻灯片播放':'播放单张','照片设置'];break;
    case 'browseAlbums':rows=albums;break;
    case 'photoGrid':rows=s.empty?[]:albumPhotos[s.browseAlbum].map((_,i)=>'照片 '+(i+1));checked=s.browseAlbum===s.album?s.photoIndex:-1;break;
    case 'photoSettings':rows=['播放速度','幻灯片主题','显示顺序','倒转顺序 · '+enabled(s.photoReverse),'显示时钟 · '+enabled(s.photoClock),'显示天气 · '+enabled(s.photoWeather)];break;
    case 'photoSpeed':rows=photoSpeeds.map(secondsLabel);checked=photoSpeeds.indexOf(s.photoSpeedMs ?? s.rules?.model?.photoIntervalMs ?? 5000);break;
    case 'photoTheme':rows=photoThemes;checked=s.photoTheme;break;
    case 'photoOrder':rows=['顺序播放','打乱顺序'];checked=s.photoOrder;break;
    case 'categories':rows=[...categories,'选择单件'];checked=s.singleWork?2:s.category;break;
    case 'pixelSettings':rows=['播放时长','播放边框'];break;
    case 'pixelDuration':rows=pixelDurations.map(n=>n?secondsLabel(n):'播放一遍');checked=s.pixelDuration;break;
    case 'pixelBorder':rows=borderNames;checked=s.pixelBorder;break;
    case 'lyricSettings':rows=['播放样式'];break;
    case 'lyricMode':rows=['固定样式','自动混合'];checked=Number(s.lyricMixed);break;
    case 'lightEffect':rows=effects;checked=s.lightMode?s.lightMode-1:-1;break;
    case 'albums': rows=albums; checked=s.album; break;
    case 'works': rows=workCount(s)?works[s.category]:[]; checked=workCount(s)?s.work[s.category]:-1; break;
    case 'themes': rows=themes; checked=s.lyricTheme; break;
    case 'preset': rows=s.rules?.soundPresets || presets; checked=s.preset; break;
    case 'volume': case 'light': {
      const low=s.rules?.model?.rangeMin ?? 0, high=s.rules?.model?.rangeMax ?? 100;
      rows=Array.from({length:high-low+1},(_,i)=>String(i+low)); checked=s[page]-low; break;
    }
    case 'displayBrightness': rows=Array.from({length:101},(_,i)=>String(i)); checked=s[page]; break;
    case 'lightSpeed': rows=['最慢','慢','中','快','最快']; checked=s.lightSpeed; break;
    case 'displayTimeout': rows=['常亮','自动息屏 · 30 秒','自动息屏 · 60 秒']; checked=[0,30,60].indexOf(s.displayTimeout); break;
    case 'lightMode': rows=['静态','呼吸','流动']; checked=s.lightMode; break;
    case 'color': rows=lampColors; checked=s.color; break;
    case 'source': rows=['USB 音频','蓝牙音频']; checked=s.source==='USB'?0:1; break;
    case 'bt': rows=s.btConnected?['断开当前设备','配对新设备']:['配对模拟手机']; break;
    case 'dateFormat': rows=['月 日','MM/DD','yyyy-mm-dd']; checked=s.dateFormat; break;
    case 'calibrate': { const d=new Date(s.now+s.offsetMs); rows=['小时 · '+digits(d.getHours()),'分钟 · '+digits(d.getMinutes())]; break; }
    case 'powerOnTimer': case 'powerOffTimer': {const t=s[page]; rows=['定时 · '+enabled(t.enabled),'小时 · '+digits(t.hour),'分钟 · '+digits(t.minute),'重复日 · '+t.days.length+' 天']; break;}
    case 'hour': case 'minute': { const owner=s.stack.at(-2)?.page; const d=new Date(s.now+s.offsetMs); checked=owner==='calibrate'?(page==='hour'?d.getHours():d.getMinutes()):s[owner]?.[page]; rows=Array.from({length:page==='hour'?24:60},(_,i)=>digits(i)); break; }
    case 'days': { const t=s[s.stack.at(-2)?.page]; rows=dayNames.map((name,i)=>(t.days.includes(i)?'● ':'○ ')+'星期'+name); break; }
    case 'sleepAt': rows=['关闭','30 分钟后','60 分钟后']; break;
    case 'setupLanguage':case 'language': rows=localeList(s).map(l=>l.label);checked=page==='setupLanguage'?-1:localeList(s).findIndex(l=>l.id===s.locale);break;
    case 'about': rows=['BarToo · 模拟设备','电竞音响']; break;
    case 'version': rows=['浏览器模拟固件','真机版本待接入']; break;
    case 'reset': rows=['将清除本机模拟设置','取消','继续']; break;
    case 'confirmReset': rows=['取消','确认恢复出厂']; break;
  }
  return {page,title:newTitles[page] || optionsLabel[page] || '设置',rows,checked,cursor:layer?.cursor ?? s.settingsCursor};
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
  open(page) {
    const s=this.state;
    s.stack.push({page,cursor:0});
    const m=menu(s);
    if (m.checked>0) s.stack.at(-1).cursor=m.checked;
    s.overlay=null;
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
    this.note(sourceName(s));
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
    if(!layer && (key==='left'||key==='right')) {
      const ids=moduleKeys(s);
      const pos=ids.indexOf(s.module)+(key==='left'?1:-1);
      return this.changeModule(ids[this.rules.model?.wrapModules===false?clamp(pos,0,ids.length-1):cycle(pos,ids.length)]);
    }
    const m=menu(s);
    if(m) {
      if(key==='tap') return this.select(m.cursor);
      if(key==='up'||key==='down') {
        const next=clamp(m.cursor+(key==='up'?1:-1),0,Math.max(0,m.rows.length-1));
        if(layer) layer.cursor=next; else s.settingsCursor=next;
      }
      return;
    }
    if(key==='tap') return this.open(modulePicker[s.module]);
    if(key==='hold') return this.open(s.module==='photo'?'albums':moduleSettings[s.module]);
    if(key!=='up' && key!=='down') return;
    const step=key==='up'?1:-1;
    switch(s.module){
      case 'clock': this.setFace(cycle(s.clockFace+step,faceList(s).length)); this.note(faceList(s)[s.clockFace].title);break;
      case 'photo': advancePhoto(s,step);s.photoAt=s.now;break;
      case 'pixel': s.work[s.category]=cycle(s.work[s.category]+step,workCount(s));s.pixelAt=s.now;break;
      case 'lyrics': s.lyricTheme=cycle(s.lyricTheme+step,themes.length);s.lyricMixed=false;this.note(themes[s.lyricTheme]);break;
    }
  }
  command(key) {
    const s=this.state,m=menu(s);
    if(!m)return;
    s.lastTouch=s.now;
    if(key==='settings' && ['faces','categories','themes'].includes(m.page))return this.open(moduleSettings[s.module]);
    if(key==='next'||key==='previous') {
      const step=gridPages.has(m.page)?4:2;
      const cursor=clamp((Math.floor(m.cursor/step)+(key==='next'?1:-1))*step,0,Math.max(0,m.rows.length-1));
      if(s.stack.length)s.stack.at(-1).cursor=cursor;
      return;
    }
    if(m.page==='settings'){
      const group=settingKeys[s.settingsCursor];
      if(key==='group')return this.open(group);
      if(key==='primary'){
        if(group==='rgb')return this.hardware('lamp');
        if(group==='time'){s.offsetMs=0;return this.note('已同步模拟主机时间');}
        return this.open({sound:'preset',display:'displayBrightness',connection:'source',system:'language'}[group]);
      }
      if(key==='brightness' && group==='rgb')return this.open('light');
    }
  }
  select(i) {
    const s=this.state, m=menu(s);
    if(!m || !Number.isInteger(i) || i<0 || i>=m.rows.length) return;
    s.lastTouch=s.now;
    if(s.stack.length) s.stack.at(-1).cursor=i; else s.settingsCursor=i;
    const page=m.page, done=(msg)=>{s.stack=[];if(msg)this.note(msg);}, pop=(msg)=>{s.stack.pop();if(msg)this.note(msg);};
    switch(page) {
      case 'settings': return this.open(settingKeys[i]);
      case 'quick':
        if(i===0) return this.open({clock:'faces',photo:'albums',pixel:'works',lyrics:'themes'}[s.module]);
        if(s.module==='photo' && i===1) {s.photoPaused=!s.photoPaused;s.photoAt=s.now;return done(s.photoPaused?'已停留此张':'已继续轮播');}
        return;
      case 'faces':this.setFace(i);return done(faceList(s)[i].title);
      case 'clockSettings':
        if(i===1){s.use24=!s.use24;return;}
        return this.open(i===0?'dateFormat':'temperature');
      case 'temperature':s.temperatureUnit=i?'F':'C';return pop(m.rows[i]);
      case 'photoMenu':
        if(i===2){s.photoPaused=!s.photoPaused;s.photoAt=s.now;return done();}
        return this.open(['browseAlbums','albums',null,'photoSettings'][i]);
      case 'browseAlbums':s.browseAlbum=i;return this.open('photoGrid');
      case 'photoGrid':s.album=s.browseAlbum;s.photoIndex=i;s.photoPaused=true;s.photoAt=s.now;return done();
      case 'albums':s.album=i;s.photoIndex=photoOrderFor(s)[0];s.photoAt=s.now;return done(albums[i]);
      case 'photoSettings':{
        if(i<3)return this.open(['photoSpeed','photoTheme','photoOrder'][i]);
        const key=['photoReverse','photoClock','photoWeather'][i-3];
        s[key]=!s[key];return;
      }
      case 'photoSpeed':s.photoSpeedMs=photoSpeeds[i];s.photoAt=s.now;return pop();
      case 'photoOrder':case 'photoTheme':s[page]=i;return pop();
      case 'categories':
        if(i===2)return this.open('works');
        s.category=i;s.singleWork=false;s.pixelAt=s.now;return done();
      case 'pixelSettings':return this.open(i?'pixelBorder':'pixelDuration');
      case 'pixelDuration':case 'pixelBorder':s[page]=i;s.pixelAt=s.now;return pop();
      case 'lyricSettings':return this.open('lyricMode');
      case 'lyricMode':s.lyricMixed=Boolean(i);return pop();
      case 'works':if(workCount(s)){s.work[s.category]=i;s.pixelAt=s.now;s.singleWork=true;}return done();
      case 'themes':s.lyricTheme=i;s.lyricMixed=false;return done(themes[i]);
      case 'sound': if(i<2)return this.open(['preset','volume'][i]); return this.hardware('mute');
      case 'display': if(i<2)return this.open(['displayBrightness','displayTimeout'][i]); s.screenOff=true;s.overlay=null;return;
      case 'rgb': if(i===0)return this.hardware('lamp'); return this.open(['','light','lightMode',s.lightMode?'lightSpeed':'color','lightEffect'][i]);
      case 'lightEffect':s.lightMode=i+1;return pop();
      case 'connection':return this.open(i===0?'source':'bt');
      case 'time':
        if(i===0){s.offsetMs=0;return this.note('已同步模拟主机时间');}
        if(i===2){s.use24=!s.use24;return this.note(s.use24?'24 小时制':'12 小时制');}
        return this.open(['','calibrate','','dateFormat','powerOnTimer','powerOffTimer','sleepAt'][i]);
      case 'system':return this.open(['language','about','version','reset'][i]);
      case 'color':s.color=i;return;
      case 'volume':case 'light':case 'displayBrightness':case 'lightSpeed':case 'lightMode':case 'dateFormat':
        s[page]=['light','volume'].includes(page)?Number(m.rows[i]):i;if(page==='volume')s.muted=false;if(page==='light')s.lightOn=true;return pop(m.rows[i]);
      case 'preset':s.preset=i;return this.note('试听 · '+m.rows[i]);
      case 'displayTimeout':s.displayTimeout=[0,30,60][i];return pop(m.rows[i]);
      case 'source':this.setSource(i===0?'USB':'BT');s.stack.pop();return;
      case 'bt':s.btConnected=!s.btConnected || i===1;if(s.source==='BT'){s.hasLyrics=s.btConnected&&s.metadataAvailable;if(!s.btConnected){s.playing=false;s.pendingTrack=null;}}return pop(s.btConnected?'模拟手机已连接':'已断开蓝牙');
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
      case 'sleepAt':s.sleepAt=i?s.now+(i===1?30:60)*60000:0;return pop(m.rows[i]);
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
      case 'mute':s.muted=!s.muted;return this.note(s.muted?'已静音':'已恢复声音');
      case 'lamp':s.lightOn=!s.lightOn;return this.note(s.lightOn?'已恢复灯光':'灯带已熄灭');
      case 'source':return this.setSource(s.source==='USB'?'BT':'USB');
      case 'previous':case 'next':
        if(!available(s))return this.note('无可用媒体会话');
        s.trackIndex=cycle(s.trackIndex+(type==='next'?1:-1),trackNames.length);s.progress=0;s.mediaRemainder=0;
        if(s.lyricMixed)s.lyricTheme=cycle(s.lyricTheme+1,themes.length);
        this.note(type==='next'?'下一首':'上一首');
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
      else this.hardware(type,value);
    }
    if(photoMenuWasOpen && this.state.module==='photo' && !this.state.stack.length)this.state.photoAt=this.state.now;
    return this.getState();
  }
}

