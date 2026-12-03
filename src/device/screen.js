// BarToo LCD renderer. Pages are Preact components (htm templates) that
// render to one SVG string at the panel's native 160 × 128 grid.
// Visual system "Pixel Glow": near-black glass, warm white 1× pixel text,
// one electric-lime accent and a hue per module. See docs/lcd-standard.md.
import { photoNames, albums, albumPhotos, categories, clockText, clockPeriod, hueColor, menu, moduleKeys, modules, photoCount, presets, trackName, temperatureText, workCount, workFrame, works, settingGroups, faceList, themes, layoutOf, listGeometry, popupPages, gearPages, photoMode } from './model.js';
import { textWidth, setTextLocale } from './lcd-text.js';
import { localizeDevice } from './device-words.js';
import { workPaths, workHue } from './lcd/pixel-works.js';
import { tone, moduleHue, metrics, lcdThemes } from './lcd-theme.js';
import { html, toMarkup } from './lcd/html.js';
import { Rect, Line, Text, Icon, Hit, HitsOff, Scrollbar, Dots, Switch, markTone } from './lcd/ui.js';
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
// The four sample photos, drawn as flat illustrations on the 160 × 128 grid:
// landscape (dawn lake), documentary (street in the rain), starry sky and
// portrait. Bands stand in for gradients so every edge stays a whole pixel.
const bands=(colors,top,bottom)=>{const h=(bottom-top)/colors.length;return colors.map((c,k)=>html`<${Rect} x=${0} y=${Math.round(top+k*h)} w=${160} h=${Math.round(top+(k+1)*h)-Math.round(top+k*h)} fill=${c}/>`);};
const stars=Array.from({length:46},(_,k)=>{const a=(k*7919+13)%160, b=(k*104729+71)%84;return [a,b,k%7===0?2:1];});
const photoScenes=[
  () => html`${bands(['#f3b27e','#f6c18e','#f8d1a1','#fadfb6'],0,70)}
    <circle cx="112" cy="46" r="12" fill="#fff1cf"/>
    <path d="M0 70l26-22 18 12 30-26 26 20 22-14 38 30Z" fill="#9fb0bf"/>
    <path d="M0 78l20-10 22 8 34-20 30 18 26-10 28 14v4H0Z" fill="#5c7479"/>
    ${bands(['#7fa3b3','#7097a9','#628b9f','#557f93'],82,128)}
    <${Rect} x=${100} y=${86} w=${24} h=${2} fill="#fbe3bd"/><${Rect} x=${104} y=${92} w=${16} h=${2} fill="#f2d3a8"/><${Rect} x=${108} y=${98} w=${8} h=${1} fill="#e9c69b"/>
    <path d="M8 84l7-22 7 22Zm14 0l6-16 6 16Zm-24 0l5-14 5 14Z" fill="#2f4441"/>
    <${Rect} x=${0} y=${82} w=${44} h=${3} fill="#2f4441"/>`,
  () => html`${bands(['#a9a7a2','#b3b1ab','#bdbbb5'],0,64)}
    <${Rect} x=${0} y=${22} w=${34} h=${66} fill="#6d6b67"/><${Rect} x=${36} y=${8} w=${30} h=${80} fill="#55534f"/>
    <${Rect} x=${68} y=${30} w=${26} h=${58} fill="#7b7974"/><${Rect} x=${96} y=${14} w=${36} h=${74} fill="#4b4946"/><${Rect} x=${134} y=${34} w=${26} h=${54} fill="#696763"/>
    ${[[4,28],[14,28],[24,28],[4,42],[24,42],[40,14],[52,14],[40,30],[52,46],[100,20],[112,20],[124,20],[100,36],[124,52],[138,40],[148,54]].map(([wx,wy])=>html`<${Rect} x=${wx} y=${wy} w=${6} h=${8} fill="#e8d6a0"/>`)}
    <${Rect} x=${0} y=${88} w=${160} h=${40} fill="#3e3d3a"/>
    ${[8,30,52,74,96,118,140].map(cx=>html`<${Rect} x=${cx} y=${104} w=${12} h=${4} fill="#8c8a85"/>`)}
    <circle cx="58" cy="80" r="5" fill="#1e1d1b"/><path d="M52 84h12l2 22h-4l-2 14h-4l-2-14h-4Z" fill="#1e1d1b"/>
    <path d="M40 76q18-16 36 0Z" fill="#c4473a"/><${Rect} x=${57} y=${76} w=${1} h=${10} fill="#1e1d1b"/>
    ${[[20,6],[70,18],[120,4],[140,22],[90,40],[30,50],[110,60]].map(([rx,ry])=>html`<${Rect} x=${rx} y=${ry} w=${1} h=${6} fill="#d8d6d0" opacity=".7"/>`)}`,
  () => html`${bands(['#070d22','#0b1430','#101b3d','#16234b','#1d2b57'],0,100)}
    <path d="M0 74L160 18v22L0 96Z" fill="#22305e" opacity=".75"/>
    ${stars.map(([x,y,r])=>html`<${Rect} x=${x} y=${y} w=${r} h=${r} fill=${r>1?'#fff6dc':'#c9d4ff'}/>`)}
    <path d="M0 98l30-18 22 10 34-26 30 22 22-12 22 14v40H0Z" fill="#05080f"/>
    <path d="M104 112l12-16 12 16Z" fill="#ffb35c"/><path d="M110 112l6-8 6 8Z" fill="#ffd89a"/>
    <${Rect} x=${96} y=${112} w=${40} h=${1} fill="#3a2a18"/>`,
  () => html`${bands(['#e7c3a7','#e3b99d','#dfb093','#d9a68a'],0,128)}
    <circle cx="24" cy="26" r="10" fill="#f1d5bd" opacity=".7"/><circle cx="136" cy="40" r="14" fill="#f3dcc6" opacity=".6"/><circle cx="142" cy="96" r="8" fill="#efd0b6" opacity=".6"/>
    <path d="M38 128q4-34 42-38q38 4 42 38Z" fill="#3d4f6e"/>
    <${Rect} x=${73} y=${78} w=${14} h=${14} fill="#d9a07c"/>
    <ellipse cx="80" cy="60" rx="20" ry="24" fill="#e8b693"/>
    <path d="M58 62q-2-30 22-32q26 2 22 32q-4-18-22-20q-16 2-22 20Z" fill="#3a2a22"/>
    <path d="M62 56q-6 16 2 30l-6-2q-6-14 4-28Z" fill="#3a2a22"/><path d="M98 56q6 16-2 30l6-2q6-14-4-28Z" fill="#3a2a22"/>
    <path d="M70 96l10 8 10-8" stroke="#f3ece0" stroke-width="2" fill="none"/>`,
];
const Glass=({x,y,w,h,r=metrics.radius})=>html`<${Rect} x=${x} y=${y} w=${w} h=${h} fill=${tone.bg} r=${r}/>`;

