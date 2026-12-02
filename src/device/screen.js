// BarToo LCD renderer. Pages are Preact components (htm templates) that
// render to one SVG string at the panel's native 160 × 128 grid.
// Visual system "Pixel Glow": near-black glass, warm white 1× pixel text,
// one electric-lime accent and a hue per module. See docs/lcd-standard.md.
import { albums, albumPhotos, categories, clockText, clockPeriod, colorValues, menu, moduleKeys, modules, photoCount, presets, trackName, temperatureText, workCount, workFrame, works, settingGroups, faceList, lightSpeeds, themes, layoutOf, listGeometry, popupPages, gearPages } from './model.js';
import { textWidth, setTextLocale } from './lcd-text.js';
import { localizeDevice } from './device-words.js';
import { tone, moduleHue, metrics } from './lcd-theme.js';
import { html, toMarkup } from './lcd/html.js';
import { Rect, Line, Text, Icon, Hit, HitsOff, Scrollbar, Dots, Switch } from './lcd/ui.js';
import { Clock, FaceThumb } from './lcd/faces.js';

const say=(s,text)=>localizeDevice(String(text),s.locale ?? 'zh-Hans');
const Area=({name,children})=>html`<g data-sketch-region=${name}>${children}</g>`;

// Every glyph, dot and hairline sits on a solid surface in whole pixels, so
// the panel shows two-colour text with no baked-in antialiasing.
const Backdrop=()=>html`<${Rect} x=${0} y=${0} w=${160} h=${128} fill=${tone.bg}/>`;

// ---------------------------------------------------------------------------
// Labels: never smaller than the 1× font. One line, or two lines in the same
// target; longer copy pages through two-line frames every 2.4 s.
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
const Hyphen=({x,y,value,color})=>html`<${Rect} x=${x+textWidth(value)+1} y=${y-5} w=${3} h=${1} fill=${color} data-hyphen="1"/>`;
function FrameMarks({x,y,count,frame,color}) {
  if(count<2)return null;
  return Array.from({length:count},(_,i)=>html`<${Rect} x=${x+i*5} y=${y} w=${i===frame?4:2} h=${1} fill=${i===frame?color:tone.track}/>`);
}
function LabelBlock({x,top,value,color,width,elapsed=0,inset=0,height=38}) {
  const single=top+Math.round((height-16)/2)+13;
  if(!inset && textWidth(value)<=width)return html`<${Text} x=${x} y=${single} value=${value} fill=${color} maxWidth=${width}/>`;
  const first=top+Math.max(0,Math.round((height-32)/2))+13, second=first+16;
  let remaining=value;
  const frames=[];
  do {
    const [a,tail,ha]=splitLabel(remaining,width-inset-4);
    const [b,rest,hb]=textWidth(tail)<=width?[tail,'',false]:splitLabel(tail,width-4);
    frames.push([a,b,ha,hb]);
    if(rest===remaining)break;
    remaining=rest;
  } while(remaining);
  const frame=Math.floor(Math.max(0,elapsed)/2400)%frames.length;
  const [a,b,ha,hb]=frames[frame];
  const ink=html`<${Text} x=${x+inset} y=${b?first:single} value=${a} fill=${color} maxWidth=${width-inset}/>
    ${ha?html`<${Hyphen} x=${x+inset} y=${first} value=${a} color=${color}/>`:null}
    ${b?html`<${Text} x=${x} y=${second} value=${b} fill=${color} maxWidth=${width}/>`:null}
    ${b&&hb?html`<${Hyphen} x=${x} y=${second} value=${b} color=${color}/>`:null}`;
  if(frames.length===1)return ink;
  return html`<g data-label-full=${value} data-label-frame=${frame} data-label-frames=${frames.length}>${ink}<${FrameMarks} x=${x} y=${top+height-3} count=${frames.length} frame=${frame} color=${color}/></g>`;
}
function LineFrames({x,y,value,color,width,elapsed,markY}) {
  if(textWidth(value)<=width)return html`<${Text} x=${x} y=${y} value=${value} fill=${color} maxWidth=${width}/>`;
  const frames=[];
  let remaining=value;
  while(remaining){
    const [a,rest,hyphen]=textWidth(remaining)<=width?[remaining,'',false]:splitLabel(remaining,width-4);
    if(!a)break;
    frames.push([a,hyphen]);remaining=rest;
  }
  const frame=Math.floor(Math.max(0,elapsed)/2400)%frames.length;
  const [a,hyphen]=frames[frame];
  return html`<g data-label-full=${value} data-label-frame=${frame} data-label-frames=${frames.length}>
    <${Text} x=${x} y=${y} value=${a} fill=${color} maxWidth=${width}/>
    ${hyphen?html`<${Hyphen} x=${x} y=${y} value=${a} color=${color}/>`:null}
    <${FrameMarks} x=${x} y=${markY} count=${frames.length} frame=${frame} color=${color}/>
  </g>`;
}

// ---------------------------------------------------------------------------
// Level one content pages.
const photoPalettes=[['#efd391','#e6bc73','#b08259','#665246'],['#adcfc3','#ffe1a3','#709886','#3f6259'],['#d6aaaa','#ffe3c4','#ad7d86','#6f536d'],['#90a7bc','#f5d2ac','#677992','#3a515e']];
const Glass=({x,y,w,h,r=metrics.radius})=>html`<${Rect} x=${x} y=${y} w=${w} h=${h} fill=${tone.bg} r=${r}/>`;

