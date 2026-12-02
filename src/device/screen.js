// BarToo LCD renderer. Pages are Preact components (htm templates) that
// render to one SVG string at the panel's native 160 × 128 grid.
// Visual system "Pixel Glow": near-black glass, warm white 1× pixel text,
// one electric-lime accent and a hue per module. See docs/lcd-standard.md.
import { albums, albumPhotos, categories, clockText, clockPeriod, colorValues, menu, moduleKeys, modules, photoCount, presets, trackName, temperatureText, workCount, workFrame, works, settingGroups, faceList, lightSpeeds, themes, layoutOf, listGeometry } from './model.js';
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
function Lyrics({s}) {
  if(!s.hasLyrics || (s.source==='BT'&&!s.btConnected))return html`<${Empty} title=${say(s,'暂无歌词')} hint=${say(s,'当前音源暂无歌词')} icon="lyrics" hue=${moduleHue.lyrics}/>`;
  const idx=Math.floor(s.progress/6)%lyricLines.length, mode=s.lyricTheme;
  const bg=['#0b0c10','#1d130e','#101217'][mode];
  const lead=mode===1?moduleHue.clock:mode===2?tone.text:tone.accent;
  const progress=Math.round(s.progress/180*140);
  return html`<${Rect} x=${0} y=${0} w=${160} h=${128} fill=${bg}/>
    <${Icon} kind="lyrics" x=${10} y=${10} color=${moduleHue.lyrics}/>
    <${Text} x=${32} y=${23} value=${trackName(s)} maxWidth=${118}/>
    ${mode===2?html`<${Text} x=${10} y=${60} value=${lyricLines[idx]} fill=${lead}/><${Text} x=${10} y=${80} value=${lyricLines[(idx+1)%lyricLines.length]} fill=${tone.muted}/>`:
      html`<${Text} x=${10} y=${66} value=${lyricLines[idx]} fill=${lead} scale=${2} maxWidth=${142}/><${Text} x=${10} y=${90} value=${lyricLines[(idx+1)%lyricLines.length]} fill=${tone.muted}/>`}
    <${Rect} x=${10} y=${110} w=${140} h=${2} fill=${tone.track} r=${1}/>
    <${Rect} x=${10} y=${110} w=${progress} h=${2} fill=${lead} r=${1}/>
    <${Rect} x=${8+progress} y=${108} w=${5} h=${6} fill=${lead} r=${2}/>`;
}