function Empty({title,hint,icon='photo',hue=tone.muted}) {
  return html`<${Backdrop}/>
    <${Rect} x=${68} y=${28} w=${24} h=${24} fill=${tone.surface} r=${12}/>
    <${Icon} kind=${icon} x=${72} y=${32}/>
    <${Text} x=${80} y=${78} value=${title} anchor="middle" maxWidth=${144}/>
    <${Text} x=${80} y=${98} value=${hint} fill=${tone.muted} anchor="middle" maxWidth=${144}/>`;
}

function Photo({s}) {
  if(!photoCount(s))return html`<${Empty} title=${say(s,'空相簿')} hint=${say(s,'去 App 添加照片')} hue=${moduleHue.photo}/>`;
  const i=albumPhotos[s.album][s.photoIndex];
  const time=[clockText(s),clockPeriod(s)].filter(Boolean).join(' ');
  const caption=say(s,albums[s.album]), count=(s.photoIndex+1)+'/'+photoCount(s);
  return html`<g data-photo-position=${count} data-photo=${photoNames[i]}>${photoScenes[i]()}</g>
    ${s.photoTheme?html`<rect x="2" y="2" width="156" height="124" stroke="#f6f2ea" stroke-width="4" fill="none" rx="4"/>`:null}
    ${s.photoClock?html`<${Glass} x=${4} y=${4} w=${Math.min(126,Math.max(50,textWidth(time)+12))} h=${20} r=${10}/><${Text} x=${10} y=${19} value=${time} maxWidth=${116}/>`:null}
    ${s.photoWeather?html`<${Glass} x=${4} y=${27} w=${150} h=${20} r=${10}/><${Text} x=${10} y=${42} value=${s.weatherC==null?say(s,'无天气数据'):say(s,'示例天气')+' '+temperatureText(s)} maxWidth=${140}/>`:null}
    <desc>${caption+' '+count}</desc>`;
}

// Pixel art plays 1:1 in a centred 128 × 128 square (x 16–143). The border
// setting fills the 16 px columns either side: none (glass), ambient light
// (the work's hue fading outwards) or a pixel frame.
const mix=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
function PixelBorder({mode,hue}) {
  if(mode===1){
    // Ambient: four 4 px bands per side, from 45 % of the hue at the art to glass at the edge.
    return [0,1,2,3].map(k=>{
      const fill=mix(tone.bg,hue,[0.45,0.28,0.15,0.06][k]);
      return html`<${Rect} x=${12-k*4} y=${0} w=${4} h=${128} fill=${fill}/><${Rect} x=${144+k*4} y=${0} w=${4} h=${128} fill=${fill}/>`;
    });
  }
  if(mode===2){
    // Pixel frame: a 4 px checker strip one cell in from each side.
    const cells=[];
    for(let y=0;y<128;y+=4){
      const on=(y/4)%2===0, a=on?hue:mix(tone.bg,hue,0.3), b=on?mix(tone.bg,hue,0.3):hue;
      cells.push(html`<${Rect} x=${4} y=${y} w=${4} h=${4} fill=${a}/><${Rect} x=${8} y=${y} w=${4} h=${4} fill=${b}/><${Rect} x=${148} y=${y} w=${4} h=${4} fill=${a}/><${Rect} x=${152} y=${y} w=${4} h=${4} fill=${b}/>`);
    }
    return cells;
  }
  return null;
}
function Pixel({s}) {
  if(!workCount(s))return html`<${Empty} title=${say(s,categories[s.category])} hint=${say(s,'在 App 添加作品')} icon="pixel"/>`;
  const id=s.work[s.category], hue=workHue[s.category][id];
  // A 64 × 64 colour animation shown at 2× in the 128 × 128 square.
  return html`<${Backdrop}/><g data-pixel-border=${s.pixelBorder}><${PixelBorder} mode=${s.pixelBorder} hue=${hue}/></g>
    <g data-pixel-canvas="16 0 128 128" data-pixel-frame=${workFrame(s)}>${workPaths(s.category,id,workFrame(s)).map(([c,d])=>html`<path fill=${c} d=${d}/>`)}</g>
    <desc>${say(s,categories[s.category])+' · '+works[s.category][id]+' '+(id+1)+'/'+workCount(s)}</desc>`;
}

