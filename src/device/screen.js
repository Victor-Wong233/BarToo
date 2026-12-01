import { albums, albumPhotos, categories, clockText, clockPeriod, colorValues, dateText, dialRatio, menu, moduleKeys, modules, photoCount, presets, trackName, temperatureText, workCount, workFrame, works, gridPages,settingGroups, faceList } from './model.js';
import { pixelText, textWidth } from './lcd-text.js';
import { localizeDevice } from './device-words.js';

const gold='var(--lcd-accent,#ffbf63)', fg='var(--lcd-text,#f6f0d9)', gray='var(--lcd-muted,#abab99)', panel='var(--lcd-selection,#20352f)';
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rect=(x,y,w,h,c,rx=0, extra='')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'" rx="'+rx+'" '+extra+'/>';
const lcdIcons={
  volume:'<path d="M1 5h3l4-3v12l-4-3H1z"/><path d="M11 5q3 3 0 6m2-8q5 5 0 10"/>',
  mute:'<path d="M1 5h3l4-3v12l-4-3H1z"/><path d="m11 6 4 4m0-4-4 4"/>',
  light:'<circle cx="8" cy="8" r="3"/><path d="M8 1v2m0 10v2M1 8h2m10 0h2M3 3l1.5 1.5m7 7L13 13m0-10-1.5 1.5m-7 7L3 13"/>'
};
function lcdIcon(kind,x,y) {
  const attribute=kind==='mute'?'data-status-icon':'data-feedback-icon';
  return '<g '+attribute+'="'+kind+'" transform="translate('+x+' '+y+')" fill="none" stroke="'+gold+'" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">'+lcdIcons[kind]+'</g>';
}
function knobMeter(s,o) {
  const top=s.muted?24:6, bottom=112, railY=top+26, railHeight=bottom-railY;
  const fill=railHeight*dialRatio(s,o.value);
  return rect(106,top,54,122-top,'#263b33',4)+lcdIcon(o.kind,112,top+5)+pixelText(128,top+18,say(s,o.text),fg,{maxWidth:32})
    +rect(116,railY,7,railHeight,'#526250',3,'data-meter-track=""')
    +rect(116,bottom-fill,7,fill,gold,3,'data-meter-fill=""')
    +pixelText(152,bottom,o.value,gold,{anchor:'end',attribute:'data-meter-value=""'});
}
function pixelArt(pattern,x,y,size,color) {
  let out='';
  for(let r=0;r<pattern.length;r++)for(let c=0;c<pattern[r].length;c++)if(pattern[r][c]==='1')out+=rect(x+c*size,y+r*size,size-1,size-1,color);
  return out;
}
const say=(s,text)=>localizeDevice(String(text),s.locale ?? 'zh-Hans');
const line=(x1,y1,x2,y2,color,width=1)=>'<line x1="'+Math.round(x1)+'" y1="'+Math.round(y1)+'" x2="'+Math.round(x2)+'" y2="'+Math.round(y2)+'" stroke="'+color+'" stroke-width="'+width+'"/>';
function clockArtwork(s){
  const d=new Date(s.now+s.offsetMs), str=clockText(s);
  const week=new Intl.DateTimeFormat(s.locale||'zh-Hans',{weekday:'short'}).format(d);
  const header=s.dateFormat===0?week+' / '+String(d.getMonth()+1).padStart(2,'0')+'.'+String(d.getDate()).padStart(2,'0'):week;
  const date=dateText(s);
  const face=faceList(s)[s.clockFace]?.id ?? 'digital';
  const bg=rect(0,0,160,128,'#171b17');
  if(face==='stacked')return bg+rect(76,14,2,100,gold)+pixelText(8,59,str.slice(0,2),fg,{scale:4,maxWidth:65})+
    pixelText(87,107,str.slice(3),gold,{scale:4,maxWidth:67})+pixelText(87,26,week,gray,{maxWidth:64});
  if(face==='analog'){
    let dial='';
    for(let k=0;k<12;k++){
      const angle=k/6*Math.PI, x=Math.sin(angle),y=-Math.cos(angle);
      dial+=line(80+39*x,52+39*y,80+44*x,52+44*y,gray,k%3?1:3);
    }
    const hand=(angle,length,color,width)=>line(80,52,80+Math.sin(angle)*length,52-Math.cos(angle)*length,color,width);
    return bg+dial+hand((d.getHours()%12+d.getMinutes()/60)*Math.PI/6,22,fg,4)+hand(d.getMinutes()*Math.PI/30,35,gold,2)+rect(78,50,5,5,gold)+pixelText(80,118,str,fg,{anchor:'middle'});
  }
  if(face==='calendar')return bg+rect(8,8,66,18,panel)+rect(8,28,66,72,'#24302b')+
    pixelText(41,22,String(d.getMonth()+1),gold,{anchor:'middle'})+pixelText(41,77,String(d.getDate()),fg,{anchor:'middle',scale:3,maxWidth:58})+
    pixelText(80,47,week,gray,{maxWidth:72})+pixelText(80,77,str,gold,{scale:2,maxWidth:72})+pixelText(8,118,date,fg);
  if(face==='seconds'){
    let progress='';
    for(let i=0;i<60;i++)progress+=rect(6+(i%30)*5,92+Math.floor(i/30)*8,3,5,i<=d.getSeconds()?gold:'#344139');
    return bg+pixelText(12,26,date,gray)+pixelText(12,76,str,fg,{scale:3,maxWidth:107})+
      pixelText(150,76,String(d.getSeconds()).padStart(2,'0'),gold,{anchor:'end',scale:2,maxWidth:34})+progress;
  }
  if(face==='status')return bg+pixelText(9,21,date,gray,{maxWidth:77})+pixelText(88,21,say(s,temperatureText(s)),fg,{maxWidth:s.muted?44:68})+pixelText(9,75,str,gold,{scale:4,maxWidth:144})+
    rect(8,90,144,1,'#566459')+pixelText(9,114,s.source,fg,{maxWidth:50})+pixelText(63,114,'VOL '+s.volume,fg,{maxWidth:86});
  return bg+pixelText(12,20,header,'#adae95')+pixelText(12,78,str,gold,{scale:4,maxWidth:144})+
    rect(12,94,136,1,'#4d5141')+pixelText(12,113,date,'#d3ceba');
}
function clock(s) {
  const ink=clockArtwork(s), period=clockPeriod(s);
  if(!period)return ink;
  const position={stacked:[58,112],analog:[151,118],calendar:[151,118],seconds:[s.muted?129:151,26],status:[151,87]};
  const [x,y]=position[s.faceId] ?? [149,113];
  return ink+pixelText(x,y,period,gray,{anchor:'end',maxWidth:48});
}
function photo(s){
  if(!photoCount(s))return emptyScreen(say(s,'空相簿'),say(s,'去 App 添加照片'));
  const i=albumPhotos[s.album][s.photoIndex],colors=[['#efd391','#e6bc73','#b08259','#665246'],['#adcfc3','#ffe1a3','#709886','#3f6259'],['#d6aaaa','#ffe3c4','#ad7d86','#6f536d'],['#90a7bc','#f5d2ac','#677992','#3a515e']][i];
  const frame=s.photoTheme?'<rect x="2" y="2" width="156" height="124" stroke="#e5d9ab" stroke-width="4" fill="none"/>':'';
  const time=[clockText(s),clockPeriod(s)].filter(Boolean).join(' ');
  return rect(0,0,160,128,colors[0])+'<circle cx="'+(117-i*13)+'" cy="32" r="14" fill="'+colors[1]+'"/><path d="M0 94L35 54l35 24 40-38 50 42v46H0Z" fill="'+colors[2]+'"/><path d="M0 96l47-20 33 15 43-16 37-6v59H0Z" fill="'+colors[3]+'"/>'+ (i===1?'<path d="m59 80 16-13 17 13Z" fill="#a5654d"/>'+rect(64,80,21,15,'#e7c58d'):'')+frame+
    (s.photoClock?rect(4,4,Math.min(126,Math.max(50,textWidth(time)+7)),19,'#27342c')+pixelText(7,19,time,fg,{maxWidth:120}):'')+
    (s.photoWeather?rect(4,26,146,19,'#27342c')+pixelText(7,41,s.weatherC==null?say(s,'无天气数据'):say(s,'示例天气')+' '+temperatureText(s),fg,{maxWidth:140}):'')+
    pixelText(8,119,say(s,albums[s.album])+'  '+(s.photoIndex+1)+'/'+photoCount(s),'#fff4dc');
}
function emptyScreen(a,b){return rect(0,0,160,128,'#1c312d')+pixelText(80,60,a,fg,{anchor:'middle'})+pixelText(80,84,b,gray,{anchor:'middle'});}
const creatures=[
  ['01000010','11100111','11111111','11111111','10111101','11100111','01111110'],
  ['00011100','00111110','01110011','01111111','11111110','10011100','01100000'],
  ['00011000','00111100','01111110','01011010','01111110','11011011','01000010'],
  ['01111110','10000001','10111101','10000001','11001111','10000101','01111110']
];
function pixel(s){
  if(!workCount(s))return emptyScreen(say(s,categories[s.category]),say(s,'在 App 添加作品'));
  const id=s.work[s.category], original=creatures[s.category===0?id:id===0?0:id+1];
  const pattern=workFrame(s)?original.map(row=>row.slice(1)+row[0]):original;
  const border=s.pixelBorder===1?'<rect x="2" y="2" width="156" height="124" fill="none" stroke="'+gold+'"/>':s.pixelBorder===2?'<path d="M2 18V2h16m124 0h16v16m0 92v16h-16m-124 0H2v-16" fill="none" stroke="'+gold+'" stroke-width="2"/>':'';
  return rect(0,0,160,128,'#18312a')+border+pixelText(9,17,say(s,categories[s.category]),'#a7bb9d')+pixelArt(pattern,52,28,7,s.category===0?'#89c8ac':gold)+pixelText(9,112,works[s.category][id],fg,{maxWidth:112})+pixelText(151,112,(s.category+1)+'/2',gray,{anchor:'end'});
}
function lyrics(s) {
  if(!s.hasLyrics || (s.source==='BT'&&!s.btConnected))return emptyScreen(say(s,'暂无歌词'),say(s,'当前音源暂无歌词'));
  const lines=['晚风经过窗边','城市慢慢亮起','把今夜留给你'], idx=Math.floor(s.progress/6)%lines.length;
  const mode=s.lyricTheme;
  return rect(0,0,160,128,['#162b26','#55392e','#282b32'][mode])+pixelText(10,24,'♫  '+trackName(s),'#beccba')+pixelText(10,63,lines[idx],gold,{scale:mode===2?1:2,maxWidth:142})+pixelText(10,87,lines[(idx+1)%lines.length],fg)+rect(10,109,140,2,'#566459')+rect(10,109,Math.round(s.progress/180*140),2,gold);
}
const defaultLayout={headerHeight:36,backWidth:36,actionWidth:36,contentX:4,contentY:40,rowHeight:38,rowGap:4,gridCellWidth:74,gridColumnGap:4};
const area=(key,body)=>'<g data-sketch-region="'+key+'">'+body+'</g>';
const action=(name,x,y,w,h,body)=>'<g '+name+'>'+rect(x,y,w,h,'transparent')+body+'</g>';
const graphemes=new Intl.Segmenter(undefined,{granularity:'grapheme'});
const words=new Intl.Segmenter(undefined,{granularity:'word'});
function splitLabel(value,width) {
  if(textWidth(value)<=width)return [value,''];
  let first='';
  for(const {segment} of words.segment(value)){
    if(textWidth((first+segment).trimEnd())>width)break;
    first+=segment;
  }
  if(!first.trim()){
    for(const {segment} of graphemes.segment(value)){
      if(textWidth(first+segment)>width)break;
      first+=segment;
    }
  }
  return [first.trimEnd(),value.slice(first.length).trimStart()];
}
function labelBlock(x,top,value,color,width,elapsed=0,firstInset=0) {
  if(!firstInset && textWidth(value)<=width)return pixelText(x,top+23,value,color,{maxWidth:width});
  // Keep the device font at 1×. Each frame uses two complete native lines.
  // Translations that need more space continue in the same stationary target.
  let remaining=value;
  const frames=[];
  do {
    const [first,tail]=splitLabel(remaining,width-firstInset);
    const [second,rest]=splitLabel(tail,width);
    frames.push([first,second]);
    if(rest===remaining)break;
    remaining=rest;
  } while(remaining);
  const frame=Math.floor(Math.max(0,elapsed)/2400)%frames.length;
  const [first,second]=frames[frame];
  const ink=pixelText(x+firstInset,top+14,first,color,{maxWidth:width-firstInset})+
    pixelText(x,top+31,second,color,{maxWidth:width});
  if(frames.length===1)return ink;
  let marks='';
  for(let i=0;i<frames.length;i++)marks+=rect(x+i*5,top+34,3,1,i===frame?color:gray);
  return '<g data-label-full="'+esc(value)+'" data-label-frame="'+frame+'" data-label-frames="'+frames.length+'">'+ink+marks+'</g>';
}
function faceThumb(id,x,y) {
  const bg=rect(x,y,32,26,'#101c18',2);
  const bar=(a,b,w,h,c=gold)=>rect(x+a,y+b,w,h,c);
  let ink='';
  if(id==='digital')ink=pixelText(x+2,y+18,'10:08',gold,{maxWidth:29});
  if(id==='stacked')ink=bar(4,5,10,6)+bar(17,15,10,6)+bar(15,3,1,20,gray);
  if(id==='analog')ink='<circle cx="'+(x+16)+'" cy="'+(y+13)+'" r="10" fill="none" stroke="'+gray+'"/>'+line(x+16,y+13,x+20,y+7,gold,2)+line(x+16,y+13,x+10,y+11,fg,2);
  if(id==='calendar')ink=bar(4,3,24,5)+pixelText(x+8,y+21,'26',fg);
  if(id==='seconds')ink=bar(5,7,19,7)+bar(4,19,23,2,gray)+bar(4,19,11,2);
  if(id==='status')ink=bar(4,4,22,8)+bar(4,17,9,4,gray)+bar(16,17,10,4,fg);
  return bg+ink;
}
function header(s,m,g) {
  const back=m.page!=='setupLanguage' && m.page!=='settings';
  const gear=['faces','categories','themes'].includes(m.page);
  const bw=g.backWidth, aw=g.actionWidth, height=g.headerHeight;
  const left=back?bw+2:4;
  const title=m.page==='settings'?settingGroups[s.settingsCursor]:m.title;
  let out=rect(0,0,160,height,'#192c28');
  if(back)out+=action('data-screen-back="1"',0,0,bw,height,'<path d="M21 11l-7 7 7 7" fill="none" stroke="'+fg+'" stroke-width="3"/>');
  if(gear)out+=action('data-screen-command="settings"',160-aw,0,aw,height,'<g fill="none" stroke="'+fg+'" stroke-width="2"><circle cx="142" cy="18" r="6"/><circle cx="142" cy="18" r="2"/><path d="M142 8v5m0 10v5m-10-10h5m10 0h5m-17-7 3 4m8 7 3 3m0-14-3 4m-8 7-3 3"/></g>');
  const right=(gear?160-aw:160)-(s.muted?28:2);
  out+=labelBlock(left,0,say(s,title),fg,right-left,s.now-s.lastTouch);
  return area('header',out);
}
function settingsHome(s,g){
  const group=s.settingsCursor, primary=['声音预设','屏幕亮度','灯光 · '+(s.lightOn?'开启':'关闭'),'音源 · '+s.source,'同步设备时间','语言 · '+s.language][group];
  const row=(cmd,y,x,w,title)=>action('data-screen-command="'+cmd+'"',x,y,w,g.rowHeight,
    rect(x,y,w,g.rowHeight,panel,3)+labelBlock(x+5,y,say(s,title),fg,w-10,s.now-s.lastTouch));
  const full=160-2*g.contentX, y2=g.contentY+g.rowHeight+g.rowGap;
  let out=row('primary',g.contentY,g.contentX,full,primary);
  if(group===2){
    out+=row('brightness',y2,g.contentX,g.gridCellWidth,'亮度 · '+s.light)+row('group',y2,g.contentX+g.gridCellWidth+g.gridColumnGap,g.gridCellWidth,'更多');
  }else out+=row('group',y2,g.contentX,full,'更多');
  for(let i=0;i<6;i++)out+=rect(59+i*7,124,4,2,i===group?gold:gray);
  return out;
}
const photoSymbols=['M1 19V4h7l3 3h11v12z','M3 4h15v13H3z M8 20h14V8','M3 3v18l17-9z','M2 6h19M2 12h19M2 18h19M7 3v6m9 0v6M8 15v6'];
function list(s,m){
  const g=s.rules?.wireframeLayout ?? defaultLayout;
  let body='';
  if(m.page==='settings')body=settingsHome(s,g);
  else {
    const grid=gridPages.has(m.page), capacity=grid?4:2;
    const start=Math.floor(m.cursor/capacity)*capacity;
    for(let i=start;i<Math.min(m.rows.length,start+capacity);i++){
      const slot=i-start;
      const x=g.contentX+(grid?(slot%2)*(g.gridCellWidth+g.gridColumnGap):0);
      const y=g.contentY+(grid?Math.floor(slot/2):slot)*(g.rowHeight+g.rowGap);
      const w=grid?g.gridCellWidth:160-2*g.contentX, h=g.rowHeight;
      const selected=i===m.checked,focus=i===m.cursor;
      let ink=rect(x,y,w,h,focus?panel:'#172923',2), tx=x+6, baseline=y+23;
      if(m.page==='faces'){ink+=faceThumb(faceList(s)[i].id,x+3,y+6);tx=x+40;}
      if(m.page==='color'){ink+=rect(x+5,y+11,16,15,colorValues[i],2,'data-color-swatch="'+i+'"');tx=x+26;}
      if(m.page==='photoMenu'){
        ink+='<path d="'+photoSymbols[i]+'" transform="translate('+(x+3)+' '+(y+1)+') scale(.7)" fill="none" stroke="'+gold+'" stroke-width="2"/>';
        baseline=y+32;
      }
      if(m.page==='photoGrid'){
        const f=albumPhotos[s.browseAlbum][i];
        ink+=rect(x+3,y+3,24,15,['#c59c72','#7ea49b','#c68e89','#8c92b4'][f])+line(x+4,y+16,x+13,y+8,fg,2)+line(x+13,y+8,x+24,y+16,fg,2);baseline=y+32;
      }
      const raw=['language','setupLanguage','works'].includes(m.page) || (m.page==='preset' && !presets.includes(m.rows[i]));
      const label=raw?m.rows[i]:say(s,m.rows[i]);
      const width=x+w-tx-(selected?16:4);
      if(grid && textWidth(label)<=width)ink+=pixelText(tx,baseline,label,focus?gold:fg,{maxWidth:width});
      else {
        const inset=m.page==='photoMenu'?15:m.page==='photoGrid'?24:0;
        ink+=labelBlock(tx,y,label,focus?gold:fg,width,s.now-s.lastTouch,inset);
      }
      if(selected)ink+=pixelText(x+w-4,baseline,'✓',gold,{anchor:'end'});
      body+=action('data-action-row="'+i+'"',x,y,w,h,ink);
    }
    if(!m.rows.length)body+=pixelText(80,82,say(s,m.page==='works'?'在 App 添加作品':'空相簿'),gray,{anchor:'middle'});
    const pages=Math.ceil(m.rows.length/capacity);
    if(pages>1){
      body+=rect(4,124,152,2,'#35483f')+rect(4+Math.floor(start/capacity*152/pages),124,Math.max(2,Math.floor(152/pages)),2,gold);
    }
  }
  return rect(0,0,160,128,'#152522')+header(s,m,g)+area('content',body);
}
function toast(message) {
  const maxWidth=138;
  if(textWidth(message)<=maxWidth)return rect(6,97,148,25,'#293a32',3)+pixelText(12,114,message,fg,{maxWidth});
  const [first,second]=splitLabel(message,maxWidth);
  return rect(6,78,148,44,'#293a32',3)+pixelText(12,95,first,fg,{maxWidth})
    +pixelText(12,114,second,fg,{maxWidth});
}
function base(s) {return ({clock,photo,pixel,lyrics}[s.module]||clock)(s);}
export function screenMarkup(s, progress=null, {sketch=false}={}) {
  const m=menu(s);let inside='';
  if(!s.screenOff&&!s.standby){
    inside=m?list(s,m):area('content',base(s));
    if(s.muted){
      const gear=m && ['faces','categories','themes'].includes(m.page);
      const x=gear?160-(s.rules?.wireframeLayout?.actionWidth ?? defaultLayout.actionWidth)-25:134;
      inside+='<g data-status-muted="" data-sketch-region="feedback" style="pointer-events:none">'+rect(x,2,23,20,'#22312a',4)+lcdIcon('mute',x+3,4)+'</g>';
    }
    if(progress!==null){
      inside+='<g data-power-progress="" data-sketch-region="feedback" pointer-events="none">'+rect(6,82,148,40,'#293a32',3)+pixelText(12,99,say(s,'按住待机'),fg)+rect(12,108,135,4,'#586558')+rect(12,108,Math.round(135*progress),4,gold)+'</g>';
    }else if(s.overlay){
      const o=s.overlay;
      inside+='<g class="bt-feedback" data-sketch-region="feedback" data-feedback-overlay="" data-feedback-kind="'+esc(o.kind)+'" pointer-events="none">';
      if(['volume','light'].includes(o.kind)){
        inside+=knobMeter(s,o);
      }else inside+=toast(o.literal?o.text:say(s,o.text));
      inside+='</g>';
    }
  }
  // The drawing uses the source board's 160 × 128 coordinate grid. Fit the
  // entire grid inside the configured viewport without cropping touch targets.
  const {width=160,height=128}=s.rules?.screen || {};
  const appearance=s.rules?.appearance ?? {};
  const palette=['accent','text','muted','selection'].filter(key=>/^#[0-9a-f]{6}$/i.test(appearance[key])).map(key=>'--lcd-'+key+':'+appearance[key]).join(';');
  if(sketch && !s.screenOff && !s.standby){
    const g=s.rules?.wireframeLayout ?? defaultLayout;
    inside+='<g data-sketch-guides="" pointer-events="none" fill="none" stroke="#9edaba" stroke-dasharray="2 2"><rect x="1" y="1" width="158" height="126"/>'+(m?'<path d="M0 '+g.headerHeight+'h160"/>':'')+'</g>';
  }
  return '<svg width="'+Number(width)+'" height="'+Number(height)+'" viewBox="0 0 160 128" data-device-page="'+esc(m?.page ?? s.module)+'" data-device-module="'+esc(s.module)+'" data-setup-complete="'+Boolean(s.setupComplete)+'" style="'+palette+'" preserveAspectRatio="xMidYMid meet" aria-hidden="true">'+rect(0,0,160,128,'#080c0b')+inside+'</svg>';
}
export function screenLabel(s){
  if(s.standby || s.screenOff)return say(s,s.standby?'待机':'息屏');
  const m=menu(s);
  if(!m)return say(s,modules[s.module])+' · '+(moduleKeys(s).indexOf(s.module)+1)+'/'+moduleKeys(s).length;
  if(m.page==='settings')return say(s,m.title)+' · '+(s.settingsCursor+1)+'/'+settingGroups.length;
  const capacity=gridPages.has(m.page)?4:2, pages=Math.ceil(m.rows.length/capacity);
  return say(s,m.title)+(pages>1?' · '+(Math.floor(m.cursor/capacity)+1)+'/'+pages:'');
}