// Same-level position for content pages: carousel dots float in after an
// up/down switch and fade out. Settings keep their dots on screen.
const railHold=900, railFade=600;
function contentPosition(s) {
  switch(s.module){
    case 'clock': return [s.clockFace,faceList(s).length];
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
// Lists and sheets.
const hasGear=page=>['faces','categories','themes'].includes(page);
function RoundKey({x,y,w,h,kind}) {
  const cx=x+Math.round(w/2), cy=y+Math.round(h/2);
  // Icon only: the 36 × 32 target stays, the glass around it stays quiet.
  return html`<${Icon} kind=${kind} x=${cx-8} y=${cy-8} color=${kind==='gear'?tone.muted:tone.text}/>`;
}
// Level gradient: one bar per menu level, rising left to right; the levels
// reached so far are lit in the module hue. Level one (content) has none.
function LevelMark({x,cy,depth,hue}) {
  const n=Math.max(depth,3);
  return html`<g data-level=${String(depth)}>${Array.from({length:n},(_,i)=>{
    const h=3+i*3;
    return html`<${Rect} x=${x+i*3} y=${cy+5-h} w=${2} h=${h} fill=${i<depth?hue:tone.track}/>`;
  })}</g>`;
}
function Header({s,m,g}) {
  const back=m.page!=='setupLanguage', gear=hasGear(m.page);
  const bw=g.backWidth, aw=g.actionWidth, height=g.headerHeight;
  const depth=Math.max(1,s.stack.length), marks=Math.max(depth,3)*3-1;
  const left=(back?bw+2:metrics.textInset)+marks+2;
  const right=(gear?160-aw:160-metrics.textInset)-(s.muted?28:0);
  return html`<${Area} name="header">
    <${Rect} x=${0} y=${0} w=${160} h=${height} fill=${tone.bg}/>
    <${Rect} x=${back?bw:0} y=${height-1} w=${160-(back?bw:0)-(gear?aw:0)} h=${1} fill=${tone.line}/>
    <${LevelMark} x=${left-marks-2} cy=${Math.round(height/2)} depth=${depth} hue=${moduleHue[s.module] ?? tone.accent}/>
    ${back?html`<${Hit} attrs=${{'data-screen-back':'1'}} x=${0} y=${0} w=${bw} h=${height}><${RoundKey} x=${0} y=${0} w=${bw} h=${height} kind="back"/></${Hit}>`:null}
    ${gear?html`<${Hit} attrs=${{'data-screen-command':'settings'}} x=${160-aw} y=${0} w=${aw} h=${height}><${RoundKey} x=${160-aw} y=${0} w=${aw} h=${height} kind="gear"/></${Hit}>`:null}
    <${LabelBlock} x=${left} top=${0} value=${say(s,m.title)} color=${tone.text} width=${right-left} elapsed=${s.now-s.lastTouch} height=${height}/>
  </${Area}>`;
}

// One focus language for every row: a lime-tinted pill, lime label and a
// short lime bar. Idle rows sit on the glass, divided by hairlines.
function FocusPill({x,y,w,h}) {
  return html`<${Rect} x=${x} y=${y+2} w=${w} h=${h-4} fill=${tone.focus} r=${metrics.pill}/><${Rect} x=${x+3} y=${y+Math.round(h/2)-6} w=${2} h=${12} fill=${tone.accent} r=${1}/>`;
}

function Trailing({s,c,x,right,cy}) {
  if(c.kind==='switch')return [html`<${Switch} x=${right-26} cy=${cy} on=${c.on}/>`,30];
  if(c.kind==='timer'){
    return [html`<${Text} x=${right-31} y=${cy+5} value=${c.value} fill=${c.on?tone.text:tone.muted} anchor="end" size="small"/><${Switch} x=${right-26} cy=${cy} on=${c.on}/>`,31+textWidth(c.value,'small')];
  }
  if(c.value===undefined)return c.kind==='link'||c.kind==='action'?[html`<${Icon} kind="chevron" x=${right-14} y=${cy-8} color=${c.danger?tone.danger:tone.muted}/>`,16]:[null,0];
  const label=c.raw?String(c.value):say(s,c.value);
  // Values are secondary: muted, and in the 10 px strike when it covers them.
  // The lime arrows alone mark a value that cycles in place.
  return [html`<${Text} x=${right-15} y=${cy+5} value=${label} fill=${tone.muted} anchor="end" maxWidth=${right-15-x} size="small"/><${Icon} kind=${c.kind==='cycle'?'cycle':'chevron'} x=${right-12} y=${cy-8} color=${c.kind==='cycle'?tone.accent:tone.muted}/>`,textWidth(label,'small')+15];
}
// Setting rows: one line when label and value fit; otherwise the label takes
// the first line and the value the second (right-aligned). Values never truncate.
function SettingRow({s,c,i,x,y,w,h,focus=false,divider=false,visual=w}) {
  const color=c.danger?tone.danger:focus?tone.accent:tone.text, right=x+visual-metrics.textInset, lx=x+metrics.textInset+(focus?4:0);
  const inner=visual-metrics.textInset*2-(focus?4:0);
  const label=say(s,c.label), cy=y+Math.round(h/2);
  let [tail,tw]=Trailing({s,c,x:lx,right,cy}), body;
  if(textWidth(label)+tw+4<=inner || !tw || c.value===undefined)
    body=html`<${LabelBlock} x=${lx} top=${y} value=${label} color=${color} width=${inner-tw-2} elapsed=${s.now-s.lastTouch} height=${h}/>${tail}`;
  else {
    const top=y+Math.max(0,Math.round((h-32)/2));
    [tail]=Trailing({s,c,x:lx,right,cy:top+24});
    body=html`<${LineFrames} x=${lx} y=${top+13} value=${label} color=${color} width=${inner} elapsed=${s.now-s.lastTouch} markY=${y+h-3}/>${tail}`;
  }
  return html`<${Hit} attrs=${{'data-action-row':String(i)}} x=${x} y=${y} w=${w} h=${h}>
    ${focus?html`<${FocusPill} x=${x} y=${y} w=${visual} h=${h}/>`:null}
    ${divider&&!focus?html`<${Rect} x=${x+metrics.textInset} y=${y} w=${visual-metrics.textInset*2} h=${1} fill=${tone.line}/>`:null}
    ${body}
  </${Hit}>`;
}

const photoSymbols=['folder','albums','play','sliders'];
function Tile({s,m,i,x,y,w,h,label,focus,selected}) {
  // Tile: symbol or thumbnail on top, one label line below that pages if long.
  // Longer label: symbol inline and two lines, so short phrases still read in full.
  const stacked=textWidth(label)<=w-10, top=stacked?6:7;
  let art;
  if(m.page==='photoMenu'){
    const kind=i===2?(s.photoPaused?'play':'single'):photoSymbols[i];
    art=html`<${Icon} kind=${kind} x=${x+6} y=${y+top} color=${focus?tone.accent:moduleHue.photo}/>`;
  }else{
    const f=albumPhotos[s.browseAlbum][i], px=x+6, py=y+top+(stacked?0:1);
    art=html`<${Rect} x=${px} y=${py} w=${20} h=${14} fill=${['#c59c72','#7ea49b','#c68e89','#8c92b4'][f]} r=${3}/><${Line} x1=${px+3} y1=${py+11} x2=${px+8} y2=${py+6} color=${tone.text} width=${2}/><${Line} x1=${px+8} y1=${py+6} x2=${px+17} y2=${py+11} color=${tone.text} width=${2}/>`;
  }
  const color=focus?tone.accent:tone.text;
  return html`<${Hit} attrs=${{'data-action-row':String(i)}} x=${x} y=${y} w=${w} h=${h}>
    <${Rect} x=${x} y=${y+1} w=${w} h=${h-2} fill=${focus?tone.focus:tone.surface} r=${metrics.pill} stroke=${focus?tone.accent:'none'} stroke-opacity=".55"/>
    ${art}
    ${stacked?html`<${LineFrames} x=${x+6} y=${y+38} value=${label} color=${color} width=${w-10} elapsed=${s.now-s.lastTouch} markY=${y+h-3}/>`:
      html`<${LabelBlock} x=${x+5} top=${y} value=${label} color=${color} width=${w-10} elapsed=${s.now-s.lastTouch} inset=${m.page==='photoMenu'?20:24} height=${h}/>`}
    ${selected?html`<${Rect} x=${x+w-19} y=${y+5} w=${14} h=${14} fill=${tone.accent} r=${7}/><${Icon} kind="check" x=${x+w-20} y=${y+4} color=${tone.ink} width=${2} data-checked="1"/>`:null}
  </${Hit}>`;
}

// A list is one continuous strip under the finger. Rows scroll by `layer.scroll`
// pixels; only rows fully inside the viewport carry touch targets, so every
// target stays at least 32 px tall. The header is drawn last and masks rows
// that slide beneath it.
function List({s,m}) {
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
    const raw=['language','setupLanguage','works'].includes(m.page) || (m.page==='preset' && !presets.includes(m.rows[i]));
    const label=raw?m.rows[i]:say(s,m.rows[i]);
    let item;
    if(m.controls?.[i])item=html`<${SettingRow} s=${s} c=${{...m.controls[i],label:m.rows[i]}} i=${i} x=${x} y=${y} w=${w} h=${h} focus=${focus} divider=${i>0} visual=${w-railGap}/>`;
    else if(grid)item=html`<${Tile} s=${s} m=${m} i=${i} x=${x} y=${y} w=${w} h=${h} label=${label} focus=${focus} selected=${selected}/>`;
    else {
      const visual=w-railGap;
      let tx=x+metrics.textInset+(focus?4:0);
      const thumb=m.page==='faces'?html`<${FaceThumb} id=${faceList(s)[i].id} x=${x+(focus?9:5)} y=${y+2}/>`:null;
      if(thumb)tx=x+(focus?50:46);
      const width=x+visual-tx-(selected?22:metrics.textInset);
      const color=m.page==='about'?(i%2?tone.muted:tone.text):focus?tone.accent:tone.text;
      item=html`<${Hit} attrs=${{'data-action-row':String(i)}} x=${x} y=${y} w=${w} h=${h}>
        ${focus?html`<${FocusPill} x=${x} y=${y} w=${visual} h=${h}/>`:i>0?html`<${Rect} x=${x+metrics.textInset} y=${y} w=${visual-metrics.textInset*2} h=${1} fill=${tone.line}/>`:null}
        ${thumb}
        <${LabelBlock} x=${tx} top=${y} value=${label} color=${color} width=${width} elapsed=${s.now-s.lastTouch} height=${h}/>
        ${selected?html`<${Rect} x=${x+visual-20} y=${y+Math.round(h/2)-7} w=${14} h=${14} fill=${tone.accent} r=${7}/><${Icon} kind="check" x=${x+visual-21} y=${y+Math.round(h/2)-8} color=${tone.ink} data-checked="1"/>`:null}
      </${Hit}>`;
    }
    // Rows sliding past an edge are drawn but not touchable.
    items.push(live?item:html`<g data-row-partial=${String(i)}><${HitsOff}>${item}</${HitsOff}></g>`);
  }
  const empty=!m.rows.length?html`<${Text} x=${80} y=${82} value=${say(s,m.page==='works'?'在 App 添加作品':'空相簿')} fill=${tone.muted} anchor="middle"/>`:null;
  return html`<${Backdrop}/>
    <${Area} name="content">${items}${empty}<${Scrollbar} scroll=${scroll} max=${geo.max} viewport=${geo.viewport} content=${geo.content} top=${geo.top+3} bottom=${bottom-3}/></${Area}>
    <${Header} s=${s} m=${m} g=${g}/>`;
}
// ---------------------------------------------------------------------------
// Settings: seven groups in a vertical carousel, each one screen.
// Wireframe hierarchy: the module (level one) is the bare screen, each group
// is an outlined frame whose name sits on its top edge like a legend, and the
// controls inside the frame are the group's items.
function SettingsHeader({s}) {
  const h=metrics.panelHeader;
  return html`<${Area} name="header">
    <${Icon} kind="settings" x=${1} y=${4} color=${moduleHue.settings}/>
    <${LabelBlock} x=${20} top=${0} value=${say(s,settingGroups[s.settingsGroup])} color=${tone.text} width=${160-20-10-(s.muted?26:0)} elapsed=${s.now-s.lastTouch} height=${h}/>
  </${Area}>`;
}
const PanelFrame=({y,h})=>html`<g data-wireframe="group"><${Rect} x=${2} y=${y} w=${150} h=${h} fill="none" stroke=${tone.line} r=${metrics.radius} transform="translate(.5 .5)"/></g>`;
const Part=({i,j,x,y,w,h,label,children})=>html`<${Hit} attrs=${label?{'data-screen-command':'part:'+i+':'+j,'aria-label':label}:{'data-screen-command':'part:'+i+':'+j}} x=${x} y=${y} w=${w} h=${h}>${children}</${Hit}>`;
function StepKey({i,j,x,y,w,h,kind}) {
  return html`<${Part} i=${i} j=${j} x=${x} y=${y} w=${w} h=${h}><${Rect} x=${x+2} y=${y+3} w=${w-4} h=${h-6} fill=${tone.raised} r=${metrics.pill}/><${Icon} kind=${kind} x=${x+Math.round(w/2)-8} y=${y+Math.round(h/2)-8} color=${tone.text}/></${Part}>`;
}
function Meter({x,y,w,h,value,low,high,iconKind,enabled=true}) {
  const ratio=Math.min(1,Math.max(0,(value-low)/Math.max(1,high-low)));
  const label=String(value), color=enabled?tone.accent:tone.muted;
  const head=iconKind?html`<${Icon} kind=${iconKind} x=${x+Math.round(w/2)-Math.round(textWidth(label,'small')/2)-11} y=${y+4} color=${color}/>`:null;
  const tx=x+Math.round(w/2)+(iconKind?9:0);
  const fill=Math.round((w-12)*ratio);
  return html`${head}<${Text} x=${tx} y=${y+17} value=${label} fill=${enabled?tone.text:tone.muted} anchor="middle" size="small"/>
    <${Rect} x=${x+6} y=${y+h-9} w=${w-12} h=${3} fill=${tone.track} r=${1} data-meter-track="1"/>
    <${Rect} x=${x+6} y=${y+h-9} w=${fill} h=${3} fill=${color} r=${1} data-meter-fill="1"/>
    ${enabled&&fill>0?html`<${Rect} x=${x+4+fill} y=${y+h-11} w=${5} h=${7} fill=${tone.text} r=${2}/>`:null}`;
}
// Segmented control: one track, the chosen option a solid lime pill.
function Segments({s,c,i,x,y,w,h,options,active,labelOf}) {
  const n=options.length, cw=Math.floor((w-(n-1)*2)/n);
  return html`<${Rect} x=${x} y=${y+2} w=${w} h=${h-4} fill=${tone.surface} r=${metrics.pill}/>
    ${options.map((option,j)=>{
      const on=j===active, cx=x+j*(cw+2);
      return html`<${Part} i=${i} j=${j} x=${cx} y=${y} w=${cw} h=${h}>
        ${on?html`<${Rect} x=${cx+2} y=${y+4} w=${cw-4} h=${h-8} fill=${tone.accent} r=${6}/>`:null}
        <${LabelBlock} x=${cx+4} top=${y} value=${labelOf(option)} color=${on?tone.ink:tone.text} width=${cw-8} elapsed=${s.now-s.lastTouch} height=${h}/>
      </${Part}>`;
    })}`;
}
function SettingsPanel({s,m}) {
  const H=metrics.panelHeader+2, R=metrics.panelRow, G=metrics.panelGap, x=4, W=146;
  const low=s.rules?.model?.rangeMin ?? 0, high=s.rules?.model?.rangeMax ?? 100;
  const rows=m.controls.map((c,i)=>{
    const y=H+i*(R+G);
    switch(c.kind){
      case 'stepper': {
        const range=c.key==='displayBrightness'?[10,100]:[low,high];
        return html`<g data-row-kind="stepper" data-row=${i}><desc>${say(s,c.label)}</desc>
          <${StepKey} i=${i} j=${0} x=${x} y=${y} w=${34} h=${R} kind="minus"/>
          <${Meter} x=${x+36} y=${y} w=${W-72} h=${R} value=${c.value} low=${range[0]} high=${range[1]} iconKind=${c.icon}/>
          <${StepKey} i=${i} j=${1} x=${x+W-34} y=${y} w=${34} h=${R} kind="plus"/></g>`;
      }
      case 'lamp':
        return html`<g data-row-kind="lamp" data-row=${i}>
          <${Part} i=${i} j=${0} x=${x} y=${y} w=${34} h=${R} label=${say(s,c.label)}><${Rect} x=${x+2} y=${y+3} w=${30} h=${R-6} fill=${c.on?tone.accent:tone.raised} r=${metrics.pill}/><${Icon} kind="lamp" x=${x+9} y=${y+9} color=${c.on?tone.ink:tone.muted}/></${Part}>
          <${StepKey} i=${i} j=${1} x=${x+36} y=${y} w=${32} h=${R} kind="minus"/>
          <${Meter} x=${x+70} y=${y} w=${W-70-34} h=${R} value=${c.value} low=${low} high=${high} enabled=${c.on}/>
          <${StepKey} i=${i} j=${2} x=${x+W-32} y=${y} w=${32} h=${R} kind="plus"/></g>`;
      case 'segment': case 'pair':
        return html`<g data-row-kind=${c.kind} data-row=${i}><${Segments} s=${s} c=${c} i=${i} x=${x} y=${y} w=${W} h=${R} options=${c.options} active=${c.kind==='segment'?c.index:-1} labelOf=${o=>o==='USB'?o:say(s,o)}/></g>`;
      case 'swatches': {
        // Five swatches share the full 160 px width: contiguous 32 px targets
        // that reach the screen edges, each drawn 24 px wide inside its target.
        const n=c.options.length, hw=Math.floor(160/n);
        return html`<g data-row-kind="swatches" data-row=${i}>${c.options.map((option,j)=>{
          // Drawn swatches stay inside the group frame; targets reach the edges.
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
          <${Segments} s=${s} c=${c} i=${i} x=${x} y=${y} w=${cw} h=${R} options=${c.options} active=${c.index} labelOf=${o=>say(s,o)}/>
          <${Part} i=${i} j=${2} x=${sx} y=${y} w=${sw} h=${R} label=${say(s,'动态速度')+' · '+say(s,lightSpeeds[c.speed])}><${Rect} x=${sx+2} y=${y+3} w=${sw-4} h=${R-6} fill=${tone.raised} r=${metrics.pill}/>${bars}</${Part}></g>`;
      }
      default: return html`<${SettingRow} s=${s} c=${c} i=${i} x=${x} y=${y} w=${W} h=${R} divider=${i>0 && !['stepper','lamp','segment','pair','swatches','effects'].includes(m.controls[i-1].kind)}/>`;
    }
  });
  return html`<${Backdrop}/><${SettingsHeader} s=${s}/>
    <${Area} name="content"><${PanelFrame} y=${metrics.panelHeader} h=${103}/>${rows}<${Dots} index=${s.settingsGroup} count=${settingGroups.length} cy=${76}/></${Area}>`;
}

// ---------------------------------------------------------------------------
// Overlays.
function Toast({message}) {
  const maxWidth=136;
  if(textWidth(message)<=maxWidth)return html`<${Rect} x=${6} y=${96} w=${148} h=${26} fill=${tone.raised} r=${13} stroke=${tone.line}/><${Text} x=${12} y=${114} value=${message} maxWidth=${maxWidth}/>`;
  const [first,second]=splitLabel(message,maxWidth);
  return html`<${Rect} x=${6} y=${78} w=${148} h=${44} fill=${tone.raised} r=${12} stroke=${tone.line}/>
    <${Text} x=${12} y=${95} value=${first} maxWidth=${maxWidth}/><${Text} x=${12} y=${114} value=${second} maxWidth=${maxWidth}/>`;
}
function KnobMeter({s,o}) {
  const top=s.muted?26:6, bottom=110, railY=top+44, railHeight=bottom-railY;
  const ratio=Math.max(0,Math.min(1,(o.value-(s.rules?.model?.rangeMin ?? 0))/Math.max(1,(s.rules?.model?.rangeMax ?? 100)-(s.rules?.model?.rangeMin ?? 0))));
  const fill=Math.round(railHeight*ratio);
  return html`<${Rect} x=${104} y=${top} w=${52} h=${122-top} fill=${tone.raised} r=${12} stroke=${tone.line}/>
    <${Icon} kind=${o.kind==='light'?'light':'volume'} x=${122} y=${top+5} color=${tone.accent} data-feedback-icon=${o.kind}/>
    <${Text} x=${130} y=${top+37} value=${say(s,o.text)} anchor="middle" maxWidth=${46}/>
    <${Rect} x=${112} y=${railY} w=${8} h=${railHeight} fill=${tone.track} r=${4} data-meter-track="1"/>
    <${Rect} x=${112} y=${bottom-fill} w=${8} h=${fill} fill=${tone.accent} r=${4} data-meter-fill="1"/>
    <${Text} x=${150} y=${bottom+6} value=${String(o.value)} fill=${tone.accent} anchor="end" size="small" data-meter-value="1"/>`;
}
// Module capsule: glyph, name and five position dots in the module hue.
// It rises from the bottom edge, where the thumb already is.
function ModuleChip({s,name}) {
  const keys=moduleKeys(s), hue=moduleHue[s.module] ?? tone.accent;
  const label=say(s,name), dotsWidth=8+(keys.length-1)*5;
  const one=6+16+5+textWidth(label)+8+dotsWidth+8;
  const dots=x0=>{
    let dx=x0;
    return keys.map(key=>{
      const active=key===s.module, x=dx;
      dx+=active?10:5;
      return html`<${Rect} x=${x} y=${0} w=${active?8:3} h=${3} fill=${active?hue:tone.track} r=${1} data-module-dot=${key}/>`;
    });
  };
  if(one<=152){
    const x=Math.round((160-one)/2);
    return html`<${Rect} x=${x} y=${100} w=${one} h=${24} fill=${tone.raised} r=${12} stroke=${hue} stroke-opacity=".5"/>
      <${Icon} kind=${s.module} x=${x+6} y=${104} color=${hue}/>
      <${Text} x=${x+27} y=${117} value=${label} maxWidth=${textWidth(label)}/>
      <g transform=${'translate(0 111)'}>${dots(x+one-8-dotsWidth)}</g>`;
  }
  const width=Math.min(152,Math.max(textWidth(label)+27+8,dotsWidth+16)), x=Math.round((160-width)/2);
  return html`<${Rect} x=${x} y=${88} w=${width} h=${36} fill=${tone.raised} r=${12} stroke=${hue} stroke-opacity=".5"/>
    <${Icon} kind=${s.module} x=${x+6} y=${92} color=${hue}/>
    <${Text} x=${x+27} y=${105} value=${label} maxWidth=${width-35}/>
    <g transform=${'translate(0 116)'}>${dots(Math.round(80-dotsWidth/2))}</g>`;
}
function Overlay({s,progress}) {
  if(progress!==null)return html`<g data-power-progress="1" data-sketch-region="feedback" pointer-events="none">
    <${Rect} x=${6} y=${82} w=${148} h=${40} fill=${tone.raised} r=${12} stroke=${tone.line}/>
    <${Text} x=${12} y=${99} value=${say(s,'按住待机')}/>
    <${Rect} x=${12} y=${108} w=${136} h=${4} fill=${tone.track} r=${2}/>
    <${Rect} x=${12} y=${108} w=${Math.round(136*progress)} h=${4} fill=${tone.accent} r=${2}/></g>`;
  if(!s.overlay)return null;
  const o=s.overlay;
  const body=['volume','light'].includes(o.kind)?html`<${KnobMeter} s=${s} o=${o}/>`:o.kind==='module'?html`<${ModuleChip} s=${s} name=${o.text}/>`:html`<${Toast} message=${o.literal?o.text:say(s,o.text)}/>`;
  return html`<g class="bt-feedback" data-sketch-region="feedback" data-feedback-overlay="1" data-feedback-kind=${o.kind} pointer-events="none">${body}</g>`;
}
function MutedBadge({s,m}) {
  const g=layoutOf(s);
  // One fixed status position on every page; only a gear moves it left.
  const x=m && m.page!=='settings' && hasGear(m.page)?160-g.actionWidth-24:134, y=2;
  return html`<g data-status-muted="1" data-sketch-region="feedback" style="pointer-events:none">
    <${Rect} x=${x} y=${y} w=${22} h=${20} fill=${tone.raised} r=${10}/>
    <${Icon} kind="mute" x=${x+3} y=${y+2} color=${tone.danger} data-status-icon="mute"/>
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
    const top=m?.page==='settings'?metrics.panelHeader:g.headerHeight;
    inside=html`      ${m?(m.page==='settings'?html`<${SettingsPanel} s=${s} m=${m}/>`:html`<${List} s=${s} m=${m}/>`):html`<${Content} s=${s}/>`}
      ${s.muted?html`<${MutedBadge} s=${s} m=${m}/>`:null}
      <${Overlay} s=${s} progress=${progress}/>
      ${sketch?html`<g data-sketch-guides="1" pointer-events="none" fill="none" stroke="#9edaba" stroke-dasharray="2 2"><rect x="1" y="1" width="158" height="126"/>${m?html`<path d=${'M0 '+top+'h160'}/>`:null}</g>`:null}`;
  }
  // The drawing uses the source board's 160 × 128 coordinate grid. Fit the
  // entire grid inside the configured viewport without cropping touch targets.
  return html`<svg width=${Number(width)} height=${Number(height)} viewBox="0 0 160 128" data-device-page=${m?.page ?? s.module} data-device-module=${s.module} data-setup-complete=${String(Boolean(s.setupComplete))} style=${palette} preserveAspectRatio="xMidYMid meet" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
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