const lyricLines=['晚风经过窗边','城市慢慢亮起','把今夜留给你'];
const chars=value=>[...graphemes.segment(value)].map(part=>part.segment);
// The current line is drawn at 2× when it fits 156 px (inside the 2 px
// guard), otherwise at 1×. Lines are centred.
const lineScale=value=>textWidth(value)*2<=156?2:1;
// Each character of a line at scale `k`, with its x position.
function placed(value,x,k){
  const list=chars(value);
  return list.map((ch,i)=>({ch,x:x+textWidth(list.slice(0,i).join(''))*k+(i?k:0)}));
}
// Lyrics: the whole screen is for the words. No title or effect name; up and
// down switch the effect, a thin grey line shows the song's progress. Each
// line holds for 3.6 s; every effect opens with the line change (the sung
// line rises and fades into the previous slot while the next line rises
// into the centre), then animates the current line in its own way.
export const lyricLineMs=3600, lyricSwapMs=480;
function Lyrics({s}) {
  if(!s.hasLyrics || (s.source==='BT'&&!s.btConnected))return html`<${Empty} title=${say(s,'暂无歌词')} hint=${say(s,'当前音源暂无歌词')} icon="lyrics"/>`;
  // The line clock runs half a line ahead of the wall clock, so whole seconds
  // (and fixed test times) land mid-line rather than on a line change.
  const n=lyricLines.length, t=Math.max(0,s.now)+lyricLineMs/2, mode=s.lyricTheme;
  const idx=Math.floor(t/lyricLineMs)%n, phase=t%lyricLineMs;
  const line=lyricLines[idx], next=lyricLines[(idx+1)%n], prev=lyricLines[(idx+n-1)%n];
  const list=chars(line), y=64, k=lineScale(line);
  const center=(value,scale=1)=>Math.round((160-textWidth(value)*scale)/2);
  const x=center(line,k), nx=center(next), px=center(prev);
  let body;
  if(phase<lyricSwapMs){
    // Line change: ease out over 480 ms.
    const p=phase/lyricSwapMs, e=1-(1-p)*(1-p), kp=lineScale(prev);
    const inScale=e>0.5?k:1, outScale=e<0.5?kp:1;
    body=html`<g data-lyric-swap=${Math.round(e*100)}>
      <${Text} x=${center(prev,outScale)} y=${y-Math.round(30*e)} value=${prev} fill=${markTone(Math.min(3,1+Math.round(2*e)))} scale=${outScale}/>
      <${Text} x=${center(line,inScale)} y=${92-Math.round(28*e)} value=${line} fill=${e>0.5?tone.text:tone.muted} scale=${inScale}/>
      <${Text} x=${nx} y=${92+Math.round(24*(1-e))} value=${next} fill=${markTone(3-Math.round(e))}/>
    </g>`;
  } else {
    const tl=phase-lyricSwapMs;
    switch(mode){
      case 1: { // Bounce: the sung character jumps, its neighbours lift a little.
        const active=Math.min(list.length-1,Math.floor(tl/260));
        body=placed(line,x,k).map((q,i)=>{
          const lift=i===active?2*k:Math.abs(i-active)===1?k:0;
          return html`<${Text} x=${q.x} y=${y-lift} value=${q.ch} fill=${i<=active?tone.accent:tone.text} scale=${k}/>`;
        });
        body=html`${body}<${Text} x=${nx} y=${92} value=${next} fill=${tone.muted}/>`;
        break;
      }
      case 2: { // Fade and rise: the previous line keeps fading above, the next waits below.
        const step=Math.min(2,Math.floor(tl/600));
        body=html`<${Text} x=${px} y=${34-step} value=${prev} fill=${markTone(2+Math.min(1,step))}/>
          <${Text} x=${x} y=${y} value=${line} fill=${tone.text} scale=${k}/>
          <${Text} x=${nx} y=${92} value=${next} fill=${markTone(2)}/>`;
        break;
      }
      case 3: { // Typewriter: characters appear one by one behind a blinking block.
        const shown=Math.min(list.length,1+Math.floor(tl/200));
        const text=list.slice(0,shown).join(''), cx=x+textWidth(text)*k+2*k;
        body=html`<${Text} x=${x} y=${y} value=${text} fill=${tone.text} scale=${k}/>
          ${Math.floor(tl/400)%2?null:html`<${Rect} x=${Math.min(148,cx)} y=${y-11*k} w=${2*k} h=${12*k} fill=${tone.accent} data-lyric-cursor="1"/>`}
          <${Text} x=${nx} y=${92} value=${next} fill=${tone.muted}/>`;
        break;
      }
      case 4: { // Neon breathe: a halo around the line brightens and fades.
        const level=[0.18,0.3,0.42,0.3][Math.floor(tl/300)%4];
        const halo=mix(tone.bg,lcdAccent(s),level);
        body=html`${[[-1,0],[1,0],[0,-1],[0,1]].map(([dx,dy])=>html`<${Text} x=${x+dx} y=${y+dy} value=${line} fill=${halo} scale=${k}/>`)}
          <${Text} x=${x} y=${y} value=${line} fill=${tone.accent} scale=${k}/>
          <${Text} x=${nx} y=${92} value=${next} fill=${tone.muted}/>`;
        break;
      }
      default: { // Karaoke fill (default): a sweep colours the line character by character as it is sung.
        const filled=Math.min(list.length,1+Math.floor(tl/300));
        body=placed(line,x,k).map((q,i)=>html`<${Text} x=${q.x} y=${y} value=${q.ch} fill=${i<filled?tone.accent:tone.muted} scale=${k}/>`);
        body=html`<g data-lyric-fill=${filled+'/'+list.length}><desc>${line}</desc>${body}</g><${Text} x=${nx} y=${92} value=${next} fill=${tone.muted}/>`;
      }
    }
  }
  const progress=Math.round(s.progress/180*136);
  return html`<${Backdrop}/><g data-lyric-effect=${mode} data-lyric-line=${idx}>${body}</g>
    <${Rect} x=${12} y=${114} w=${136} h=${1} fill=${markTone(3)} data-lyric-progress="1"/>
    <${Rect} x=${12} y=${114} w=${progress} h=${1} fill=${markTone(1)}/>
    <${Rect} x=${11+progress} y=${113} w=${2} h=${3} fill=${markTone(0)}/>`;
}
// The accent as a hex value (for blends); follows the simulator theme.
// The simulator theme switch: lime is the default and keeps the spec's
// appearance (which may be edited in the spec workspace); the others override it.
const themeOverride=s=>s.lcdTheme && s.lcdTheme!=='lime'?lcdThemes[s.lcdTheme] ?? {}:{};
const lcdAccent=s=>themeOverride(s).accent ?? (/^#[0-9a-f]{6}$/i.test(s.rules?.appearance?.accent ?? '')?s.rules.appearance.accent:lcdThemes.lime.accent);

// Same-level position for content pages: small carousel dots float in after
// an up/down switch and fade out (pixel works, lyric effects). Watch faces
// and photos show none: the picture itself is the feedback. Settings keep
// their dots on screen.
const railHold=900, railFade=600;
function contentPosition(s) {
  switch(s.module){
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
// Sub pages. One header for every page below level one: a 24 px band with a
// thin one-pixel back chevron in a 36 × 24 target against the top edge, the
// title centred, and on pages that have module settings a fine gear in a
// 36 × 24 target at the right, mirrored about the centre. No icon before the
// title and no rule under it. The band masks rows down to the list top.
function Header({s,m,g}) {
  const back=m.page!=='setupLanguage', gear=gearPages.has(m.page);
  // Centred when it fits between the back target and its mirror; a longer
  // title starts after the back mark and may use the right side too.
  // The band is one line tall: a title that does not fit centred tries the
  // 10 px strike, then pages through one-line frames after the back mark.
  // With the gear, a mute badge takes the space left of it.
  const bw=g.backWidth, height=g.headerHeight, title=say(s,m.title), right=gear?(s.muted?52:g.actionWidth):(s.muted?24:metrics.textInset);
  const room=160-2*Math.max(bw,right), wide=160-bw-right, base=Math.round(height/2)+5;
  const label=textWidth(title)<=room?html`<${Text} x=${80} y=${base} value=${title} fill=${tone.text} anchor="middle"/>`:
    textWidth(title,'small')<=room?html`<${Text} x=${80} y=${base} value=${title} fill=${tone.text} anchor="middle" size="small"/>`:
    html`<${LineFrames} x=${bw} y=${base} value=${title} color=${tone.text} width=${wide} elapsed=${s.now-s.lastTouch} markY=${height-3}/>`;
  return html`<${Area} name="header">
    <${Rect} x=${0} y=${0} w=${160} h=${Math.max(height,g.contentY)} fill=${tone.bg}/>
    ${back?html`<${Hit} attrs=${{'data-screen-back':'1'}} x=${0} y=${0} w=${bw} h=${height}><${Icon} kind="back" x=${2} y=${Math.round(height/2)-8}/></${Hit}>`:null}
    ${label}
    ${gear?html`<${Hit} attrs=${{'data-screen-command':'settings'}} x=${160-g.actionWidth} y=${0} w=${g.actionWidth} h=${height}><desc>${say(s,'设置')}</desc><${Icon} kind="gear" x=${139} y=${Math.round(height/2)-8} data-gear="1"/></${Hit}>`:null}
  </${Area}>`;
}

// One focus language for every row: an accent-tinted pill and accent text.
// No bar at the left edge: the selected item is marked by the check alone.
function FocusPill({x,y,w,h}) {
  return html`<${Rect} x=${x} y=${y+2} w=${w} h=${h-4} fill=${tone.focus} r=${metrics.pill}/>`;
}
// The selected mark: the check alone, with no disc behind it.
const Check=({x,cy})=>html`<${Icon} kind="check" x=${x-1} y=${cy-8} data-checked="1"/>`;

// Rows show no values: only a switch, or a chevron that opens the list where
// the current value is marked.
function Trailing({s,c,right,cy}) {
  if(c.kind==='switch')return [html`<${Switch} x=${right-26} cy=${cy} on=${c.on}/>`,30];
  // Read-only facts (device information) show their value, muted.
  if(c.kind==='info'){const v=String(c.value);return [html`<${Text} x=${right} y=${cy+5} value=${v} fill=${tone.muted} anchor="end" size="small"/>`,textWidth(v,'small')+6];}
  return [html`<${Icon} kind="chevron" x=${right-13} y=${cy-8}/>`,14];
}
function SettingRow({s,c,i,x,y,w,h,focus=false,visual=w,card=false}) {
  const color=c.danger?tone.danger:focus?tone.accent:tone.text, right=x+visual-6;
  const lx=x+metrics.textInset, cy=y+Math.round(h/2);
  const [tail,tw]=Trailing({s,c,right,cy});
  if(c.kind==='info')return html`<g data-info-row=${String(i)}>
    <${LabelBlock} x=${lx} top=${y} value=${say(s,c.label)} color=${tone.text} width=${right-tw-2-lx} elapsed=${s.now-s.lastTouch} height=${h}/>${tail}</g>`;
  return html`<${Hit} attrs=${{'data-action-row':String(i)}} x=${x} y=${y} w=${w} h=${h}>
    ${card?html`<${Rect} x=${x} y=${y} w=${visual} h=${h} fill=${focus?tone.focus:tone.surface} r=${metrics.radius}/>`:focus?html`<${FocusPill} x=${x} y=${y} w=${visual} h=${h}/>`:null}
    <${LabelBlock} x=${lx} top=${y} value=${say(s,c.label)} color=${color} width=${right-tw-2-lx} elapsed=${s.now-s.lastTouch} height=${h}/>
    ${tail}
  </${Hit}>`;
}

// Photos overlay: a floating sheet inset 7 px from the sides and 6 px from
// the top, with rounded corners and a translucent glass fill so the photo
// shows through: it reads as a popup over the content, not a new page. Four
// large icons, no words, no boxes and no selected mark: album (stacked
// photos), play this album (photo with a play badge), the current play mode
// (single, loop or shuffle; a tap cycles it) and settings. Feedback
// appears under the sheet. The raster lifts `data-popup-layer` into its own
// layer so the sheet can drop in and fade out over the unchanged photo.
export const photoSheet={x:7,y:6,w:146,h:44,r:10};
function PhotoBar({s,m}) {
  const kinds=['album','nowPlaying',['repeatOne','repeat','shuffle'][photoMode(s)],'settings'];
  const {x:sx,y:sy,w:sw,h:sh,r}=photoSheet, kw=36, left=sx+Math.round((sw-4*kw)/2);
  return html`<${Area} name="popup"><g data-popup-layer=${[sx,sy,sw,sh].join(' ')}>
    <${Rect} x=${sx} y=${sy} w=${sw} h=${sh} fill=${tone.raised} fill-opacity=".8" r=${r} stroke=${tone.track} stroke-opacity=".7" data-popup-sheet="1"/>
    ${kinds.map((kind,i)=>{
      const x=left+i*kw;
      return html`<${Hit} attrs=${{'data-action-row':String(i)}} x=${x} y=${sy} w=${kw} h=${sh}><desc>${say(s,m.rows[i])}</desc>
        <${Icon} kind=${kind} x=${x+4} y=${sy+8}/>
      </${Hit}>`;
    })}
  </g></${Area}>`;
}

// A list is one continuous strip under the finger. Rows keep the same 7 px
// margin at both screen edges whether or not the list scrolls; the scroll bar
// sits in the right margin, 3 px clear of the rows and 2 px from the edge.
// Rows scroll by `layer.scroll`
// pixels; only rows fully inside the viewport carry touch targets, so every
// target stays at least 32 px tall. Popups draw the content behind them and
// sit as a sheet under the top strip; sub pages draw their header last, so it
// masks rows that slide beneath it.
function List({s,m}) {
  const g=layoutOf(s), geo=listGeometry(s,m.page,m.rows.length);
  const grid=geo.grid, scroll=s.stack.at(-1)?.scroll ?? 0;
  const bottom=geo.top+geo.viewport;
  const items=[];
  for(let i=0;i<m.rows.length;i++){
    const line=Math.floor(i/geo.columns), col=i%geo.columns;
    const x=g.contentX+(grid?col*(g.gridCellWidth+g.gridColumnGap):0);
    const y=Math.round(geo.top+line*geo.pitch-scroll), h=geo.row;
    if(y+h<=geo.top || y>=bottom)continue;
    const live=y>=geo.top && y+h<=bottom;
    const w=grid?g.gridCellWidth:160-2*g.contentX;
    const selected=i===m.checked,focus=i===m.cursor;
    const raw=['language','setupLanguage','works'].includes(m.page) || (m.page==='choice' && m.raw);
    const label=raw?m.rows[i]:say(s,m.rows[i]);
    let item;
    if(m.controls?.[i])item=html`<${SettingRow} s=${s} c=${{...m.controls[i],label:m.rows[i]}} i=${i} x=${x} y=${y} w=${w} h=${h} focus=${focus}/>`;
    else if(grid)item=html`<${Tile} s=${s} i=${i} x=${x} y=${y} w=${w} h=${h} label=${label} focus=${focus} selected=${selected}/>`;
    else {
      const visual=w;
      let tx=x+metrics.textInset;
      const thumb=m.page==='faces'?html`<${FaceThumb} id=${faceList(s)[i].id} x=${x+5} y=${y+2}/>`:null;
      if(thumb)tx=x+46;
      const width=x+visual-tx-(selected?22:metrics.textInset);
      const color=focus?tone.accent:tone.text;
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
  const list=html`<${Area} name="content">${items}${empty}<${Scrollbar} scroll=${scroll} max=${geo.max} viewport=${geo.viewport} content=${geo.content} top=${geo.top+3} bottom=${bottom-3}/></${Area}>`;
  return html`<${Backdrop}/>${list}<${Header} s=${s} m=${m} g=${g}/>`;
}
function Tile({s,i,x,y,w,h,label,focus,selected}) {
  // Photo grid tile: thumbnail on top, one label line below.
  const f=albumPhotos[s.browseAlbum][i], px=x+6, py=y+6;
  const color=focus?tone.accent:tone.text;
  return html`<${Hit} attrs=${{'data-action-row':String(i)}} x=${x} y=${y} w=${w} h=${h}>
    <${Rect} x=${x} y=${y+1} w=${w} h=${h-2} fill=${focus?tone.focus:tone.surface} r=${metrics.pill} stroke=${focus?tone.accent:'none'} stroke-opacity=".55"/>
    <svg x=${px} y=${py} width="25" height="20" viewBox="0 0 160 128" data-photo-thumb=${photoNames[f]}>${photoScenes[f]()}</svg>
    <${LineFrames} x=${x+6} y=${y+38} value=${label} color=${color} width=${w-10} elapsed=${s.now-s.lastTouch} markY=${y+h-3}/>
    ${selected?html`<${Check} x=${x+w-19} cy=${y+12}/>`:null}
  </${Hit}>`;
}

// ---------------------------------------------------------------------------
// Settings: three groups in a vertical carousel (sound effects, RGB light,
// system), each one screen, marked by the small grey dots at the right. No
// group titles: each group is a set of blocks whose content says what it is.
const Part=({i,j,x,y,w,h,label,children})=>html`<${Hit} attrs=${label?{'data-screen-command':'part:'+i+':'+j,'aria-label':label}:{'data-screen-command':'part:'+i+':'+j}} x=${x} y=${y} w=${w} h=${h}>${children}</${Hit}>`;
// Segmented control: one track, the chosen option a solid accent pill.
function Segments({s,i,x,y,w,h,options,active,labelOf}) {
  const n=options.length, cw=Math.floor((w-(n-1)*2)/n);
  return html`<${Rect} x=${x} y=${y} w=${w} h=${h} fill=${tone.surface} r=${metrics.radius}/>
    ${options.map((option,j)=>{
      const on=j===active, cx=x+j*(cw+2), label=labelOf(option);
      return html`<${Part} i=${i} j=${j} x=${cx} y=${y} w=${cw} h=${h}>
        ${on?html`<${Rect} x=${cx+2} y=${y+3} w=${cw-4} h=${h-6} fill=${tone.accent} r=${5}/>`:null}
        ${textWidth(label)<=cw-10?html`<${Text} x=${cx+Math.round(cw/2)} y=${y+Math.round(h/2)+5} value=${label} fill=${on?tone.ink:tone.text} anchor="middle"/>`:
          html`<${LabelBlock} x=${cx+6} top=${y} value=${label} color=${on?tone.ink:tone.text} width=${cw-10} elapsed=${s.now-s.lastTouch} height=${h}/>`}
      </${Part}>`;
    })}`;
}
// Sound effects: the five presets as chips, two per row, labels centred;
// the chosen one is a solid accent chip.
function PresetChips({s,c,i,top}) {
  const x=7, W=146, gap=2, cw=Math.floor((W-gap)/2), h=32;
  return c.options.map((option,j)=>{
    const row=Math.floor(j/2), last=j===c.options.length-1 && j%2===0;
    const cx=last?x:x+(j%2)*(cw+gap), w=last?W:cw, y=top+row*(h+gap), on=j===c.index;
    const label=c.raw && !presets.includes(option)?option:say(s,option);
    return html`<${Part} i=${i} j=${j} x=${cx} y=${y} w=${w} h=${h} label=${label}>
      <${Rect} x=${cx} y=${y} w=${w} h=${h} fill=${on?tone.accent:tone.surface} r=${metrics.radius} data-preset=${on?'on':'off'}/>
      ${textWidth(label)<=w-12?html`<${Text} x=${cx+Math.round(w/2)} y=${y+21} value=${label} fill=${on?tone.ink:tone.text} anchor="middle"/>`:
        html`<${LabelBlock} x=${cx+6} top=${y} value=${label} color=${on?tone.ink:tone.text} width=${w-12} elapsed=${s.now-s.lastTouch} height=${h}/>`}
    </${Part}>`;
  });
}
// Touch sliders for small screens: the whole 32 px row is the target and the
// thumb follows the finger (lcd index.js reads `data-slider-track`, the
// track's first x and its length, to turn a touch into a 0–1 ratio). A 6 px
// track drawn in 2 px steps (whole pixels, no blur): the hue wheel, or the
// chosen hue from dim to full for brightness. The thumb is a white pill in a
// glass ring so it reads on any colour. No labels or numbers.
function Slider({s,c,i,x,y,w,h}) {
  const x0=x+4, len=w-8, cy=y+Math.round(h/2), hue=c.kind==='hue';
  const low=s.rules?.model?.rangeMin ?? 0, high=s.rules?.model?.rangeMax ?? 100;
  const ratio=hue?c.value/359:(c.value-low)/Math.max(1,high-low);
  const segments=[];
  for(let k=0;k<len;k+=2){
    const t=k/(len-2), end=k===0||k>=len-2;
    const fill=hue?hueColor(Math.round(t*359)):mix(tone.bg,hueColor(s.hue),0.12+0.88*t);
    segments.push(html`<${Rect} x=${x0+k} y=${cy-3+(end?1:0)} w=${2} h=${end?4:6} fill=${fill}/>`);
  }
  const tx=x0+Math.round(ratio*(len-1));
  return html`<${Hit} attrs=${{'data-screen-command':'slider:'+i,'data-slider':c.kind,'data-slider-track':x0+' '+len,'aria-label':say(s,c.label)}} x=${x} y=${y} w=${w} h=${h}>
    <g data-slider-value=${String(c.value)}>${segments}</g>
    <${Rect} x=${tx-3} y=${cy-8} w=${6} h=${16} fill=${tone.bg} r=${3}/>
    <${Rect} x=${tx-2} y=${cy-7} w=${4} h=${14} fill=${tone.text} r=${2} data-slider-thumb=${hue?hueColor(c.value):'1'}/>
  </${Hit}>`;
}

// Settings groups: a title band (the group name, centred) so each screen says
// what it is at a glance, then the controls from y 26. The RGB group shows the
// controls that belong to its mode: a hue slider and a brightness slider when
// static, a 4 × 2 grid of eight effect icons when dynamic.
function SettingsPanel({s,m}) {
  const R=metrics.panelRow, G=2, x=7, W=146, top=26;
  // Colour and effect keys share one 4 × 2 grid across the full width.
  const keyX=j=>x+Math.round((j%4)*W/4), keyW=j=>x+Math.round((j%4+1)*W/4)-keyX(j);
  const title=say(s,settingGroups[s.settingsGroup]);
  const dynamic=m.controls.some(c=>c.kind==='effects' && c.on);
  let y=top;
  const rows=m.controls.map((c,i)=>{
    switch(c.kind){
      case 'presets': return html`<g data-row-kind="presets" data-row=${i}><desc>${say(s,c.label)}</desc><${PresetChips} s=${s} c=${c} i=${i} top=${top}/></g>`;
      case 'segment': {
        const at=y;y+=R+6;
        return html`<g data-row-kind="segment" data-row=${i}><desc>${say(s,c.label)}</desc><${Segments} s=${s} i=${i} x=${x} y=${at} w=${W} h=${R} options=${c.options} active=${c.index} labelOf=${o=>say(s,o)}/></g>`;
      }
      case 'hue': case 'brightness': {
        if(dynamic)return null;
        const at=y;y+=R;
        return html`<g data-row-kind=${c.kind} data-row=${i}><desc>${say(s,c.label)}</desc><${Slider} s=${s} c=${c} i=${i} x=${x} y=${at} w=${W} h=${R}/></g>`;
      }
      case 'effects': {
        if(!dynamic)return null;
        // Eight effects in the same grid, icon keys without tiles. The active
        // effect is the white icon with a short accent bar under it.
        const at=y;
        return html`<g data-row-kind="effects" data-row=${i}><desc>${say(s,c.label)}</desc>${c.options.map((option,j)=>{
          const kx=keyX(j), kw=keyW(j), ky=at+Math.floor(j/4)*R, on=c.on && j===c.index, cx=kx+Math.round(kw/2);
          return html`<${Part} i=${i} j=${j} x=${kx} y=${ky} w=${kw} h=${R} label=${say(s,option)}>
            <${Icon} kind=${c.icons[j]} x=${cx-8} y=${ky+5} level=${on?'w':'l'} data-effect=${on?'on':'off'}/>
            ${on?html`<${Rect} x=${cx-4} y=${ky+R-6} w=${8} h=${2} fill=${tone.accent} r=${1}/>`:null}
          </${Part}>`;
        })}</g>`;
      }
      default: {
        const at=y;y+=R+G;
        return html`<${SettingRow} s=${s} c=${c} i=${i} x=${x} y=${at} w=${W} h=${R} card=${true}/>`;
      }
    }
  });
  return html`<${Backdrop}/>
    <${Area} name="content"><g data-settings-title="1"><${Text} x=${80} y=${17} value=${title} fill=${tone.text} anchor="middle"/></g>${rows}<${Dots} index=${s.settingsGroup} count=${settingGroups.length} cy=${76}/></${Area}>`;
}

// ---------------------------------------------------------------------------
// Overlays. Physical controls answer with icons and a horizontal slider at
// the top of the screen, never with words. Messages from the screen itself
// (photo mode, language) are short text in the middle.
const Capsule=({x,y,w,h})=>html`<${Rect} x=${x} y=${y} w=${w} h=${h} fill=${tone.raised} r=${Math.round(h/2)} stroke=${tone.line}/>`;
function Toast({message}) {
  const maxWidth=136;
  if(textWidth(message)<=maxWidth){
    const w=Math.max(40,textWidth(message)+20), x=Math.round((160-w)/2);
    return html`<${Capsule} x=${x} y=${54} w=${w} h=${24}/><${Text} x=${80} y=${71} value=${message} anchor="middle" maxWidth=${maxWidth}/>`;
  }
  const [first,second]=splitLabel(message,maxWidth);
  return html`<${Rect} x=${6} y=${44} w=${148} h=${44} fill=${tone.raised} r=${12} stroke=${tone.line}/>
    <${Text} x=${12} y=${61} value=${first} maxWidth=${maxWidth}/><${Text} x=${12} y=${80} value=${second} maxWidth=${maxWidth}/>`;
}
const toastIcons={mute:s=>s.muted?'mute':'volume',lamp:s=>s.lightOn?'lamp':'lampOff',source:s=>s.source==='USB'?'usb':'bluetooth',
  track:(s,o)=>o.value==='previous'?'previous':'next',power:()=>'power'};
function IconToast({s,o}) {
  const kind=toastIcons[o.kind](s,o), dim=(o.kind==='source'&&s.source!=='USB'&&!s.btConnected)||(o.kind==='track'&&o.text==='无可用媒体会话');
  return html`<${Capsule} x=${62} y=${4} w=${36} h=${24}/><${Icon} kind=${kind} x=${72} y=${8} dim=${dim} data-feedback-icon=${o.kind}/><desc>${say(s,o.text)}</desc>`;
}
// Horizontal slider at the top: the control's icon, a grey track and a white fill.
function TopSlider({kind,ratio,feedback,children}) {
  const x=24, w=112, track=80, fill=Math.round(track*Math.max(0,Math.min(1,ratio)));
  return html`<${Capsule} x=${x} y=${4} w=${w} h=${24}/>
    <${Icon} kind=${kind} x=${x+4} y=${8} data-feedback-icon=${feedback}/>
    <${Rect} x=${x+24} y=${15} w=${track} h=${2} fill=${markTone(3)} r=${1} data-meter-track="1"/>
    <${Rect} x=${x+24} y=${15} w=${fill} h=${2} fill=${markTone(0)} r=${1} data-meter-fill="1"/>
    ${fill>0?html`<${Rect} x=${x+23+fill} y=${13} w=${2} h=${6} fill=${markTone(0)} r=${1}/>`:null}${children}`;
}
function KnobMeter({s,o}) {
  const low=s.rules?.model?.rangeMin ?? 0, high=s.rules?.model?.rangeMax ?? 100;
  const kind=o.kind==='light'?(s.lightOn?'lamp':'lampOff'):(s.muted?'mute':'volume');
  return html`<g data-meter-value=${String(o.value)}><${TopSlider} kind=${kind} ratio=${(o.value-low)/Math.max(1,high-low)} feedback=${o.kind}><desc>${say(s,o.text)+' '+o.value}</desc></${TopSlider}></g>`;
}
// Module switch: only a row of small dots at the bottom edge; the current
// module is a short white bar and the others one dark grey.
function ModuleDots({s}) {
  const keys=moduleKeys(s), current=keys.indexOf(s.module);
  const width=(keys.length-1)*5+6, x0=Math.round((160-width)/2);
  let x=x0;
  const dots=keys.map((key,i)=>{
    const active=key===s.module, at=x;
    x+=active?9:5;
    return html`<${Rect} x=${at} y=${121} w=${active?6:2} h=${2} fill=${markTone(active?0:2)} r=${1} data-module-dot=${key}/>`;
  });
  return html`<${Rect} x=${x0-5} y=${117} w=${width+10} h=${10} fill=${tone.bg} r=${5}/>${dots}<desc>${say(s,modules[s.module])}</desc>`;
}
function Overlay({s,progress}) {
  if(progress!==null)return html`<g data-power-progress="1" data-sketch-region="feedback" pointer-events="none">
    <${TopSlider} kind="power" ratio=${progress} feedback="power"><desc>${say(s,'按住待机')}</desc></${TopSlider}></g>`;
  if(!s.overlay)return null;
  const o=s.overlay;
  const body=['volume','light'].includes(o.kind)?html`<${KnobMeter} s=${s} o=${o}/>`:o.kind==='module'?html`<${ModuleDots} s=${s}/>`:
    toastIcons[o.kind]?html`<${IconToast} s=${s} o=${o}/>`:html`<${Toast} message=${o.literal?o.text:say(s,o.text)}/>`;
  return html`<g class="bt-feedback" data-sketch-region="feedback" data-feedback-overlay="1" data-feedback-kind=${o.kind} pointer-events="none">${body}</g>`;
}
// Mute status: one small icon, fixed at the top right; a header gear moves it left.
function MutedBadge({s,m}) {
  const header=m && m.page!=='settings' && !popupPages.has(m.page);
  const x=m && gearPages.has(m.page)?108:142, y=header?4:0;
  return html`<g data-status-muted="1" data-sketch-region="feedback" style="pointer-events:none">
    <${Rect} x=${x+1} y=${y+1} w=${14} h=${14} fill=${tone.bg} r=${4}/>
    <${Icon} kind="mute" x=${x} y=${y} data-status-icon="mute"/>
  </g>`;
}

function Screen({s,progress,sketch}) {
  const m=menu(s);
  const {width=160,height=128}=s.rules?.screen || {};
  const appearance={...s.rules?.appearance,...themeOverride(s)};
  const palette=['accent','text','muted','selection'].filter(key=>/^#[0-9a-f]{6}$/i.test(appearance[key])).map(key=>'--lcd-'+key+':'+appearance[key]).join(';');
  const on=!s.screenOff&&!s.standby;
  let inside=null;
  if(on){
    const g=layoutOf(s);
    const top=m?.page==='settings'?0:g.headerHeight;
    const page=!m?html`<${Content} s=${s}/>`:m.page==='settings'?html`<${SettingsPanel} s=${s} m=${m}/>`:
      m.page==='photoMenu'?html`<${Content} s=${s}/><g data-popup="photoMenu"><${PhotoBar} s=${s} m=${m}/></g>`:
      html`<${List} s=${s} m=${m}/>`;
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
