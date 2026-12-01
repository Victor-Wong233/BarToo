import { albums, albumPhotos, categories, clockText, clockPeriod, colorValues, dateText, dialRatio, menu, moduleKeys, modules, photoCount, presets, trackName, temperatureText, workCount, workFrame, works, gridPages, settingGroups, faceList, lightSpeeds } from './model.js';
import { pixelText, textWidth } from './lcd-text.js';
import { localizeDevice } from './device-words.js';
import { tone, moduleHue, metrics } from './lcd-theme.js';

// Signature "aurora" hairline (mint -> violet -> pink): the one gradient in the
// system, used for header edges and sheet edges.
const aurora='url(#lcd-aurora)';
const defs='<defs><linearGradient id="lcd-aurora" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="'+moduleHue.settings+'"/><stop offset=".55" stop-color="'+moduleHue.pixel+'"/><stop offset="1" stop-color="'+moduleHue.lyrics+'"/></linearGradient></defs>';
const gold=tone.accent, fg=tone.text, gray=tone.muted, panel=tone.focus;
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rect=(x,y,w,h,c,rx=0, extra='')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'" rx="'+rx+'" '+extra+'/>';
// 16 px icon grid, 2 px strokes. Every icon sits centered in a target of at least 32 px.
const lcdIcons={
  volume:'<path d="M1 5h3l4-3v12l-4-3H1z"/><path d="M11 5q3 3 0 6m2-8q5 5 0 10"/>',
  mute:'<path d="M1 5h3l4-3v12l-4-3H1z"/><path d="m11 6 4 4m0-4-4 4"/>',
  light:'<circle cx="8" cy="8" r="3"/><path d="M8 1v2m0 10v2M1 8h2m10 0h2M3 3l1.5 1.5m7 7L13 13m0-10-1.5 1.5m-7 7L3 13"/>',
  sun:'<circle cx="8" cy="8" r="3"/><path d="M8 1v2m0 10v2M1 8h2m10 0h2M3 3l1.5 1.5m7 7L13 13m0-10-1.5 1.5m-7 7L3 13"/>',
  lamp:'<path d="M5 10a4.5 4.5 0 1 1 6 0v2H5z"/><path d="M6 14.5h4"/>',
  back:'<path d="M10 3 5 8l5 5"/>',
  gear:'<circle cx="8" cy="8" r="2.2"/><path d="M8 1.5v2m0 9v2M1.5 8h2m9 0h2M3.4 3.4l1.4 1.4m6.4 6.4 1.4 1.4m0-9.2-1.4 1.4M4.8 11.2l-1.4 1.4"/>',
  chevron:'<path d="m6 4 4 4-4 4"/>',
  cycle:'<path d="M4 6 8 2l4 4M4 10l4 4 4-4"/>',
  check:'<path d="m3 8 3.5 3.5L13 5"/>',
  minus:'<path d="M3 8h10"/>',
  plus:'<path d="M3 8h10M8 3v10"/>',
  folder:'<path d="M1.5 13V3h4l1.5 2h7.5v8z"/>',
  albums:'<path d="M2 4h9v9H2z"/><path d="M5 1.5h9.5V11"/>',
  play:'<path d="M4 2.5v11l9-5.5z"/>',
  single:'<path d="M2 3h12v10H2z"/><path d="m2 11 4-4 3 3 2-2 3 3"/>',
  sliders:'<path d="M2 4h12M2 8h12M2 12h12"/><path d="M5 2.5v3m6 1v3M7 10.5v3"/>'
};
function icon(kind,x,y,color=gold,attribute='') {
  return '<g '+attribute+' transform="translate('+x+' '+y+')" fill="none" stroke="'+color+'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+lcdIcons[kind]+'</g>';
}
function lcdIcon(kind,x,y) {
  const attribute=kind==='mute'?'data-status-icon="'+kind+'"':'data-feedback-icon="'+kind+'"';
  return '<g '+attribute+' transform="translate('+x+' '+y+')" fill="none" stroke="'+gold+'" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">'+lcdIcons[kind]+'</g>';
}
function knobMeter(s,o) {
  const top=s.muted?26:6, bottom=112, railY=top+26, railHeight=bottom-railY;
  const fill=railHeight*dialRatio(s,o.value);
  return rect(106,top,54,122-top,tone.raised,metrics.radius,'stroke="'+tone.line+'"')+lcdIcon(o.kind,112,top+5)+pixelText(128,top+18,say(s,o.text),fg,{maxWidth:32})
    +rect(116,railY,7,railHeight,tone.track,3,'data-meter-track=""')
    +rect(116,bottom-fill,7,fill,gold,3,'data-meter-fill=""')
    +pixelText(152,bottom,o.value,gold,{anchor:'end',attribute:'data-meter-value=""'});
}
function pixelArt(pattern,x,y,size,color) {
  let out='';
  for(let r=0;r<pattern.length;r++)for(let c=0;c<pattern[r].length;c++)if(pattern[r][c]==='1')out+=rect(x+c*size,y+r*size,size-1,size-1,color);
  return out;
}
const say=(s,text)=>localizeDevice(String(text),s.locale ?? 'zh-Hans');
const line=(x1,y1,x2,y2,color,width=1)=>'<line x1="'+Math.round(x1)+'" y1="'+Math.round(y1)+'" x2="'+Math.round(x2)+'" y2="'+Math.round(y2)+'" stroke="'+color+'" stroke-width="'+width+'" stroke-linecap="round"/>';
function clockArtwork(s){
  const d=new Date(s.now+s.offsetMs), str=clockText(s);
  const week=new Intl.DateTimeFormat(s.locale||'zh-Hans',{weekday:'short'}).format(d);
  const header=s.dateFormat===0?week+' / '+String(d.getMonth()+1).padStart(2,'0')+'.'+String(d.getDate()).padStart(2,'0'):week;
  const date=dateText(s);
  const face=faceList(s)[s.clockFace]?.id ?? 'digital';
  const bg=rect(0,0,160,128,tone.bg);
  if(face==='stacked')return bg+rect(77,14,2,100,tone.line)+pixelText(8,59,str.slice(0,2),fg,{scale:4,maxWidth:65})+
    pixelText(87,107,str.slice(3),gold,{scale:4,maxWidth:67})+pixelText(87,26,week,gray,{maxWidth:64});
  if(face==='analog'){
    let dial='';
    for(let k=0;k<12;k++){
      const angle=k/6*Math.PI, x=Math.sin(angle),y=-Math.cos(angle);
      dial+=line(80+39*x,52+39*y,80+44*x,52+44*y,k%3?tone.track:gray,k%3?1:3);
    }
    const hand=(angle,length,color,width)=>line(80,52,80+Math.sin(angle)*length,52-Math.cos(angle)*length,color,width);
    return bg+dial+hand((d.getHours()%12+d.getMinutes()/60)*Math.PI/6,22,fg,4)+hand(d.getMinutes()*Math.PI/30,35,gold,2)+rect(78,50,5,5,gold,2)+pixelText(80,118,str,fg,{anchor:'middle'});
  }
  if(face==='calendar')return bg+rect(8,8,66,18,gold,metrics.radius)+rect(8,28,66,72,tone.surface,metrics.radius)+
    pixelText(41,22,String(d.getMonth()+1),tone.ink,{anchor:'middle'})+pixelText(41,77,String(d.getDate()),fg,{anchor:'middle',scale:3,maxWidth:58})+
    pixelText(80,47,week,gray,{maxWidth:72})+pixelText(80,77,str,gold,{scale:2,maxWidth:72})+pixelText(8,118,date,fg);
  if(face==='seconds'){
    let progress='';
    for(let i=0;i<60;i++)progress+=rect(6+(i%30)*5,92+Math.floor(i/30)*8,3,5,i<=d.getSeconds()?gold:tone.track,1);
    return bg+pixelText(12,26,date,gray)+pixelText(12,76,str,fg,{scale:3,maxWidth:107})+
      pixelText(150,76,String(d.getSeconds()).padStart(2,'0'),gold,{anchor:'end',scale:2,maxWidth:34})+progress;
  }
  if(face==='status')return bg+pixelText(9,21,date,gray,{maxWidth:77})+pixelText(88,21,say(s,temperatureText(s)),fg,{maxWidth:s.muted?44:68})+pixelText(9,75,str,gold,{scale:4,maxWidth:144})+
    rect(8,90,144,1,tone.line)+pixelText(9,114,s.source,fg,{maxWidth:50})+pixelText(63,114,'VOL '+s.volume,fg,{maxWidth:86});
  return bg+pixelText(12,20,header,gray)+pixelText(12,78,str,gold,{scale:4,maxWidth:144})+
    rect(12,94,136,1,tone.line)+pixelText(12,113,date,fg);
}
function clock(s) {
  const ink=clockArtwork(s), period=clockPeriod(s);
  if(!period)return ink;
  const position={stacked:[58,112],analog:[151,118],calendar:[151,118],seconds:[s.muted?129:151,26],status:[151,87]};
  const [x,y]=position[s.faceId] ?? [149,113];
  return ink+pixelText(x,y,period,gray,{anchor:'end',maxWidth:48});
}
const scrim='';
function photo(s){
  if(!photoCount(s))return emptyScreen(say(s,'空相簿'),say(s,'去 App 添加照片'));
  const i=albumPhotos[s.album][s.photoIndex],colors=[['#efd391','#e6bc73','#b08259','#665246'],['#adcfc3','#ffe1a3','#709886','#3f6259'],['#d6aaaa','#ffe3c4','#ad7d86','#6f536d'],['#90a7bc','#f5d2ac','#677992','#3a515e']][i];
  const frame=s.photoTheme?'<rect x="2" y="2" width="156" height="124" stroke="#f4efe2" stroke-width="4" fill="none" rx="3"/>':'';
  const time=[clockText(s),clockPeriod(s)].filter(Boolean).join(' ');
  return rect(0,0,160,128,colors[0])+'<circle cx="'+(117-i*13)+'" cy="32" r="14" fill="'+colors[1]+'"/><path d="M0 94L35 54l35 24 40-38 50 42v46H0Z" fill="'+colors[2]+'"/><path d="M0 96l47-20 33 15 43-16 37-6v59H0Z" fill="'+colors[3]+'"/>'+ (i===1?'<path d="m59 80 16-13 17 13Z" fill="#a5654d"/>'+rect(64,80,21,15,'#e7c58d'):'')+frame+
    (s.photoClock?rect(4,4,Math.min(126,Math.max(50,textWidth(time)+8)),19,tone.bg,metrics.radius,scrim)+pixelText(8,19,time,fg,{maxWidth:120}):'')+
    (s.photoWeather?rect(4,26,148,19,tone.bg,metrics.radius,scrim)+pixelText(8,41,s.weatherC==null?say(s,'无天气数据'):say(s,'示例天气')+' '+temperatureText(s),fg,{maxWidth:140}):'')+
    rect(4,104,152,20,tone.bg,metrics.radius,scrim)+pixelText(8,119,say(s,albums[s.album])+'  '+(s.photoIndex+1)+'/'+photoCount(s),fg,{maxWidth:144});
}
function emptyScreen(a,b){return rect(0,0,160,128,tone.bg)+rect(8,36,144,60,tone.surface,metrics.radius)+pixelText(80,62,a,fg,{anchor:'middle',maxWidth:136})+pixelText(80,84,b,gray,{anchor:'middle',maxWidth:136});}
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
  const border=s.pixelBorder===1?'<rect x="2" y="2" width="156" height="124" fill="none" stroke="'+gold+'" rx="3"/>':s.pixelBorder===2?'<path d="M2 18V2h16m124 0h16v16m0 92v16h-16m-124 0H2v-16" fill="none" stroke="'+gold+'" stroke-width="2"/>':'';
  return rect(0,0,160,128,tone.bg)+border+pixelText(9,17,say(s,categories[s.category]),gray)+pixelArt(pattern,52,28,7,s.category===0?moduleHue.pixel:gold)+pixelText(9,112,works[s.category][id],fg,{maxWidth:112})+pixelText(151,112,(s.category+1)+'/2',gray,{anchor:'end'});
}
function lyrics(s) {
  if(!s.hasLyrics || (s.source==='BT'&&!s.btConnected))return emptyScreen(say(s,'暂无歌词'),say(s,'当前音源暂无歌词'));
  const lines=['晚风经过窗边','城市慢慢亮起','把今夜留给你'], idx=Math.floor(s.progress/6)%lines.length;
  const mode=s.lyricTheme;
  return rect(0,0,160,128,['#0b1220','#2e1c14','#16191f'][mode])+pixelText(10,24,'♫  '+trackName(s),gray)+pixelText(10,63,lines[idx],mode===1?moduleHue.clock:gold,{scale:mode===2?1:2,maxWidth:142})+pixelText(10,87,lines[(idx+1)%lines.length],fg)+rect(10,109,140,2,tone.track,1)+rect(10,109,Math.round(s.progress/180*140),2,gold,1);
}
const defaultLayout={headerHeight:32,backWidth:36,actionWidth:36,contentX:4,contentY:34,rowHeight:44,rowGap:2,gridCellWidth:75,gridColumnGap:2};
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
    first='';
    for(const {segment} of graphemes.segment(value)){
      if(textWidth(first+segment)>width)break;
      first+=segment;
    }
  }
  const rest=value.slice(first.length);
  // A break inside an alphabetic word gets a drawn hyphen (not text), so the
  // reading stays continuous and copy checks still see the original string.
  const hyphen=/[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}]$/u.test(first) && /^[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}]/u.test(rest);
  return [first.trimEnd(),rest.trimStart(),hyphen];
}
const hyphenMark=(x,baseline,value,color)=>rect(x+textWidth(value)+1,baseline-5,3,1,color,0,'data-hyphen=""');
// A label never shrinks below the 1x device font. It takes one line, or two
// lines inside the same target; longer copy pages through two-line frames.
function labelBlock(x,top,value,color,width,elapsed=0,firstInset=0,height=38) {
  const single=top+Math.round((height-16)/2)+13;
  if(!firstInset && textWidth(value)<=width)return pixelText(x,single,value,color,{maxWidth:width});
  const first=top+Math.max(0,Math.round((height-32)/2))+13, second=first+16;
  let remaining=value;
  const frames=[];
  do {
    const [a,tail,ha]=splitLabel(remaining,width-firstInset-4);
    const [b,rest,hb]=textWidth(tail)<=width?[tail,'',false]:splitLabel(tail,width-4);
    frames.push([a,b,ha,hb]);
    if(rest===remaining)break;
    remaining=rest;
  } while(remaining);
  const frame=Math.floor(Math.max(0,elapsed)/2400)%frames.length;
  const [a,b,ha,hb]=frames[frame];
  const ink=pixelText(x+firstInset,b?first:single,a,color,{maxWidth:width-firstInset})+(ha?hyphenMark(x+firstInset,first,a,color):'')+
    (b?pixelText(x,second,b,color,{maxWidth:width})+(hb?hyphenMark(x,second,b,color):''):'');
  if(frames.length===1)return ink;
  let marks='';
  for(let i=0;i<frames.length;i++)marks+=rect(x+i*5,top+height-3,3,1,i===frame?color:gray);
  return '<g data-label-full="'+esc(value)+'" data-label-frame="'+frame+'" data-label-frames="'+frames.length+'">'+ink+marks+'</g>';
}
function lineFrames(x,baseline,value,color,width,elapsed,markY) {
  if(textWidth(value)<=width)return pixelText(x,baseline,value,color,{maxWidth:width});
  const frames=[];
  let remaining=value;
  while(remaining){
    const [a,rest,hyphen]=textWidth(remaining)<=width?[remaining,'',false]:splitLabel(remaining,width-4);
    if(!a)break;
    frames.push([a,hyphen]);remaining=rest;
  }
  const frame=Math.floor(Math.max(0,elapsed)/2400)%frames.length;
  let marks='';
  for(let i=0;i<frames.length;i++)marks+=rect(x+i*5,markY,3,1,i===frame?color:gray);
  return '<g data-label-full="'+esc(value)+'" data-label-frame="'+frame+'" data-label-frames="'+frames.length+'">'+pixelText(x,baseline,frames[frame][0],color,{maxWidth:width})+(frames[frame][1]?hyphenMark(x,baseline,frames[frame][0],color):'')+marks+'</g>';
}
function faceThumb(id,x,y) {
  const bg=rect(x,y,34,28,tone.bg,3,'stroke="'+tone.line+'"');
  const bar=(a,b,w,h,c=gold)=>rect(x+a,y+b,w,h,c,1);
  let ink='';
  if(id==='digital')ink=bar(5,9,5,10)+bar(11,9,5,10)+bar(17,11,1,2,gray)+bar(17,16,1,2,gray)+bar(19,9,5,10)+bar(25,9,5,10);
  if(id==='stacked')ink=bar(5,6,10,6)+bar(19,16,10,6)+bar(16,4,1,20,gray);
  if(id==='analog')ink='<circle cx="'+(x+17)+'" cy="'+(y+14)+'" r="10" fill="none" stroke="'+gray+'"/>'+line(x+17,y+14,x+21,y+8,gold,2)+line(x+17,y+14,x+11,y+12,fg,2);
  if(id==='calendar')ink=bar(5,4,24,5)+pixelText(x+9,y+23,'26',fg);
  if(id==='seconds')ink=bar(6,8,19,7)+bar(5,20,24,2,tone.track)+bar(5,20,12,2);
  if(id==='status')ink=bar(5,5,22,8)+bar(5,18,9,4,gray)+bar(17,18,11,4,fg);
  return bg+ink;
}
const hasGear=page=>['faces','categories','themes'].includes(page);
function header(s,m,g) {
  const back=m.page!=='setupLanguage';
  const gear=hasGear(m.page);
  const bw=g.backWidth, aw=g.actionWidth, height=g.headerHeight;
  const left=back?bw+2:metrics.textInset;
  let out=rect(0,0,160,height,tone.raised)+rect(0,height-1,160,1,aurora);
  if(back)out+=action('data-screen-back="1"',0,0,bw,height,icon('back',Math.round(bw/2)-8,Math.round(height/2)-8,fg));
  if(gear)out+=action('data-screen-command="settings"',160-aw,0,aw,height,icon('gear',160-Math.round(aw/2)-8,Math.round(height/2)-8,fg));
  const right=(gear?160-aw:160-metrics.textInset)-(s.muted?24:0);
  out+=labelBlock(left,0,say(s,m.title),fg,right-left,s.now-s.lastTouch,0,height);
  return area('header',out);
}
// Level-one settings: a vertical carousel. The title band carries the group
// name and the carousel dots; there is no back key on level one.
function settingsHeader(s) {
  const h=metrics.panelHeader, n=settingGroups.length;
  let out=rect(0,0,160,h,tone.raised)+rect(0,h-1,160,1,aurora);
  out+=rect(metrics.textInset,7,3,9,moduleHue.settings,1);
  out+=labelBlock(metrics.textInset+7,0,say(s,settingGroups[s.settingsGroup]),fg,160-metrics.textInset-7-14-(s.muted?26:0),s.now-s.lastTouch,0,h);
  // Vertical dots: the active group is a 2 x 5 bar, others 2 x 2.
  const total=(n-1)*3+5, y0=Math.round((h-1-total)/2);
  let y=y0;
  for(let i=0;i<n;i++){
    const active=i===s.settingsGroup;
    out+=rect(s.muted?128:151,y,3,active?5:2,active?gold:tone.track,1,'data-carousel-dot="'+i+'"');
    y+=active?6:3;
  }
  return area('header',out);
}
const card=(x,y,w,h,fill=tone.surface)=>rect(x,y+1,w,h-2,fill,metrics.radius);
function switchInk(x,cy,on) {
  return '<g data-switch="'+(on?'on':'off')+'">'+rect(x,cy-7,26,14,on?gold:tone.track,7)+
    '<circle cx="'+(on?x+19:x+7)+'" cy="'+cy+'" r="5" fill="'+(on?tone.ink:gray)+'"/></g>';
}
function trailing(s,c,x,right,cy) {
  // Returns [ink, width] for the right-hand part of a row, ending at `right`.
  if(c.kind==='switch')return [switchInk(right-26,cy,c.on),30];
  if(c.kind==='timer'){
    const time=pixelText(right-30,cy+5,c.value,c.on?gold:gray,{anchor:'end'});
    return [time+switchInk(right-26,cy,c.on),30+textWidth(c.value)];
  }
  if(c.value===undefined)return c.kind==='link'||c.kind==='action'?[icon('chevron',right-14,cy-8,c.danger?tone.danger:gray),16]:['',0];
  const label=c.raw?String(c.value):say(s,c.value);
  const color=c.kind==='cycle'?gold:gray;
  const text=pixelText(right-14,cy+5,label,color,{anchor:'end',maxWidth:right-14-x});
  return [text+icon(c.kind==='cycle'?'cycle':'chevron',right-12,cy-8,color),textWidth(label)+14];
}
// Setting rows: one line when label and value fit; otherwise the label takes
// the first line and the value the second (right-aligned). Values never truncate.
function settingRow(s,c,i,x,y,w,h,focus=false) {
  const color=c.danger?tone.danger:focus?gold:fg, right=x+w-metrics.textInset, lx=x+metrics.textInset;
  const label=say(s,c.label), cy=y+Math.round(h/2);
  let [tail,tw]=trailing(s,c,lx,right,cy), body;
  if(textWidth(label)+tw+4<=w-metrics.textInset*2 || !tw || c.value===undefined)
    body=labelBlock(lx,y,label,color,w-metrics.textInset*2-tw-2,s.now-s.lastTouch,0,h)+tail;
  else {
    const top=y+Math.max(0,Math.round((h-32)/2));
    [tail]=trailing(s,c,lx,right,top+24);
    body=lineFrames(lx,top+13,label,color,w-metrics.textInset*2,s.now-s.lastTouch,y+h-3)+tail;
  }
  const ink=card(x,y,w,h,focus?panel:tone.surface)+(focus?rect(x,cy-7,2,14,gold,1):'')+body;
  return action('data-action-row="'+i+'"',x,y,w,h,ink);
}
const part=(i,j,x,y,w,h,ink,label='')=>action('data-screen-command="part:'+i+':'+j+'"'+(label?' aria-label="'+esc(label)+'"':''),x,y,w,h,ink);
function stepButton(i,j,x,y,w,h,kind) {
  return part(i,j,x,y,w,h,card(x,y,w,h,tone.raised)+icon(kind,x+Math.round(w/2)-8,y+Math.round(h/2)-8,fg));
}
function meter(x,y,w,h,value,low,high,iconKind,enabled=true,s) {
  const ratio=Math.min(1,Math.max(0,(value-low)/Math.max(1,high-low)));
  const label=String(value);
  const head=iconKind?icon(iconKind,x+Math.round(w/2)-textWidth(label)/2-12,y+3,enabled?gold:gray):'';
  const tx=x+Math.round(w/2)+(iconKind?8:0);
  return card(x,y,w,h)+head+pixelText(tx,y+16,label,enabled?fg:gray,{anchor:'middle'})+
    rect(x+6,y+h-9,w-12,3,tone.track,1,'data-meter-track=""')+rect(x+6,y+h-9,Math.round((w-12)*ratio),3,enabled?gold:gray,1,'data-meter-fill=""');
}
function settingsPanel(s,m) {
  const H=metrics.panelHeader, R=metrics.panelRow, G=metrics.panelGap, x=4, W=152;
  const low=s.rules?.model?.rangeMin ?? 0, high=s.rules?.model?.rangeMax ?? 100;
  let body='';
  m.controls.forEach((c,i)=>{
    const y=H+i*(R+G);
    let ink='';
    switch(c.kind){
      case 'stepper': {
        const range=c.key==='displayBrightness'?[10,100]:[low,high];
        ink=stepButton(i,0,x,y,34,R,'minus')+meter(x+36,y,W-72,R,c.value,range[0],range[1],c.icon,true,s)+stepButton(i,1,x+W-34,y,34,R,'plus');
        ink='<g data-row-kind="stepper" data-row="'+i+'"><desc>'+esc(say(s,c.label))+'</desc>'+ink+'</g>';
        break;
      }
      case 'lamp': {
        const power=part(i,0,x,y,34,R,card(x,y,34,R,c.on?gold:tone.raised)+icon('lamp',x+9,y+9,c.on?tone.ink:gray),say(s,c.label));
        ink='<g data-row-kind="lamp" data-row="'+i+'">'+power+stepButton(i,1,x+36,y,32,R,'minus')+meter(x+70,y,W-70-34,R,c.value,low,high,null,c.on,s)+stepButton(i,2,x+W-32,y,32,R,'plus')+'</g>';
        break;
      }
      case 'segment': case 'pair': {
        const n=c.options.length, cw=Math.floor((W-(n-1)*2)/n);
        ink=c.options.map((option,j)=>{
          const on=c.kind==='segment' && j===c.index, cx=x+j*(cw+2);
          const label=option==='USB'?option:say(s,option);
          return part(i,j,cx,y,cw,R,card(cx,y,cw,R,on?gold:tone.raised)+labelBlock(cx+4,y,label,on?tone.ink:fg,cw-8,s.now-s.lastTouch,0,R));
        }).join('');
        ink='<g data-row-kind="'+c.kind+'" data-row="'+i+'">'+ink+'</g>';
        break;
      }
      case 'swatches': {
        // Five swatches share the full 160 px width: contiguous 32 px targets
        // that reach the screen edges, each drawn 26 px wide inside its target.
        const n=c.options.length, hw=Math.floor(160/n);
        ink=c.options.map((option,j)=>{
          const hx=j*hw, cx=hx+3, cw=hw-6, on=j===c.index;
          return part(i,j,hx,y,hw,R,(on?rect(cx,y+1,cw,R-2,fg,metrics.radius):'')+rect(cx+(on?2:0),y+1+(on?2:0),cw-(on?4:0),R-2-(on?4:0),colorValues[j],on?3:metrics.radius,'data-color-swatch="'+j+'"'),say(s,option));
        }).join('');
        ink='<g data-row-kind="swatches" data-row="'+i+'">'+ink+'</g>';
        break;
      }
      case 'effects': {
        const sw=36, cw=Math.floor((W-sw-4)/2);
        ink=c.options.map((option,j)=>{
          const cx=x+j*(cw+2), on=j===c.index;
          return part(i,j,cx,y,cw,R,card(cx,y,cw,R,on?gold:tone.raised)+labelBlock(cx+6,y,say(s,option),on?tone.ink:fg,cw-12,s.now-s.lastTouch,0,R));
        }).join('');
        const sx=x+W-sw;
        let bars='';
        for(let k=0;k<lightSpeeds.length;k++)bars+=rect(sx+7+k*5,y+24-(k+1)*3,3,(k+1)*3,k<=c.speed?gold:tone.track,1);
        ink+=part(i,2,sx,y,sw,R,card(sx,y,sw,R,tone.raised)+bars,say(s,'动态速度')+' · '+say(s,lightSpeeds[c.speed]));
        ink='<g data-row-kind="effects" data-row="'+i+'">'+ink+'</g>';
        break;
      }
      default: ink=settingRow(s,c,i,x,y,W,R);
    }
    body+=ink;
  });
  return rect(0,0,160,128,tone.bg)+settingsHeader(s)+area('content',body);
}
const photoSymbols=['folder','albums','play','sliders'];
function list(s,m){
  const g=s.rules?.wireframeLayout ?? defaultLayout;
  if(m.page==='settings')return settingsPanel(s,m);
  let body='';
  const grid=gridPages.has(m.page), capacity=grid?4:2;
  const start=Math.floor(m.cursor/capacity)*capacity;
  for(let i=start;i<Math.min(m.rows.length,start+capacity);i++){
    const slot=i-start;
    const x=g.contentX+(grid?(slot%2)*(g.gridCellWidth+g.gridColumnGap):0);
    const y=g.contentY+(grid?Math.floor(slot/2):slot)*(g.rowHeight+g.rowGap);
    const w=grid?g.gridCellWidth:160-2*g.contentX, h=g.rowHeight;
    const selected=i===m.checked,focus=i===m.cursor;
    const raw=['language','setupLanguage','works'].includes(m.page) || (m.page==='preset' && !presets.includes(m.rows[i]));
    const label=raw?m.rows[i]:say(s,m.rows[i]);
    if(m.controls?.[i]){
      body+=settingRow(s,{...m.controls[i],label:m.rows[i]},i,x,y,w,h,focus);
      continue;
    }
    let ink=card(x,y,w,h,focus?panel:tone.surface)+(focus?rect(x,y+Math.round(h/2)-7,2,14,gold,1):''), tx=x+metrics.textInset, inset=0;
    if(m.page==='faces'){ink+=faceThumb(faceList(s)[i].id,x+5,y+8);tx=x+46;}
    if(grid){
      // Tile: symbol or thumbnail on top, one label line below that pages if long.
      // Label that fits one line: symbol on top, label below. Longer label:
      // symbol inline and two lines, so short phrases still read in full.
      const stacked=textWidth(label)<=w-10, top=stacked?5:6;
      if(m.page==='photoMenu'){
        const kind=i===2?(s.photoPaused?'play':'single'):photoSymbols[i];
        ink+=icon(kind,x+5,y+top,focus?gold:moduleHue.photo);
      }else{
        const f=albumPhotos[s.browseAlbum][i], px=x+5, py=y+top+(stacked?0:1);
        ink+=rect(px,py,20,14,['#c59c72','#7ea49b','#c68e89','#8c92b4'][f],2)+line(px+2,py+11,px+8,py+5,fg,2)+line(px+8,py+5,px+17,py+11,fg,2);
      }
      ink+=stacked?lineFrames(x+5,y+38,label,focus?gold:fg,w-10,s.now-s.lastTouch,y+h-3)
        :labelBlock(x+5,y,label,focus?gold:fg,w-10,s.now-s.lastTouch,m.page==='photoMenu'?20:24,h);
      if(selected)ink+=icon('check',x+w-20,y+4,gold,'data-checked=""');
      body+=action('data-action-row="'+i+'"',x,y,w,h,ink);
      continue;
    }
    const width=x+w-tx-(selected?22:metrics.textInset);
    const color=m.page==='about'?(i%2?gray:fg):focus?gold:fg;
    ink+=labelBlock(tx,y,label,color,width,s.now-s.lastTouch,inset,h);
    if(selected)ink+=icon('check',x+w-20,y+Math.round(h/2)-8,gold,'data-checked=""');
    body+=action('data-action-row="'+i+'"',x,y,w,h,ink);
  }
  if(!m.rows.length)body+=pixelText(80,82,say(s,m.page==='works'?'在 App 添加作品':'空相簿'),gray,{anchor:'middle'});
  const pages=Math.ceil(m.rows.length/capacity);
  if(pages>1){
    body+=rect(4,125,152,2,tone.track,1)+rect(4+Math.floor(start/capacity*152/pages),125,Math.max(2,Math.floor(152/pages)),2,gold,1);
  }
  return rect(0,0,160,128,tone.bg)+header(s,m,g)+area('content',body);
}
function toast(message) {
  const maxWidth=136;
  const box=(y,h)=>rect(6,y,148,h,tone.raised,metrics.radius,'stroke="'+tone.line+'"');
  if(textWidth(message)<=maxWidth)return box(96,26)+pixelText(12,114,message,fg,{maxWidth});
  const [first,second]=splitLabel(message,maxWidth);
  return box(78,44)+pixelText(12,95,first,fg,{maxWidth})
    +pixelText(12,114,second,fg,{maxWidth});
}
// Shown for one feedback period after a left/right swipe on level one:
// module name plus five horizontal dots, tinted with the module hue.
function moduleIndicator(s,name) {
  const keys=moduleKeys(s), hue=moduleHue[s.module] ?? gold;
  const label=say(s,name), dots=(keys.length-1)*6+10;
  const width=Math.min(148,Math.max(textWidth(label),dots)+20), x=Math.round((160-width)/2);
  let out=rect(x,4,width,38,tone.raised,metrics.radius,'stroke="'+tone.line+'" fill-opacity=".94"')+
    pixelText(80,22,label,fg,{anchor:'middle',maxWidth:width-12});
  let dx=Math.round(80-dots/2);
  keys.forEach(key=>{
    const active=key===s.module;
    out+=rect(dx,32,active?10:4,3,active?hue:tone.track,1,'data-module-dot="'+key+'"');
    dx+=active?12:6;
  });
  return out;
}
function base(s) {return ({clock,photo,pixel,lyrics}[s.module]||clock)(s);}
export function screenMarkup(s, progress=null, {sketch=false}={}) {
  const m=menu(s);let inside='';
  if(!s.screenOff&&!s.standby){
    inside=m?list(s,m):area('content',base(s));
    if(s.muted){
      const g=s.rules?.wireframeLayout ?? defaultLayout;
      const settings=m?.page==='settings';
      // One fixed status position on every page; only a gear moves it left.
      const x=m && !settings && hasGear(m.page)?160-g.actionWidth-24:134;
      const y=2;
      inside+='<g data-status-muted="" data-sketch-region="feedback" style="pointer-events:none">'+rect(x,y,22,20,tone.raised,metrics.radius)+lcdIcon('mute',x+3,y+2)+'</g>';
    }
    if(progress!==null){
      inside+='<g data-power-progress="" data-sketch-region="feedback" pointer-events="none">'+rect(6,82,148,40,tone.raised,metrics.radius,'stroke="'+tone.line+'"')+pixelText(12,99,say(s,'按住待机'),fg)+rect(12,108,135,4,tone.track,2)+rect(12,108,Math.round(135*progress),4,gold,2)+'</g>';
    }else if(s.overlay){
      const o=s.overlay;
      inside+='<g class="bt-feedback" data-sketch-region="feedback" data-feedback-overlay="" data-feedback-kind="'+esc(o.kind)+'" pointer-events="none">';
      if(['volume','light'].includes(o.kind))inside+=knobMeter(s,o);
      else if(o.kind==='module')inside+=moduleIndicator(s,o.text);
      else inside+=toast(o.literal?o.text:say(s,o.text));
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
    const top=m?.page==='settings'?metrics.panelHeader:g.headerHeight;
    inside+='<g data-sketch-guides="" pointer-events="none" fill="none" stroke="#9edaba" stroke-dasharray="2 2"><rect x="1" y="1" width="158" height="126"/>'+(m?'<path d="M0 '+top+'h160"/>':'')+'</g>';
  }
  return '<svg width="'+Number(width)+'" height="'+Number(height)+'" viewBox="0 0 160 128" data-device-page="'+esc(m?.page ?? s.module)+'" data-device-module="'+esc(s.module)+'" data-setup-complete="'+Boolean(s.setupComplete)+'" style="'+palette+'" preserveAspectRatio="xMidYMid meet" aria-hidden="true">'+rect(0,0,160,128,'#05070a')+(inside?defs+inside:'')+'</svg>';
}
export function screenLabel(s){
  if(s.standby || s.screenOff)return say(s,s.standby?'待机':'息屏');
  const m=menu(s);
  if(!m)return say(s,modules[s.module])+' · '+(moduleKeys(s).indexOf(s.module)+1)+'/'+moduleKeys(s).length;
  if(m.page==='settings')return say(s,m.title)+' · '+(s.settingsGroup+1)+'/'+settingGroups.length;
  const capacity=gridPages.has(m.page)?4:2, pages=Math.ceil(m.rows.length/capacity);
  return say(s,m.title)+(pages>1?' · '+(Math.floor(m.cursor/capacity)+1)+'/'+pages:'');
}