function Empty({title,hint,icon='photo',hue=tone.muted}) {
  return html`<${Backdrop}/>
    <${Rect} x=${68} y=${28} w=${24} h=${24} fill=${tone.surface} r=${12}/>
    <${Icon} kind=${icon} x=${72} y=${32} color=${hue}/>
    <${Text} x=${80} y=${78} value=${title} anchor="middle" maxWidth=${144}/>
    <${Text} x=${80} y=${98} value=${hint} fill=${tone.muted} anchor="middle" maxWidth=${144}/>`;
}

function Photo({s}) {
  if(!photoCount(s))return html`<${Empty} title=${say(s,'空相簿')} hint=${say(s,'去 App 添加照片')} hue=${moduleHue.photo}/>`;
  const i=albumPhotos[s.album][s.photoIndex], c=photoPalettes[i];
  const time=[clockText(s),clockPeriod(s)].filter(Boolean).join(' ');
  const caption=say(s,albums[s.album]), count=(s.photoIndex+1)+'/'+photoCount(s);
  return html`<${Rect} x=${0} y=${0} w=${160} h=${128} fill=${c[0]}/>
    <circle cx=${117-i*13} cy="32" r="14" fill=${c[1]}/>
    <path d="M0 94L35 54l35 24 40-38 50 42v46H0Z" fill=${c[2]}/>
    <path d="M0 96l47-20 33 15 43-16 37-6v59H0Z" fill=${c[3]}/>
    ${i===1?html`<path d="m59 80 16-13 17 13Z" fill="#a5654d"/><${Rect} x=${64} y=${80} w=${21} h=${15} fill="#e7c58d"/>`:null}
    ${s.photoTheme?html`<rect x="2" y="2" width="156" height="124" stroke="#f6f2ea" stroke-width="4" fill="none" rx="4"/>`:null}
    ${s.photoClock?html`<${Glass} x=${4} y=${4} w=${Math.min(126,Math.max(50,textWidth(time)+12))} h=${20} r=${10}/><${Text} x=${10} y=${19} value=${time} maxWidth=${116}/>`:null}
    ${s.photoWeather?html`<${Glass} x=${4} y=${27} w=${150} h=${20} r=${10}/><${Text} x=${10} y=${42} value=${s.weatherC==null?say(s,'无天气数据'):say(s,'示例天气')+' '+temperatureText(s)} maxWidth=${140}/>`:null}
    <${Glass} x=${4} y=${102} w=${150} h=${22} r=${11}/>
    <${Rect} x=${10} y=${110} w=${6} h=${6} fill=${moduleHue.photo} r=${3}/>
    <${Text} x=${21} y=${119} value=${caption} maxWidth=${140-21-textWidth(count,'small')}/>
    <${Text} x=${148} y=${119} value=${count} fill=${tone.muted} anchor="end" size="small"/>`;
}

const creatures=[
  ['01000010','11100111','11111111','11111111','10111101','11100111','01111110'],
  ['00011100','00111110','01110011','01111111','11111110','10011100','01100000'],
  ['00011000','00111100','01111110','01011010','01111110','11011011','01000010'],
  ['01111110','10000001','10111101','10000001','11001111','10000101','01111110']
];
function PixelArt({pattern,x,y,size,color}) {
  let d='';
  for(let r=0;r<pattern.length;r++)for(let c=0;c<pattern[r].length;c++)if(pattern[r][c]==='1')d+='M'+(x+c*size)+' '+(y+r*size)+'h'+(size-1)+'v'+(size-1)+'h-'+(size-1)+'z';
  return html`<path d=${d} fill=${color}/>`;
}
function Pixel({s}) {
  if(!workCount(s))return html`<${Empty} title=${say(s,categories[s.category])} hint=${say(s,'在 App 添加作品')} icon="pixel" hue=${moduleHue.pixel}/>`;
  const id=s.work[s.category], original=creatures[s.category===0?id:id===0?0:id+1];
  const pattern=workFrame(s)?original.map(row=>row.slice(1)+row[0]):original;
  const hue=s.category===0?moduleHue.pixel:moduleHue.clock;
  const label=say(s,categories[s.category]), count=(id+1)+'/'+workCount(s);
  const border=s.pixelBorder===1?html`<rect x="2" y="2" width="156" height="124" fill="none" stroke=${hue} rx="4"/>`:
    s.pixelBorder===2?html`<path d="M3 18V3h15m124 0h15v15m0 92v15h-15m-124 0H3v-15" fill="none" stroke=${hue} stroke-width="2"/>`:null;
  return html`<${Backdrop}/>${border}
    <${Rect} x=${8} y=${8} w=${Math.min(110,textWidth(label)+20)} h=${20} fill=${tone.surface} r=${10}/>
    <${Rect} x=${14} y=${15} w=${6} h=${6} fill=${hue} r=${3}/>
    <${Text} x=${24} y=${23} value=${label} fill=${tone.muted} maxWidth=${90}/>
    <${PixelArt} pattern=${pattern} x=${52} y=${34} size=${7} color=${hue}/>
    <${Text} x=${10} y=${116} value=${works[s.category][id]} maxWidth=${112}/>
    <${Text} x=${150} y=${116} value=${count} fill=${tone.muted} anchor="end" size="small"/>`;
}

const lyricLines=['晚风经过窗边','城市慢慢亮起','把今夜留给你'];
// Lyrics: the whole screen is for the words. No title or style name; up and
// down switch the style, a one-pixel line shows the song's progress.
function Lyrics({s}) {
  if(!s.hasLyrics || (s.source==='BT'&&!s.btConnected))return html`<${Empty} title=${say(s,'暂无歌词')} hint=${say(s,'当前音源暂无歌词')} icon="lyrics" hue=${moduleHue.lyrics}/>`;
  const idx=Math.floor(s.progress/6)%lyricLines.length, mode=s.lyricTheme;
  const bg=['#0b0c10','#1d130e','#101217'][mode];
  const lead=mode===1?moduleHue.clock:mode===2?tone.text:tone.accent;
  const progress=Math.round(s.progress/180*136);
  return html`<${Rect} x=${0} y=${0} w=${160} h=${128} fill=${bg}/>
    ${mode===2?html`<${Text} x=${12} y=${54} value=${lyricLines[idx]} fill=${lead}/><${Text} x=${12} y=${76} value=${lyricLines[(idx+1)%lyricLines.length]} fill=${tone.muted}/>`:
      html`<${Text} x=${12} y=${60} value=${lyricLines[idx]} fill=${lead} scale=${2} maxWidth=${140}/><${Text} x=${12} y=${86} value=${lyricLines[(idx+1)%lyricLines.length]} fill=${tone.muted}/>`}
    <${Rect} x=${12} y=${114} w=${136} h=${1} fill=${tone.track} data-lyric-progress="1"/>
    <${Rect} x=${12} y=${114} w=${progress} h=${1} fill=${lead}/>
    <${Rect} x=${11+progress} y=${113} w=${2} h=${3} fill=${lead}/>`;
}

// Same-level position for content pages: small carousel dots float in after
// an up/down switch and fade out. Watch faces show none: the face itself is
// the feedback. Settings keep their dots on screen.
const railHold=900, railFade=600;
function contentPosition(s) {
  switch(s.module){
    case 'photo': return [s.photoIndex,photoCount(s)];
    case 'pixel': return [s.work[s.category],workCount(s)];
    case 'lyrics': return [s.lyricTheme,themes.length];
  }
  return [0,0];
}
function ContentDots({s}) {
  const age=s.now-(s.levelAt ?? -Infinity);
  if(!(age>=0 && age<railHold+railFade))return null;
  const [index,count]=contentPosition(s);
  const opacity=age<railHold?1:Math.max(0,Math.round((1-(age-railHold)/railFade)*4)/4);
  return html`<${Dots} index=${index} count=${count} cy=${64} opacity=${opacity} backdrop=${true}/>`;
}

function Content({s}) {
  const body=s.module==='photo'?html`<${Photo} s=${s}/>`:s.module==='pixel'?html`<${Pixel} s=${s}/>`:
    s.module==='lyrics'?html`<${Lyrics} s=${s}/>`:html`<${Backdrop}/><${Clock} s=${s}/>`;
  return html`<${Area} name="content">${body}<${ContentDots} s=${s}/></${Area}>`;
}

// ---------------------------------------------------------------------------
// Sub pages and popups.
// Sub page header: a small back mark in a full 36 × 32 target, the title
// centred, no icon in front of it and no rule under it.
function Header({s,m,g}) {
  const back=m.page!=='setupLanguage';
  // Centred when it fits between the back target and its mirror; a longer
  // title starts after the back mark and may use the right side too.
  const bw=g.backWidth, height=g.headerHeight, title=say(s,m.title), room=160-2*bw, wide=160-bw-metrics.textInset;
  const label=textWidth(title)<=room?html`<${Text} x=${80} y=${Math.round(height/2)+5} value=${title} fill=${tone.text} anchor="middle"/>`:
    html`<${LabelBlock} x=${bw} top=${0} value=${title} color=${tone.text} width=${wide-(s.muted?18:0)} elapsed=${s.now-s.lastTouch} height=${height}/>`;
  return html`<${Area} name="header">
    <${Rect} x=${0} y=${0} w=${160} h=${height} fill=${tone.bg}/>
    ${back?html`<${Hit} attrs=${{'data-screen-back':'1'}} x=${0} y=${0} w=${bw} h=${height}><${Icon} kind="back" x=${8} y=${Math.round(height/2)-8} color=${tone.muted}/></${Hit}>`:null}
    ${label}
  </${Area}>`;
}

// The shared settings gear of a popup: one fixed place, the top right corner.
function GearKey() {
  return html`<${Area} name="header"><${Hit} attrs=${{'data-screen-command':'settings'}} x=${124} y=${0} w=${36} h=${32}>
    <${Rect} x=${131} y=${5} w=${22} h=${22} fill=${tone.bg} r=${11}/>
    <${Icon} kind="gear" x=${134} y=${8}/>
  </${Hit}></${Area}>`;
}

// One focus language for every row: a lime-tinted pill and a short lime bar.
function FocusPill({x,y,w,h}) {
  return html`<${Rect} x=${x} y=${y+2} w=${w} h=${h-4} fill=${tone.focus} r=${metrics.pill}/><${Rect} x=${x+3} y=${y+Math.round(h/2)-5} w=${2} h=${10} fill=${tone.accent} r=${1}/>`;
}
const Check=({x,cy})=>html`<${Rect} x=${x} y=${cy-7} w=${14} h=${14} fill=${tone.accent} r=${7}/><${Icon} kind="check" x=${x-1} y=${cy-8} color=${tone.ink} data-checked="1"/>`;

// Rows show no values: only a switch, or a chevron that opens the list where
// the current value is marked.
function Trailing({c,right,cy}) {
  if(c.kind==='switch'||c.kind==='timer')return [html`<${Switch} x=${right-26} cy=${cy} on=${c.on}/>`,30];
  return [html`<${Icon} kind="chevron" x=${right-13} y=${cy-8} color=${c.danger?tone.danger:tone.muted}/>`,14];
}
function SettingRow({s,c,i,x,y,w,h,focus=false,visual=w,card=false}) {
  const color=c.danger?tone.danger:focus?tone.accent:tone.text, right=x+visual-6;
  const icon=c.icon && card;
  const lx=x+(icon?24:metrics.textInset+(focus?4:0)), cy=y+Math.round(h/2);
  const [tail,tw]=Trailing({c,right,cy});
  return html`<${Hit} attrs=${{'data-action-row':String(i)}} x=${x} y=${y} w=${w} h=${h}>
    ${card?html`<${Rect} x=${x} y=${y} w=${visual} h=${h} fill=${focus?tone.focus:tone.surface} r=${metrics.radius}/>`:focus?html`<${FocusPill} x=${x} y=${y} w=${visual} h=${h}/>`:null}
    ${icon?html`<${Icon} kind=${c.icon} x=${x+4} y=${cy-8}/>`:null}
    <${LabelBlock} x=${lx} top=${y} value=${say(s,c.label)} color=${color} width=${right-tw-2-lx} elapsed=${s.now-s.lastTouch} height=${h}/>
    ${tail}
  </${Hit}>`;
}

// Photos popup: four icon keys across the top, no words. Album, now playing,
// single / slideshow (shows the current mode) and settings.
function PhotoBar({s,m}) {
  const kinds=['album','nowPlaying',s.photoPaused?'single':'slideshow','gear'], w=38, top=4, h=36;
  return html`<${Area} name="popup">
    <${Rect} x=${0} y=${0} w=${160} h=${top+h+4} fill=${tone.raised} r=${metrics.radius}/>
    <${Rect} x=${0} y=${0} w=${160} h=${8} fill=${tone.raised}/>
    <${Rect} x=${0} y=${top+h+4} w=${160} h=${1} fill=${tone.line}/>
    ${kinds.map((kind,i)=>{
      const x=4+i*w, focus=i===m.cursor;
      return html`<${Hit} attrs=${{'data-action-row':String(i)}} x=${x} y=${top} w=${w} h=${h}><desc>${say(s,m.rows[i])}</desc>
        <${Rect} x=${x+3} y=${top+2} w=${w-6} h=${h-4} fill=${focus?tone.focus:tone.surface} r=${metrics.pill} stroke=${focus?tone.accent:'none'} stroke-opacity=".6"/>
        <${Icon} kind=${kind} x=${x+Math.round(w/2)-8} y=${top+Math.round(h/2)-8} color=${tone.text}/>
      </${Hit}>`;
    })}
  </${Area}>`;
}

// A list is one continuous strip under the finger. Rows scroll by `layer.scroll`
// pixels; only rows fully inside the viewport carry touch targets, so every
// target stays at least 32 px tall. Popups draw the content behind them and
// sit as a sheet under the top strip; sub pages draw their header last, so it
// masks rows that slide beneath it.
function List({s,m,popup=false}) {
  const g=layoutOf(s), geo=listGeometry(s,m.page,m.rows.length);
  const grid=geo.grid, scroll=s.stack.at(-1)?.scroll ?? 0;
  const bottom=geo.top+geo.viewport;
  const railGap=geo.max>0?4:0;
  const items=[];
  for(let i=0;i<m.rows.length;i++){
    const line=Math.floor(i/geo.columns), col=i%geo.columns;
    const x=g.contentX+(grid?col*(g.gridCellWidth+g.gridColumnGap):0);
    const y=Math.round(geo.top+line*geo.pitch-scroll), h=geo.row;
    if(y+h<=geo.top || y>=bottom)continue;
    const live=y>=geo.top && y+h<=bottom;
    const w=grid?g.gridCellWidth:160-2*g.contentX;
    const selected=i===m.checked,focus=i===m.cursor;
    const raw=['language','setupLanguage','works'].includes(m.page) || (m.page==='preset' && !presets.includes(m.rows[i])) || (m.page==='choice' && m.raw);
    const label=raw?m.rows[i]:say(s,m.rows[i]);
    let item;
    if(m.controls?.[i])item=html`<${SettingRow} s=${s} c=${{...m.controls[i],label:m.rows[i]}} i=${i} x=${x} y=${y} w=${w} h=${h} focus=${focus} visual=${w-railGap}/>`;
    else if(grid)item=html`<${Tile} s=${s} i=${i} x=${x} y=${y} w=${w} h=${h} label=${label} focus=${focus} selected=${selected}/>`;
    else {
      const visual=w-railGap;
      let tx=x+metrics.textInset+(focus?4:0);
      const thumb=m.page==='faces'?html`<${FaceThumb} id=${faceList(s)[i].id} x=${x+(focus?9:5)} y=${y+2}/>`:null;
      if(thumb)tx=x+(focus?50:46);
      const width=x+visual-tx-(selected?22:metrics.textInset);
      const color=m.page==='about'?(i%2?tone.muted:tone.text):focus?tone.accent:tone.text;
      item=html`<${Hit} attrs=${{'data-action-row':String(i)}} x=${x} y=${y} w=${w} h=${h}>
        ${focus?html`<${FocusPill} x=${x} y=${y} w=${visual} h=${h}/>`:null}
        ${thumb}
        <${LabelBlock} x=${tx} top=${y} value=${label} color=${color} width=${width} elapsed=${s.now-s.lastTouch} height=${h}/>
        ${selected?html`<${Check} x=${x+visual-20} cy=${y+Math.round(h/2)}/>`:null}
      </${Hit}>`;
    }
    // Rows sliding past an edge are drawn but not touchable.
    items.push(live?item:html`<g data-row-partial=${String(i)}><${HitsOff}>${item}</${HitsOff}></g>`);
  }
  const empty=!m.rows.length?html`<${Text} x=${80} y=${82} value=${say(s,m.page==='works'?'在 App 添加作品':'空相簿')} fill=${tone.muted} anchor="middle"/>`:null;
  const list=html`<${Area} name=${popup?'popup':'content'}>${items}${empty}<${Scrollbar} scroll=${scroll} max=${geo.max} viewport=${geo.viewport} content=${geo.content} top=${geo.top+3} bottom=${bottom-3}/></${Area}>`;
  if(popup){
    // The sheet keeps the top strip of the content visible: a tap there closes it.
    const top=geo.top-4;
    return html`<${Content} s=${s}/>
      <g data-popup=${m.page}><${Rect} x=${0} y=${top} w=${160} h=${128-top} fill=${tone.raised} r=${metrics.radius}/>
      <${Rect} x=${0} y=${top} w=${160} h=${1} fill=${tone.line}/>
      <${Rect} x=${70} y=${top+1} w=${20} h=${2} fill=${tone.track} r=${1}/>
      ${list}</g>
      ${gearPages.has(m.page)?html`<${GearKey}/>`:null}`;
  }
  return html`<${Backdrop}/>${list}<${Header} s=${s} m=${m} g=${g}/>`;
}
function Tile({s,i,x,y,w,h,label,focus,selected}) {
  // Photo grid tile: thumbnail on top, one label line below.
  const f=albumPhotos[s.browseAlbum][i], px=x+6, py=y+6;
  const color=focus?tone.accent:tone.text;
  return html`<${Hit} attrs=${{'data-action-row':String(i)}} x=${x} y=${y} w=${w} h=${h}>
    <${Rect} x=${x} y=${y+1} w=${w} h=${h-2} fill=${focus?tone.focus:tone.surface} r=${metrics.pill} stroke=${focus?tone.accent:'none'} stroke-opacity=".55"/>
    <${Rect} x=${px} y=${py} w=${20} h=${14} fill=${['#c59c72','#7ea49b','#c68e89','#8c92b4'][f]} r=${3}/><${Line} x1=${px+3} y1=${py+11} x2=${px+8} y2=${py+6} color=${tone.text} width=${2}/><${Line} x1=${px+8} y1=${py+6} x2=${px+17} y2=${py+11} color=${tone.text} width=${2}/>
    <${LineFrames} x=${x+6} y=${y+38} value=${label} color=${color} width=${w-10} elapsed=${s.now-s.lastTouch} markY=${y+h-3}/>
    ${selected?html`<${Check} x=${x+w-19} cy=${y+12}/>`:null}
  </${Hit}>`;
}

// ---------------------------------------------------------------------------
// Settings: seven groups in a vertical carousel, each one screen, marked by
// the small dots at the right. No group titles: each group is a set of
// blocks (cards) whose icons say what they are.
const Part=({i,j,x,y,w,h,label,children})=>html`<${Hit} attrs=${label?{'data-screen-command':'part:'+i+':'+j,'aria-label':label}:{'data-screen-command':'part:'+i+':'+j}} x=${x} y=${y} w=${w} h=${h}>${children}</${Hit}>`;
function StepKey({i,j,x,y,w,h,kind}) {
  return html`<${Part} i=${i} j=${j} x=${x} y=${y} w=${w} h=${h}><${Rect} x=${x+2} y=${y+3} w=${w-4} h=${h-6} fill=${tone.raised} r=${metrics.pill}/><${Icon} kind=${kind} x=${x+Math.round(w/2)-8} y=${y+Math.round(h/2)-8} color=${tone.text}/></${Part}>`;
}
function Meter({x,y,w,h,value,low,high,iconKind,enabled=true}) {
  const ratio=Math.min(1,Math.max(0,(value-low)/Math.max(1,high-low)));
  const label=String(value), color=enabled?tone.accent:tone.muted;
  const head=iconKind?html`<${Icon} kind=${iconKind} x=${x+Math.round(w/2)-Math.round(textWidth(label,'small')/2)-11} y=${y+3}/>`:null;
  const tx=x+Math.round(w/2)+(iconKind?9:0);
  const fill=Math.round((w-12)*ratio);
  return html`${head}<${Text} x=${tx} y=${y+16} value=${label} fill=${enabled?tone.text:tone.muted} anchor="middle" size="small"/>
    <${Rect} x=${x+6} y=${y+h-9} w=${w-12} h=${2} fill=${tone.track} r=${1} data-meter-track="1"/>
    <${Rect} x=${x+6} y=${y+h-9} w=${fill} h=${2} fill=${color} r=${1} data-meter-fill="1"/>
    ${enabled&&fill>0?html`<${Rect} x=${x+5+fill} y=${y+h-11} w=${3} h=${6} fill=${tone.text} r=${1}/>`:null}`;
}
// Segmented control: one track, the chosen option a solid lime pill.
function Segments({s,i,x,y,w,h,options,active,labelOf}) {
  const n=options.length, cw=Math.floor((w-(n-1)*2)/n);
  return html`<${Rect} x=${x} y=${y} w=${w} h=${h} fill=${tone.surface} r=${metrics.radius}/>
    ${options.map((option,j)=>{
      const on=j===active, cx=x+j*(cw+2);
      return html`<${Part} i=${i} j=${j} x=${cx} y=${y} w=${cw} h=${h}>
        ${on?html`<${Rect} x=${cx+2} y=${y+3} w=${cw-4} h=${h-6} fill=${tone.accent} r=${5}/>`:null}
        <${LabelBlock} x=${cx+6} top=${y} value=${labelOf(option)} color=${on?tone.ink:tone.text} width=${cw-10} elapsed=${s.now-s.lastTouch} height=${h}/>
      </${Part}>`;
    })}`;
}
// A group with one function is one large block: the icon at 2×, the name
// under it. Status is the icon's colour, not a word.
function BigTile({s,c,i,x,y,w,h}) {
  const label=say(s,c.label), off=c.on===false;
  return html`<${Hit} attrs=${{'data-action-row':String(i)}} x=${x} y=${y} w=${w} h=${h}>
    <${Rect} x=${x} y=${y} w=${w} h=${h} fill=${tone.surface} r=${10}/>
    <g transform=${'translate('+(x+Math.round(w/2)-16)+' '+(y+12)+') scale(2)'}><${Icon} kind=${c.icon} x=${0} y=${0} color=${tone.muted} mono=${off}/></g>
    ${c.on!==undefined?html`<${Rect} x=${x+Math.round(w/2)+12} y=${y+14} w=${5} h=${5} fill=${c.on?tone.accent:tone.track} r=${2} data-status=${c.on?'on':'off'}/>`:null}
    <${LabelBlock} x=${x+10} top=${y+h-34} value=${label} color=${tone.text} width=${w-20} elapsed=${s.now-s.lastTouch} height=${28}/>
    ${c.on===undefined?html`<${Icon} kind="chevron" x=${x+w-18} y=${y+h-28} color=${tone.muted}/>`:null}
  </${Hit}>`;
}
function SettingsPanel({s,m}) {
  // Blocks are centred vertically; three rows leave 12 px above for status.
  const R=metrics.panelRow, G=4, x=4, W=146, n=m.controls.length, top=Math.round((128-(n*R+(n-1)*G))/2);
  const low=s.rules?.model?.rangeMin ?? 0, high=s.rules?.model?.rangeMax ?? 100;
  const rows=m.controls.map((c,i)=>{
    const y=top+i*(R+G);
    switch(c.kind){
      case 'tile': return html`<g data-row-kind="tile" data-row=${i}><${BigTile} s=${s} c=${c} i=${i} x=${x} y=${18} w=${W} h=${92}/></g>`;
      case 'stepper': {
        const range=c.key==='displayBrightness'?[10,100]:[low,high];
        return html`<g data-row-kind="stepper" data-row=${i}><desc>${say(s,c.label)}</desc>
          <${Rect} x=${x} y=${y} w=${W} h=${R} fill=${tone.surface} r=${metrics.radius}/>
          <${StepKey} i=${i} j=${0} x=${x} y=${y} w=${34} h=${R} kind="minus"/>
          <${Meter} x=${x+36} y=${y} w=${W-72} h=${R} value=${c.value} low=${range[0]} high=${range[1]} iconKind=${c.icon}/>
          <${StepKey} i=${i} j=${1} x=${x+W-34} y=${y} w=${34} h=${R} kind="plus"/></g>`;
      }
      case 'segment': case 'pair':
        return html`<g data-row-kind=${c.kind} data-row=${i}><${Segments} s=${s} i=${i} x=${x} y=${y} w=${W} h=${R} options=${c.options} active=${c.kind==='segment'?c.index:-1} labelOf=${o=>o==='USB'?o:say(s,o)}/></g>`;
      case 'swatches': {
        // Five swatches share the full 160 px width: contiguous 32 px targets
        // that reach the screen edges, each drawn inside its target.
        const n=c.options.length, hw=Math.floor(160/n);
        return html`<g data-row-kind="swatches" data-row=${i}>${c.options.map((option,j)=>{
          const hx=j*hw, cx=x+1+j*29, cw=26, on=j===c.index;
          return html`<${Part} i=${i} j=${j} x=${hx} y=${y} w=${hw} h=${R} label=${say(s,option)}>
            ${on?html`<${Rect} x=${cx-2} y=${y+1} w=${cw+4} h=${R-2} fill="none" stroke=${tone.text} stroke-width="2" r=${8}/>`:null}
            <${Rect} x=${cx+(on?2:0)} y=${y+3+(on?2:0)} w=${cw-(on?4:0)} h=${R-6-(on?4:0)} fill=${colorValues[j]} r=${on?4:6} data-color-swatch=${String(j)}/>
          </${Part}>`;
        })}</g>`;
      }
      case 'effects': {
        const sw=36, cw=W-sw-2, sx=x+W-sw;
        const bars=lightSpeeds.map((_,k)=>html`<${Rect} x=${sx+8+k*4} y=${y+25-(k+1)*3} w=${3} h=${(k+1)*3} fill=${k<=c.speed?tone.accent:tone.track} r=${1}/>`);
        return html`<g data-row-kind="effects" data-row=${i}>
          <${Segments} s=${s} i=${i} x=${x} y=${y} w=${cw} h=${R} options=${c.options} active=${c.index} labelOf=${o=>say(s,o)}/>
          <${Part} i=${i} j=${2} x=${sx} y=${y} w=${sw} h=${R} label=${say(s,'动态速度')+' · '+say(s,lightSpeeds[c.speed])}><${Rect} x=${sx} y=${y} w=${sw} h=${R} fill=${tone.surface} r=${metrics.radius}/>${bars}</${Part}></g>`;
      }
      default: return html`<${SettingRow} s=${s} c=${c} i=${i} x=${x} y=${y} w=${W} h=${R} card=${true}/>`;
    }
  });
  return html`<${Backdrop}/>
    <${Area} name="content"><desc>${say(s,settingGroups[s.settingsGroup])}</desc>${rows}<${Dots} index=${s.settingsGroup} count=${settingGroups.length} cy=${64}/></${Area}>`;
}

// ---------------------------------------------------------------------------
// Overlays. Knob and key feedback is a small capsule with a pixel icon; only
// messages that need words show text.
const Capsule=({x,y,w,h})=>html`<${Rect} x=${x} y=${y} w=${w} h=${h} fill=${tone.raised} r=${Math.round(h/2)} stroke=${tone.line}/>`;
function Toast({message}) {
  const maxWidth=136;
  if(textWidth(message)<=maxWidth){
    const w=Math.max(40,textWidth(message)+20), x=Math.round((160-w)/2);
    return html`<${Capsule} x=${x} y=${98} w=${w} h=${24}/><${Text} x=${80} y=${115} value=${message} anchor="middle" maxWidth=${maxWidth}/>`;
  }
  const [first,second]=splitLabel(message,maxWidth);
  return html`<${Rect} x=${6} y=${78} w=${148} h=${44} fill=${tone.raised} r=${12} stroke=${tone.line}/>
    <${Text} x=${12} y=${95} value=${first} maxWidth=${maxWidth}/><${Text} x=${12} y=${114} value=${second} maxWidth=${maxWidth}/>`;
}
const toastIcons={mute:s=>s.muted?'mute':'volume',lamp:s=>s.lightOn?'lamp':'lampOff',source:s=>s.source==='USB'?'usb':'bluetooth',
  track:(s,o)=>o.text==='上一首'?'previous':'next',bluetooth:()=>'bluetooth',sync:()=>'sync'};
function IconToast({s,o}) {
  const kind=toastIcons[o.kind](s,o), dim=(o.kind==='source'&&s.source!=='USB'&&!s.btConnected)||(o.kind==='bluetooth'&&!s.btConnected);
  return html`<${Capsule} x=${62} y=${98} w=${36} h=${24}/><${Icon} kind=${kind} x=${72} y=${102} color=${tone.muted} mono=${dim} data-feedback-icon=${o.kind}/><desc>${say(s,o.text)}</desc>`;
}
function KnobMeter({s,o}) {
  const low=s.rules?.model?.rangeMin ?? 0, high=s.rules?.model?.rangeMax ?? 100;
  const ratio=Math.max(0,Math.min(1,(o.value-low)/Math.max(1,high-low)));
  const x=34, w=92, track=48, fill=Math.round(track*ratio);
  const kind=o.kind==='light'?(s.lightOn?'lamp':'lampOff'):(s.muted?'mute':'volume');
  return html`<${Capsule} x=${x} y=${100} w=${w} h=${22}/>
    <${Icon} kind=${kind} x=${x+5} y=${103} data-feedback-icon=${o.kind}/>
    <${Rect} x=${x+24} y=${110} w=${track} h=${2} fill=${tone.track} r=${1} data-meter-track="1"/>
    <${Rect} x=${x+24} y=${110} w=${fill} h=${2} fill=${tone.accent} r=${1} data-meter-fill="1"/>
    <${Text} x=${x+w-8} y=${116} value=${String(o.value)} fill=${tone.text} anchor="end" size="small" data-meter-value="1"/>
    <desc>${say(s,o.text)}</desc>`;
}
// Module switch: only a row of small dots at the bottom edge, the current
// module a short bar in its hue.
function ModuleDots({s}) {
  const keys=moduleKeys(s), hue=moduleHue[s.module] ?? tone.accent;
  const width=(keys.length-1)*5+6, x0=Math.round((160-width)/2);
  let x=x0;
  const dots=keys.map(key=>{
    const active=key===s.module, at=x;
    x+=active?9:5;
    return html`<${Rect} x=${at} y=${121} w=${active?6:2} h=${2} fill=${active?hue:tone.track} r=${1} data-module-dot=${key}/>`;
  });
  return html`<${Rect} x=${x0-5} y=${117} w=${width+10} h=${10} fill=${tone.bg} r=${5}/>${dots}<desc>${say(s,modules[s.module])}</desc>`;
}
function Overlay({s,progress}) {
  if(progress!==null)return html`<g data-power-progress="1" data-sketch-region="feedback" pointer-events="none">
    <${Rect} x=${6} y=${82} w=${148} h=${40} fill=${tone.raised} r=${12} stroke=${tone.line}/>
    <${Text} x=${12} y=${99} value=${say(s,'按住待机')}/>
    <${Rect} x=${12} y=${108} w=${136} h=${4} fill=${tone.track} r=${2}/>
    <${Rect} x=${12} y=${108} w=${Math.round(136*progress)} h=${4} fill=${tone.accent} r=${2}/></g>`;
  if(!s.overlay)return null;
  const o=s.overlay;
  const body=['volume','light'].includes(o.kind)?html`<${KnobMeter} s=${s} o=${o}/>`:o.kind==='module'?html`<${ModuleDots} s=${s}/>`:
    toastIcons[o.kind]?html`<${IconToast} s=${s} o=${o}/>`:html`<${Toast} message=${o.literal?o.text:say(s,o.text)}/>`;
  return html`<g class="bt-feedback" data-sketch-region="feedback" data-feedback-overlay="1" data-feedback-kind=${o.kind} pointer-events="none">${body}</g>`;
}
// Mute status: one small icon, fixed at the top right; a popup gear moves it left.
function MutedBadge({s,m}) {
  const x=m && gearPages.has(m.page)?110:142, y=0;
  return html`<g data-status-muted="1" data-sketch-region="feedback" style="pointer-events:none">
    <${Rect} x=${x+1} y=${y+1} w=${14} h=${14} fill=${tone.bg} r=${4}/>
    <${Icon} kind="mute" x=${x} y=${y} data-status-icon="mute"/>
  </g>`;
}

function Screen({s,progress,sketch}) {
  const m=menu(s);
  const {width=160,height=128}=s.rules?.screen || {};
  const appearance=s.rules?.appearance ?? {};
  const palette=['accent','text','muted','selection'].filter(key=>/^#[0-9a-f]{6}$/i.test(appearance[key])).map(key=>'--lcd-'+key+':'+appearance[key]).join(';');
  const on=!s.screenOff&&!s.standby;
  let inside=null;
  if(on){
    const g=layoutOf(s);
    const top=m?.page==='settings'?0:g.headerHeight;
    const page=!m?html`<${Content} s=${s}/>`:m.page==='settings'?html`<${SettingsPanel} s=${s} m=${m}/>`:
      m.page==='photoMenu'?html`<${Content} s=${s}/><g data-popup="photoMenu"><${PhotoBar} s=${s} m=${m}/></g>`:
      html`<${List} s=${s} m=${m} popup=${popupPages.has(m.page)}/>`;
    inside=html`      ${page}
      ${s.muted?html`<${MutedBadge} s=${s} m=${m}/>`:null}
      <${Overlay} s=${s} progress=${progress}/>
      ${sketch?html`<g data-sketch-guides="1" pointer-events="none" fill="none" stroke="#9edaba" stroke-dasharray="2 2"><rect x="1" y="1" width="158" height="126"/>${m&&top?html`<path d=${'M0 '+top+'h160'}/>`:null}</g>`:null}`;
  }
  // The drawing uses the source board's 160 × 128 coordinate grid. Fit the
  // entire grid inside the configured viewport without cropping touch targets.
  return html`<svg width=${Number(width)} height=${Number(height)} viewBox="0 0 160 128" data-device-page=${m?.page ?? s.module} data-device-module=${s.module} data-setup-complete=${String(Boolean(s.setupComplete))} data-popup=${m&&popupPages.has(m.page)?'1':undefined} style=${palette} preserveAspectRatio="xMidYMid meet" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
    <rect x="0" y="0" width="160" height="128" fill="#05070a"/>${inside}</svg>`;
}

export function screenMarkup(s, progress=null, {sketch=false}={}) {
  setTextLocale(s.locale ?? 'zh-Hans');
  return toMarkup(html`<${Screen} s=${s} progress=${progress} sketch=${sketch}/>`);
}
export function screenLabel(s){
  if(s.standby || s.screenOff)return say(s,s.standby?'待机':'息屏');
  const m=menu(s);
  if(!m)return say(s,modules[s.module])+' · '+(moduleKeys(s).indexOf(s.module)+1)+'/'+moduleKeys(s).length;
  if(m.page==='settings')return say(s,m.title)+' · '+(s.settingsGroup+1)+'/'+settingGroups.length;
  const geo=listGeometry(s,m.page,m.rows.length);
  return say(s,m.title)+(geo.max>0?' · '+(m.cursor+1)+'/'+m.rows.length:'');
}
