// BarToo LCD renderer. Pages are Preact components (htm templates) that
// render to one SVG string at the panel's native 160 × 128 grid.
// Visual system "Pixel Glow": near-black glass, warm white 1× pixel text,
// one electric-lime accent and a hue per module. See docs/lcd-standard.md.
import { photoNames, albums, albumList, albumPage, gridSpecs, allAlbum, installedFaces, confirmKinds, categories, clockText, clockPeriod, menu, moduleKeys, modules, photoCount, temperatureText, workCount, workFrame, available, volumeRatio, deckOf, themes, layoutOf, listGeometry, popupPages, sheetPages, sheetPulseMs, sheetLightMs, sheetStaggerMs, gearPages, photoMode, pagedGrids, booting, photoMoving, photoShiftMs, appPromptTitle, appPromptBody, appDownloadUrl } from './model.js';
import { PixelBorder } from './lcd/pixel-borders.js';
import { MenuArt, bluetoothAction } from './lcd/menu-art.js';
import { Adjustment, DeviceSettings, MenuHeader, SettingArtwork, settingTextX } from './lcd/control-menus.js';
import { appQr } from './lcd/qr.js';
import { textWidth, setTextLocale } from './lcd-text.js';
import { localizeDevice } from './device-words.js';
import { demoPaths } from './lcd/pixel-works.js';
import { categoryIcons, currentPixel, customLimit } from './pixel-library.js';
import { eqPaths, pixelLevels } from './lcd/pixel-eq.js';
import { BootAnimation } from './lcd/boot.js';
import { tone, moduleHue, metrics, lcdThemes, glass, air, watchSpace, airSpace, panelInk } from './lcd-theme.js';
import { html, toMarkup } from './lcd/html.js';
import { Rect, Line, Text, Icon, Hit, HitsOff, Scrollbar, Dots, Switch, switchWidth, markTone, textInk, iconYFor, centreIcon, iconInk } from './lcd/ui.js';
import { linkColors, slashedIcon, iconPaths, icons, sheetArt } from './lcd/icons.js';
import { Clock, FaceThumb } from './lcd/faces.js';
import { ClockWheel } from './lcd/clock-wheel.js';
import { isClockWheel } from './clock-wheel.js';
import { photoSource, photoTones } from './photo-art.js';

const say=(s,text)=>localizeDevice(String(text),s.locale ?? 'zh-Hans');
const Area=({name,children})=>html`<g data-sketch-region=${name}>${children}</g>`;

// Every glyph, dot and hairline sits on a solid surface in whole pixels, so
// the panel shows two-colour text with no baked-in antialiasing.
const Backdrop=()=>html`<${Rect} x=${0} y=${0} w=${160} h=${128} fill=${tone.screen}/>`;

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
// Sample photos are 160 × 128 bitmaps. `PhotoImage` draws one into any box,
// cropping to fill it (thumbnails) or fitting the whole screen. Without a
// registered bitmap (Node checks) it draws the photo's average tone.
// The library repeats the six bitmaps as variants (as shot, mirrored, a
// closer crop) so an album can hold more than one screen of photos.
function PhotoImage({id,x=0,y=0,w=160,h=128,r=0}) {
  const base=id%6, variant=Math.floor(id/6)%3, src=photoSource(base), key='ph-clip-'+[id,x,y,w,h,r].join('-');
  const zx=variant===2?Math.round(w*.2):0, zy=variant===2?Math.round(h*.2):0;
  const image=src?html`<image href=${src} x=${x-zx} y=${y-zy} width=${w+2*zx} height=${h+2*zy} preserveAspectRatio="xMidYMid slice" image-rendering="pixelated"/>`:
    html`<${Rect} x=${x} y=${y} w=${w} h=${h} fill=${photoTones[base] ?? tone.surface}/>`;
  const body=variant===1?html`<g transform=${'translate('+(2*x+w)+' 0) scale(-1 1)'}>${image}</g>`:image;
  if(!r && !zx)return html`<g data-photo-id=${id}>${body}</g>`;
  return html`<g data-photo-id=${id}><clipPath id=${key}><rect x=${x} y=${y} width=${w} height=${h} rx=${r}/></clipPath><g clip-path=${'url(#'+key+')'}>${body}</g></g>`;
}
const Glass=({x,y,w,h,r=metrics.radius})=>html`<${Rect} x=${x} y=${y} w=${w} h=${h} fill=${tone.screen} r=${r}/>`;

function Empty({title,hint,icon='photo',hue=tone.muted}) {
  return html`<${Backdrop}/>
    <${Rect} x=${68} y=${28} w=${24} h=${24} fill=${tone.surface} r=${12}/>
    <${Icon} kind=${icon} x=${72} y=${32}/>
    <${Text} x=${80} y=${78} value=${title} anchor="middle" maxWidth=${144}/>
    <${Text} x=${80} y=${98} value=${hint} fill=${tone.muted} anchor="middle" maxWidth=${144}/>`;
}

// Slideshow themes: how the full-screen photo moves to the next one, like
// the iPhone's slideshow themes but flat (no zooming or 3D). Each is a
// function of the clock, so a frame always looks the same.
//   0 Dissolve: the new photo fades in over the old one
//   1 Push: the new photo pushes the old one out, in the swipe direction
//   2 Slide: the new photo slides in over the old one, which stays put
//   3 Wipe: a bright edge sweeps across and leaves the new photo behind it
//   4 Blinds: eight 16 px horizontal slats turn open onto the new photo
//   5 Pixel: 16 px blocks of the new photo appear in a scattered order
const blockOrder=Array.from({length:80},(_,k)=>(k*37+11)%80);
const ease=p=>p<.5?4*p*p*p:1-(-2*p+2)**3/2;
function PhotoTransition({s,id}) {
  const shift=s.photoShift, list=albumList(s), from=shift?list[shift.from]:undefined;
  if(!photoMoving(s) || from===undefined || from===id)return html`<${PhotoImage} id=${id}/>`;
  const p=ease(Math.min(1,Math.max(0,(s.now-shift.at)/photoShiftMs))), dir=shift.dir;
  // Every frame gets its own clip id: several screens can share one page.
  const key='ph-move-'+(s.photoTheme ?? 0)+'-'+id+'-'+Math.round(p*1000);
  const clip=rects=>html`<clipPath id=${key}>${rects}</clipPath>`;
  const old=html`<${PhotoImage} id=${from}/>`;
  switch(s.photoTheme ?? 0){
    case 1: {
      const y=Math.round(128*p)*dir;
      return html`<g transform=${'translate(0 '+(-y)+')'}>${old}</g><g transform=${'translate(0 '+(dir*128-y)+')'}><${PhotoImage} id=${id}/></g>`;
    }
    case 2: {
      const y=Math.round(128*(1-p))*dir;
      return html`${old}<g transform=${'translate(0 '+y+')'}><${Rect} x=${0} y=${dir>0?-2:128} w=${160} h=${2} fill="#000" opacity=".45"/><${PhotoImage} id=${id}/></g>`;
    }
    case 3: {
      const w=Math.round(162*p), x=dir>0?0:160-w, edge=dir>0?w-2:160-w;
      return html`${old}${clip(html`<rect x=${x} y="0" width=${w} height="128"/>`)}<g clip-path=${'url(#'+key+')'}><${PhotoImage} id=${id}/></g>
        <${Rect} x=${edge} y=${0} w=${2} h=${128} fill="#ffffff" opacity=".9"/>`;
    }
    case 4: {
      const slats=[];
      const h=Math.round(16*p);
      for(let k=0;k<8 && h;k++)slats.push(html`<rect x="0" y=${dir>0?k*16:k*16+16-h} width="160" height=${h}/>`);
      return html`${old}${clip(slats)}<g clip-path=${'url(#'+key+')'}><${PhotoImage} id=${id}/></g>`;
    }
    case 5: {
      const n=Math.round(80*p), cells=blockOrder.slice(0,n).map(k=>html`<rect x=${(k%10)*16} y=${Math.floor(k/10)*16} width="16" height="16"/>`);
      return html`${old}${clip(cells)}<g clip-path=${'url(#'+key+')'}><${PhotoImage} id=${id}/></g>`;
    }
    default:
      return html`${old}<g opacity=${p.toFixed(2)}><${PhotoImage} id=${id}/></g>`;
  }
}

function PhotoBadge({value,y}) {
  const size=textWidth(value)>138?'small':undefined;
  const w=Math.min(150,textWidth(value,size)+12);
  return html`<${Glass} x=${4} y=${y} w=${w} h=${20} r=${10}/><${Text} x=${10} y=${y+15} value=${value} size=${size} maxWidth=${w-12}/>`;
}
function Photo({s}) {
  if(!photoCount(s))return html`<${Empty} title=${say(s,'空相簿')} hint=${say(s,'去 App 添加照片')} hue=${moduleHue.photo}/>`;
  const i=albumList(s)[s.photoIndex];
  const time=[clockText(s),clockPeriod(s)].filter(Boolean).join(' ');
  const caption=say(s,albums[s.album]), count=(s.photoIndex+1)+'/'+photoCount(s);
  return html`<g data-photo-position=${count} data-photo=${photoNames[i]} data-photo-theme=${s.photoTheme}><${PhotoTransition} s=${s} id=${i}/></g>
    ${s.photoClock?html`<${PhotoBadge} y=${4} value=${time}/>`:null}
    ${s.photoWeather?html`<${PhotoBadge} y=${s.photoClock?27:4} value=${s.weatherC==null?say(s,'无天气数据'):say(s,'示例天气')+' '+temperatureText(s)}/>`:null}
    <desc>${caption+' '+count}</desc>`;
}

const mix=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
function PixelEmpty({s}) {
  const name=say(s,categories[s.category]), custom=s.category>=2;
  const sheet=s.stack.at(-1)?.page==='pixelMenu';
  const message=say(s,custom?'在 App 添加作品':'暂无推荐');
  const lines=textWidth(message)<=136?[message]:splitLabel(message,136).slice(0,2);
  const icon=categoryIcons[s.category], at=centreIcon(icon,80,30);
  return html`<g data-pixel-empty=${s.category}>
    ${!sheet?html`<${Icon} kind=${icon} x=${at.x} y=${at.y} mono=${true} color=${panelInk.warm}/>`:null}
    ${custom?Array.from({length:customLimit},(_,i)=>html`<${Rect} x=${34+8*i} y=${sheet?56:49} w=${5} h=${5} r=${1} fill=${panelInk.edge}/>`):null}
    <${Text} x=${80} y=${sheet?81:78} value=${custom?name+' · 0/'+customLimit:name} anchor="middle" maxWidth=${136}/>
    ${lines.map((line,i)=>html`<${Text} x=${80} y=${(sheet?105:101)+(i*14)-(lines.length-1)*7} value=${line} fill=${tone.muted} anchor="middle" maxWidth=${136}/>`)}
  </g>`;
}
function Pixel({s}) {
  const item=currentPixel(s), frame=workFrame(s), id=s.work[s.category];
  const art=item?.demo!=null?demoPaths(item.demo,frame):
    item?.eq!=null?eqPaths(item.eq,pixelLevels(s,available(s),volumeRatio(s))):null;
  const title=say(s,categories[s.category]);
  return html`<${Backdrop}/><g data-pixel-border=${s.pixelBorder}><${PixelBorder} mode=${s.pixelBorder} hue=${item?.hue ?? panelInk.warm} t=${s.reduceMotion?0:s.now}/></g>
    ${item?html`<g data-pixel-canvas="16 0 128 128" data-pixel-frame=${frame} data-pixel-size=${item.size} data-pixel-source=${item.eq!=null?'eq':item.demo!=null?'demo':s.category===0?'community':'custom'}>
      ${art?art.map(([c,d])=>html`<path fill=${c} d=${d}/>`):html`<image x="16" y="0" width="128" height="128" image-rendering="pixelated" href=${item.frames[frame]}/>`}
    </g><desc>${title+' · '+item.name+' '+(id+1)+'/'+workCount(s)}</desc>`:html`<${PixelEmpty} s=${s}/>`}
  `;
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
// Watch layout (Ultra glass). The touch geometry is unchanged; only the
// drawing follows a watch: content on flat dark platters, rounded 10 px,
// drawn 1 px inside each target so neighbours stand 4 px apart; glass only
// on the keys that need to stand out.
const watchUI=s=>Boolean(themeOverride(s).watch);
// The spacing in force for this frame (set by Screen; rendering is synchronous).
let space=watchSpace;
const Platter=({x,y,w,h,inset=1,fill=tone.surface,...rest})=>{
  const ix=inset+space.x, iy=space.y;
  return html`<${Rect} x=${x+ix} y=${y+iy} w=${w-2*ix} h=${h-2*iy} fill=${fill} r=${space.r} data-press-face="1" ...${rest}/>`;
};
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
// The header's right key: the module settings gear, or multi-select inside
// an album (filled while selecting).
export function headerKey(s,m) {
  if(gearPages.has(m.page))return {command:'settings',kind:'gear',label:'设置'};
  // Face list: delete mode on and off; red while on.
  if(m.page==='faces')return {command:'delete',kind:'trash',label:'删除',active:Boolean(s.stack.at(-1)?.deleting)};
  if(m.page==='photoGrid' && m.rows.length)return {command:'select',kind:s.stack.at(-1)?.selecting?'picked':'select',label:'多选'};
  return null;
}
// Centre the title between the back key and its mirror where it fits.
function WatchHeader({s,m,g}) {
  const back=m.page!=='setupLanguage', key=headerKey(s,m), height=g.headerHeight, title=say(s,m.title);
  const layer=s.stack.at(-1), picked=m.page==='photoGrid' && layer?.selecting ? layer.picked?.length ?? 0 : 0;
  // Centred (Victor, 1.5) when it fits between the back key and its mirror,
  // in the 10 px strike if needed; a longer title starts after the back key.
  const left=back?30:8, right=key?(s.muted?54:30):(s.muted?24:8), room=160-left-right, centred=160-2*Math.max(left,right), base=17;
  const label=textWidth(title)<=centred?html`<${Text} x=${80} y=${base} value=${title} fill=${tone.text} anchor="middle"/>`:
    textWidth(title,'small')<=centred?html`<${Text} x=${80} y=${base} value=${title} fill=${tone.text} anchor="middle" size="small"/>`:
    textWidth(title)<=room?html`<${Text} x=${left} y=${base} value=${title} fill=${tone.text}/>`:
    textWidth(title,'small')<=room?html`<${Text} x=${left} y=${base} value=${title} fill=${tone.text} size="small"/>`:
    html`<${LineFrames} x=${left} y=${base} value=${title} color=${tone.text} width=${room} elapsed=${s.now-s.lastTouch} markY=${height-2}/>`;
  return html`<${Area} name="header">
    <${Rect} x=${0} y=${0} w=${160} h=${Math.max(height,g.contentY)} fill=${tone.screen}/>
    ${back?html`<${Hit} attrs=${{'data-screen-back':'1'}} x=${0} y=${0} w=${g.backWidth} h=${height}>
      <${Rect} x=${7} y=${2} w=${22} h=${20} fill=${tone.raised} r=${7} data-glass-key="back"/>
      <${Icon} kind="left" x=${centreIcon('left',18,12).x} y=${centreIcon('left',18,12).y} mono=${true} color=${themeOverride(s).flat?panelInk.warm:tone.hilite} data-glass-icon="back"/>
    </${Hit}>`:null}
    ${picked?html`<${FloatingDelete} s=${s} count=${picked} height=${height}/>`:label}
    ${key?html`<${Hit} attrs=${{'data-screen-command':key.command}} x=${160-g.actionWidth} y=${0} w=${g.actionWidth} h=${height}><desc>${say(s,key.label)}</desc><${Rect} x=${136} y=${2} w=${20} h=${20} fill=${tone.raised} r=${10} data-glass-key=${key.command}/><${Icon} kind=${key.kind} x=${centreIcon(key.kind,146,12).x} y=${centreIcon(key.kind,146,12).y} mono=${key.active} color=${key.active?tone.danger:undefined} data-header-key=${key.command} data-header-active=${key.active?'1':undefined}/></${Hit}>`:null}
  </${Area}>`;
}
function Header({s,m,g}) {
  if(watchUI(s))return html`<${WatchHeader} s=${s} m=${m} g=${g}/>`;
  const back=m.page!=='setupLanguage', key=headerKey(s,m), gear=Boolean(key);
  const layer=s.stack.at(-1), picked=m.page==='photoGrid' && layer?.selecting ? layer.picked?.length ?? 0 : 0;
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
    <${Rect} x=${0} y=${0} w=${160} h=${Math.max(height,g.contentY)} fill=${tone.screen}/>
    ${back?html`<${Hit} attrs=${{'data-screen-back':'1'}} x=${0} y=${0} w=${bw} h=${height}><${Icon} kind="back" x=${2} y=${Math.round(height/2)-8}/></${Hit}>`:null}
    ${picked?html`<${FloatingDelete} s=${s} count=${picked} height=${height}/>`:label}
    ${key?html`<${Hit} attrs=${{'data-screen-command':key.command}} x=${160-g.actionWidth} y=${0} w=${g.actionWidth} h=${height}><desc>${say(s,key.label)}</desc><${Icon} kind=${key.kind} x=${139} y=${Math.round(height/2)-8} mono=${key.active} color=${key.active?tone.danger:undefined} data-gear=${key.command==='settings'?'1':undefined} data-header-key=${key.command} data-header-active=${key.active?'1':undefined}/></${Hit}>`:null}
  </${Area}>`;
}

// Multi-select: once a photo is picked, a floating delete key replaces the
// title (trash and the count on a raised capsule, both centred on its middle
// row); it opens the confirmation.
function FloatingDelete({s,count,height}) {
  const label=String(count), w=Math.max(40,26+textWidth(label)), x=Math.round((160-w)/2);
  return html`<${Hit} attrs=${{'data-screen-command':'delete','aria-label':say(s,'删除')}} x=${x-4} y=${0} w=${w+8} h=${height}>
    <${Rect} x=${x} y=${2} w=${w} h=${height-4} fill=${tone.raised} r=${Math.round((height-4)/2)} stroke=${tone.line} data-floating-delete=${label}/>
    <${Icon} kind="trash" x=${x+6} y=${Math.round(height/2)-8} mono=${true} color=${tone.danger}/>
    <${Text} x=${x+22} y=${Math.round(height/2)+5} value=${label} fill=${tone.text}/>
  </${Hit}>`;
}

// One focus language for every row: an accent-tinted pill and accent text.
// No bar at the left edge: the selected item is marked by the check alone.
function FocusPill({x,y,w,h,watch=false}) {
  if(watch)return html`<${Platter} x=${x} y=${y} w=${w} h=${h} inset=${0} fill=${tone.focus} data-focus-glass="1"/>`;
  return html`<${Rect} x=${x} y=${y+2} w=${w} h=${h-4} fill=${tone.focus} r=${metrics.pill}/>`;
}
// The selected mark has no disc behind it.
const Check=({x,cy,color})=>html`<${Icon} kind="check" x=${x-1} y=${cy-8} mono=${true} color=${color} data-checked="1"/>`;

// Paint the row independently of its full-size, continuously scrolling hit box.
// Leave the selected check visible when the user moves focus to another item.
function RowFace({s,x,y,w,h,focus,selected=false,rule=false,indent=8}){
  if(focus)return html`<${FocusPill} x=${x} y=${y} w=${w} h=${h} watch=${watchUI(s)}/>`;
  if(themeOverride(s).flat){
    return html`<${Rect} x=${x} y=${y+1} w=${w} h=${h-2} fill=${selected?panelInk.selected:'transparent'} r=${7} data-press-face="1"/>
      ${rule&&!selected?html`<${Rect} x=${x+indent} y=${y+h} w=${w-indent-6} h=${1} fill=${panelInk.rule} pointer-events="none"/>`:null}`;
  }
  return watchUI(s)?html`<${Platter} x=${x} y=${y} w=${w} h=${h} inset=${0} fill=${selected?tone.raised:tone.surface}/>`:null;
}

// module.photos keeps the same icon and control columns on every page.
// A translation may wrap or cycle without hiding the artwork on other rows.
function PhotoSettingRow({s,c,i,x,y,w,h,focus,rule}) {
  const toggle=c.kind==='switch', right=x+w-6, cy=y+Math.round(h/2)
  const width=right-(toggle?switchWidth+4:15)-settingTextX
  const label=say(s,c.label), color=focus?tone.hilite:tone.text
  const small=textWidth(label)>width && textWidth(label,'small')<=width
  return html`<${Hit} attrs=${{'data-action-row':String(i),'aria-label':label}} x=${x} y=${y} w=${w} h=${h}>
    <${Rect} x=${x} y=${y+1} w=${w} h=${h-2} fill=${focus?tone.focus:'transparent'} r=${7} data-press-face="1"/>
    ${rule?html`<rect x=${settingTextX} y=${y+h} width=${right-settingTextX} height="1" fill="#22272d"/>`:null}
    <${SettingArtwork} s=${s} index=${i+3} y=${cy} showArrow=${!toggle}/>
    ${small?html`<${Text} x=${settingTextX} y=${cy+5} size="small" fill=${color} value=${label} maxWidth=${width}/>`:
      html`<${LabelBlock} x=${settingTextX} top=${y} value=${label} color=${color} width=${width} elapsed=${s.now-s.lastTouch} height=${h}/>`}
    ${toggle?html`<${Switch} s=${s} index=${i} right=${right} cy=${cy} on=${c.on}/>`:null}
  </${Hit}>`
}

// Management strip for module.clock, module.photos and module.pixel.
// Draw one frame around the keys. Keep the original 44 px touch targets.
// Photo: album (stacked photos), play this album, the current
// play mode (single, loop or shuffle; a tap cycles it) and settings. Watch
// face: face list, temperature unit (°C / °F), hour cycle (24 / 12) and
// settings. Pixel: category, play time and border. In-place keys show the
// new value as their icon and say it under the sheet. The raster lifts
// `data-popup-layer` into its own layer so the sheet fades in place over
// the unchanged content.
export const photoSheet={x:7,y:6,w:146,h:44,r:10};
const sheetKinds={
  photoMenu:s=>['album','nowPlaying',['repeatOne','repeat','shuffle'][photoMode(s)],'settings'],
  clockMenu:s=>['faceList',s.temperatureUnit==='F'?'tempF':'tempC',s.use24?'clock24':'clock12','settings'],
  pixelMenu:s=>[categoryIcons[s.category],'timer','frame']
};
function IconSheet({s,m}) {
  const kw=watchUI(s) && space.x>0?38:36;
  return html`<${ManageStrip} s=${s} m=${m} box=${photoSheet} kinds=${sheetKinds[m.page](s)} kw=${kw}/>`;
}

// The frame is continuous. The transparent key face inside each original
// hit box tells the raster which part of the strip to light during a press.
function ManageStrip({s,m,box,kinds,kw}) {
  const {x:sx,y:sy,w:sw,h:sh,r}=box, left=sx+Math.round((sw-kinds.length*kw)/2);
  const watch=watchUI(s), flat=watch && space.x>0, clock=m.page==='clockMenu';
  const ink=watch?panelInk.paper:tone.text, accent=watch?panelInk.warm:tone.accent;
  const body=flat?panelInk.base:watch?tone.raised:tone.surface, edge=watch?panelInk.edge:tone.track;
  // Keep the clock strip above the digits at y=44 without shrinking the touch targets.
  const bar=kinds.length===3?viewSheet:box;
  const age=s.now-(s.overlay?.keyAt??-Infinity);
  const active=age>=0 && age<sheetPulseMs && !s.reduceMotion && sheetPages.has(m.page)
    ? s.overlay.keyIndex : -1;
  const step=Math.floor(age*8/sheetPulseMs);
  const opening=s.now-(s.stack.at(-1)?.openedAt??-Infinity);
  const barY=clock?sy:sy+2, barH=clock?36:sh-4, cy=barY+barH/2;
  return html`<${Area} name="popup"><g data-popup-layer=${[sx,sy,sw,sh].join(' ')}>
    ${watch && clock?html`<rect x="0" y="0" width="160" height=${sy+38} fill=${tone.screen} data-sheet-mask="1"/>`:null}
    <rect x=${sx} y=${sy} width=${sw} height=${sh} fill="transparent" data-popup-sheet="1"/>
    <rect x=${bar.x+.5} y=${barY+.5} width=${bar.w-1} height=${barH-1} rx=${r-.5}
      fill=${body} fill-opacity=${clock?1:.97} stroke=${edge} data-manage-strip=${m.page}/>
    ${kinds.map((kind,i)=>{
      const x=left+i*kw, cx=x+kw/2, at=centreIcon(kind,cx,cy);
      const frame=active===i?step:-1;
      const phase=(opening-i*sheetStaggerMs)/sheetLightMs;
      const entering=!s.reduceMotion && phase>=0 && phase<1;
      const light=frame>=0?age/sheetPulseMs:entering?phase:-1;
      const transform='translate('+at.x+' '+at.y+')', art=sheetArt(kind,frame,light);
      return html`
        ${i?html`<${Rect} x=${x} y=${cy-8} w=${1} h=${16} fill=${edge} pointer-events="none"/>`:null}
        <${Hit} attrs=${{'data-action-row':String(i)}} x=${x} y=${sy} w=${kw} h=${sh}>
          <desc>${say(s,m.rows[i])}</desc>
          ${light>=0?html`<g opacity=${frame>=0?[1,1,1,.94,.82,.62,.4,.18][frame]:(.46*Math.sin(Math.PI*light)).toFixed(2)}
            data-key-pulse=${frame>=0?frame:undefined} data-key-light=${i}>
            <rect x=${cx-14.5} y=${cy-14.5} width="29" height="29" rx="7" fill=${panelInk.amberWell} stroke=${accent}/>
          </g>`:null}
          <${Rect} x=${cx-15} y=${cy-15} w=${30} h=${30} fill="transparent" r=${7} data-glass-key=${kind}/>
          <path data-icon=${kind} data-sheet-key=${kind} transform=${transform} fill=${ink} d=${art?.shape ?? iconPaths[kind]}/>
          ${art?.layers?.map(([fill,d])=>html`<path transform=${transform} fill=${fill} d=${d}/>`)}
          ${art?.flare?html`<path transform=${transform} fill="#ffffff" opacity=".64" d=${art.flare}/>`:null}
          ${art?.accent?html`<path transform=${transform} fill=${kind==='delete'?tone.danger:accent} d=${art.accent}/>`:null}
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
  const grid=geo.grid, scroll=s.stack.at(-1)?.scroll ?? 0, keyed=Boolean(s.stack.at(-1)?.keyed);
  const bottom=geo.top+geo.viewport;
  const preferences=m.page==='photoSettings'||m.page==='photoSpeed'||
    (m.page==='choice' && ['photoTheme','dateFormat'].includes(s.stack.at(-1)?.key));
  const items=[];
  for(let i=0;i<m.rows.length;i++){
    const line=Math.floor(i/geo.columns), col=i%geo.columns;
    const x=grid?(geo.cell.left ?? g.contentX)+col*(geo.cell.width+geo.cell.gapX):g.contentX;
    const y=Math.round(geo.top+line*geo.pitch-scroll), h=geo.row;
    if(y+h<=geo.top || y>=bottom)continue;
    const live=y>=geo.top && y+h<=bottom;
    const w=grid?geo.cell.width:160-2*g.contentX;
    // A watch shows no resting focus: the glass focus key appears only while
    // the list is driven by keys; the chosen item is the accent check.
    const selected=i===m.checked,focus=i===m.cursor && (keyed || !watchUI(s));
    const raw=['language','setupLanguage','works'].includes(m.page) || (m.page==='choice' && m.raw);
    const label=raw?m.rows[i]:say(s,m.rows[i]);
    let item;
    const control=m.controls?.[i], rule=i<m.rows.length-1 && y+h<bottom-1;
    if(control?.kind==='segment')item=html`<g data-row-kind="segment" data-row=${i}><desc>${say(s,m.rows[i])}</desc><${Segments} s=${s} i=${i} x=${x} y=${y} w=${w} h=${h} options=${control.options} active=${control.index} labelOf=${o=>say(s,o)}/></g>`;
    else if(m.page==='photoSettings')item=html`<${PhotoSettingRow} s=${s} c=${{...control,label:m.rows[i]}} i=${i} x=${x} y=${y} w=${w} h=${h} focus=${focus && keyed} rule=${rule && y+h+g.rowGap<bottom}/>`;
    else if(m.page==='browseAlbums')item=html`<${AlbumTile} s=${s} i=${i} x=${x} y=${y} w=${w} h=${h} focus=${focus && keyed}/>`;
    else if(grid)item=html`<${PhotoTile} s=${s} i=${i} x=${x} y=${y} w=${w} h=${h} focus=${focus && keyed}/>`;
    else {
      const visual=w;
      let tx=x+metrics.textInset+(watchUI(s)?space.x:0);
      const faced=m.page==='faces', trash=faced && Boolean(s.stack.at(-1)?.deleting);
      const sx=watchUI(s)?space.x:0, thumb=faced?html`<${FaceThumb} id=${installedFaces(s)[i].id} x=${x+5+sx} y=${y+2}/>`:null;
      if(thumb)tx=x+46+sx;
      const width=x+visual-tx-(selected||trash?22:metrics.textInset);
      const color=focus?tone.hilite:selected&&themeOverride(s).flat?panelInk.warm:tone.text;
      // First-run language list (1.5): no title, so the pills keep one rhythm
      // with the screen edge: 7 px margins all round and 6 px between rows
      // (24 px pills on a 30 px visual pitch). The touch targets stay on the
      // 32 px pitch; each pill sits wholly inside its own target.
      if(m.page==='setupLanguage'){
        const py=Math.round(7+(y-geo.top)*30/32), ph=24, px=7, pw=146;
        const arrow=themeOverride(s).flat && textWidth(label)<=pw-34;
        const pill=watchUI(s)||focus?html`<${Rect} x=${px} y=${py} w=${pw} h=${ph} fill=${focus?tone.focus:tone.surface} r=${7} data-press-face="1"/>`:null;
        item=html`<${Hit} attrs=${{'data-action-row':String(i)}} x=${x} y=${y} w=${w} h=${h}>
          ${pill}<${LabelBlock} x=${px+metrics.textInset+2} top=${py} value=${label} color=${color} width=${pw-2*metrics.textInset-4} elapsed=${s.now-s.lastTouch} height=${ph}/>
          ${arrow?html`<${Icon} kind="chevron" x=${px+pw-22} y=${py+4} mono=${true} color=${panelInk.warm}/>`:null}
        </${Hit}>`;
        items.push(live?item:html`<g data-row-partial=${String(i)}><${HitsOff}>${item}</${HitsOff}></g>`);
        continue;
      }
      item=html`<${Hit} attrs=${{'data-action-row':String(i)}} x=${x} y=${y} w=${w} h=${h}>
        <${RowFace} s=${s} x=${x} y=${y} w=${visual} h=${h} focus=${focus} selected=${selected&&!trash} rule=${rule&&i+1!==m.checked} indent=${tx-x}/>
        ${thumb}
        <${LabelBlock} x=${tx} top=${y} value=${label} color=${color} width=${width} elapsed=${s.now-s.lastTouch} height=${h}/>
        ${selected?html`<${Check} x=${x+visual-20} cy=${y+Math.round(h/2)} color=${color}/>`:null}
        ${trash?html`<${Icon} kind="trash" x=${x+visual-20} y=${y+Math.round(h/2)-6} mono=${true} color=${tone.danger} data-delete-face=${installedFaces(s)[i].id}/>`:null}
      </${Hit}>`;
    }
    // Rows sliding past an edge are drawn but not touchable.
    items.push(live?item:html`<g data-row-partial=${String(i)}><${HitsOff}>${item}</${HitsOff}></g>`);
  }
  // An empty list says so in the middle, in up to two lines; an empty album
  // also shows the grey default photo icon.
  const note=say(s,m.page==='works'?'在 App 添加作品':'空相簿'), noteLines=textWidth(note)<=144?[note]:splitLabel(note,144).slice(0,2);
  const empty=!m.rows.length?html`${m.page==='photoGrid'?html`<${Icon} kind="album" x=${68} y=${38} level="d" data-album-empty="1"/>`:null}
    ${noteLines.map((line,k)=>html`<${Text} x=${80} y=${(m.page==='photoGrid'?80:82)+k*16} value=${line} fill=${tone.muted} anchor="middle"/>`)}`:null;
  const list=html`<${Area} name="content">${items}${empty}<${Scrollbar} scroll=${scroll} max=${geo.max} viewport=${geo.viewport} content=${geo.content} top=${geo.top+3} bottom=${bottom-3}/></${Area}>`;
  if(preferences){
    const title=say(s,m.title);
    const wide=textWidth(title,'small')>106;
    return html`<rect width="160" height="128" fill="#06070a"/>${list}
      <rect width="160" height=${g.contentY} fill="#06070a"/>
      <${MenuHeader} s=${s} title=${m.title} backWidth=${g.backWidth} height=${g.headerHeight}>
        ${wide?html`<${LineFrames} x=${28} y=${18} value=${title} color=${tone.text} width=${s.muted?109:124}
          elapsed=${s.now-s.lastTouch} markY=${g.headerHeight-2}/>`:null}
      </${MenuHeader}>`;
  }
  return html`<${Backdrop}/>${list}${m.page==='setupLanguage'?null:html`<${Header} s=${s} m=${m} g=${g}/>`}`;
}
// Album preview: the cover photo at the screen's 5:4 shape, no name, with
// two cards stacked behind it (each 2 px higher and 3 px narrower a side) so
// it reads as an album. An empty album shows the grey default photo icon on
// a plain card. Small corners (3 px), like the rest of the screen.
const albumStack=4, albumRadius=3;
function AlbumTile({s,i,x,y,w,h,focus}) {
  const list=albumList(s,i), cover=list[0], r=albumRadius;
  return html`<${Hit} attrs=${{'data-action-row':String(i)}} x=${x} y=${y-albumStack} w=${w} h=${h+albumStack}><desc>${say(s,albums[i])}</desc>
    <g data-album=${albums[i]} data-album-count=${list.length}>
      <${Rect} x=${x+6} y=${y-4} w=${w-12} h=${h} fill="#2a2d33" r=${r} data-album-layer="2"/>
      <${Rect} x=${x+3} y=${y-2} w=${w-6} h=${h} fill="#3e424a" r=${r} data-album-layer="1"/>
      <${Rect} x=${x} y=${y} w=${w} h=${h} fill=${tone.screen} r=${r}/>
      ${cover===undefined?html`<${Rect} x=${x} y=${y} w=${w} h=${h} fill=${tone.surface} r=${r}/>
      <${Icon} kind="album" x=${x+Math.round(w/2)-12} y=${y+Math.round((h-albumStack)/2)-12} level="d" data-album-empty="1"/>`:
      html`<${PhotoImage} id=${cover} x=${x} y=${y} w=${w} h=${h} r=${r}/>`}</g>
    ${focus?html`<rect x=${x+.5} y=${y+.5} width=${w-1} height=${h-1} rx=${r} fill="none" stroke=${tone.accent}/>`:null}
  </${Hit}>`;
}
// Album photos: 46 × 32 crops, no words. While selecting, every photo shows
// a pixel rounded box at its bottom right on a solid dark backing (no
// transparency, whatever the photo's colours): empty for unpicked, solid
// white with a 2 px check for picked.
function PhotoTile({s,i,x,y,w,h,focus}) {
  const layer=s.stack.at(-1), id=albumList(s,s.browseAlbum)[i];
  const picking=Boolean(layer?.selecting), picked=picking && layer.picked.includes(id);
  const mx=x+w-14, my=y+h-14;
  // The target takes in half of each gap, so a 44 × 30 photo is a 49 × 34 target.
  return html`<${Hit} attrs=${{'data-action-row':String(i)}} x=${x-2} y=${y-2} w=${w+5} h=${h+4}><desc>${say(s,photoNames[id])}</desc>
    <g data-photo-thumb=${photoNames[id]}><${PhotoImage} id=${id} x=${x} y=${y} w=${w} h=${h} r=${2}/></g>
    ${picked?html`<rect x=${x+.5} y=${y+.5} width=${w-1} height=${h-1} rx="2" fill="none" stroke=${tone.text}/>`:focus?html`<rect x=${x+.5} y=${y+.5} width=${w-1} height=${h-1} rx="2" fill="none" stroke=${tone.accent}/>`:null}
    ${picking?html`<${Rect} x=${mx+1} y=${my+1} w=${10} h=${10} fill=${tone.screen} r=${2}/>
      <${Icon} kind=${picked?'picked':'select'} x=${mx} y=${my} level=${picked?'w':'l'} data-picked=${picked?'1':'0'}/>`:null}
  </${Hit}>`;
}

// A single photo, full screen. A tap shows or hides the same kind of
// floating sheet as the photo overlay, here with three icons: back to the
// album, play the album from this photo, and delete it from the device.
export const viewSheet={x:18,y:6,w:124,h:44,r:10};
function PhotoView({s,m}) {
  const layer=s.stack.at(-1), list=albumList(s,s.browseAlbum), id=list[layer.index];
  const kinds=['goBack','nowPlaying','delete'];
  const photo=id===undefined?html`<${Empty} title=${say(s,'空相簿')} hint=${say(s,'去 App 添加照片')}/>`:
    html`<g data-photo-view=${photoNames[id]} data-photo-position=${(layer.index+1)+'/'+list.length}><${PhotoImage} id=${id}/></g>`;
  return html`<${Area} name="content">${photo}<desc>${say(s,albums[s.browseAlbum])+' '+(layer.index+1)+'/'+list.length}</desc></${Area}>
    ${layer.sheet && id!==undefined?html`<${ManageStrip} s=${s} m=${m} box=${viewSheet} kinds=${kinds} kw=${36}/>`:null}`;
}

// Confirmation popup, the same everywhere: a local sheet over the page it
// belongs to (dimmed behind), the message centred on top, and two buttons
// side by side under it: Cancel on the left, the action on the right (red
// when it deletes). A tap outside the sheet cancels.
export const confirmSheet={x:10,y:22,w:140,h:84,r:10};
function ConfirmPopup({s,m}) {
  const layer=s.stack.at(-1), kind=confirmKinds[layer.key], watch=watchUI(s);
  const {x,y,w,h,r}=confirmSheet, pad=6, bh=32, by=y+h-pad-bh, bw=Math.floor((w-3*pad)/2);
  const message=say(s,kind.text), room=w-16;
  const lines=textWidth(message)<=room?[message]:splitLabel(message,room).slice(0,2);
  // Reserve the top 33 rows for key and connection feedback. The decision
  // stays in the same place even when a notice arrives while reading it.
  const mid=49;
  const text=lines.length===1?html`<${Text} x=${80} y=${mid+5} value=${lines[0]} anchor="middle" maxWidth=${room}/>`:
    html`<${Text} x=${80} y=${mid-3} value=${lines[0]} anchor="middle" maxWidth=${room}/><${Text} x=${80} y=${mid+13} value=${lines[1]} anchor="middle" maxWidth=${room}/>`;
  const button=(i,bx)=>{
    const label=say(s,m.rows[i]), color=i&&kind.danger?tone.danger:tone.text, cx=bx+Math.round(bw/2);
    const ink=textWidth(label)<=bw-8?html`<${Text} x=${cx} y=${by+21} value=${label} fill=${color} anchor="middle"/>`:
      textWidth(label,'small')<=bw-8?html`<${Text} x=${cx} y=${by+20} value=${label} fill=${color} anchor="middle" size="small"/>`:
      html`<${LineFrames} x=${bx+4} y=${by+20} value=${label} color=${color} width=${bw-8} elapsed=${s.now-s.lastTouch} markY=${by+bh-4}/>`;
    // On a watch both keys are capsules: Cancel a flat platter, the action
    // the one glass key, so the eye lands on it.
    const face=watch?html`<${Rect} x=${bx+1} y=${by+1} w=${bw-2} h=${bh-2} fill=${i?(kind.danger?panelInk.redWell:tone.raised):tone.surface} r=${8} data-confirm-button=${i?'action':'cancel'}/>`:
      html`<${Rect} x=${bx} y=${by} w=${bw} h=${bh} fill=${tone.surface} r=${metrics.pill} data-confirm-button=${i?'action':'cancel'}/>`;
    return html`<${Hit} attrs=${{'data-action-row':String(i)}} x=${bx} y=${by} w=${bw} h=${bh}>${face}${ink}</${Hit}>`;
  };
  // A watch alert takes the whole screen: black, the message, the two keys.
  return html`<${Rect} x=${0} y=${0} w=${160} h=${128} fill="#000" fill-opacity=${watch?'1':'.45'} data-popup-scrim="1"/>
    <${Area} name="popup"><g data-popup-layer=${[x,y,w,h].join(' ')} data-confirm=${layer.key}>
      ${watch?html`<rect x=${x} y=${y} width=${w} height=${h} fill="transparent" data-popup-sheet="1"/>`:
        html`<${Rect} x=${x} y=${y} w=${w} h=${h} fill=${tone.raised} fill-opacity=".94" r=${r} stroke=${tone.track} stroke-opacity=".7" data-popup-sheet="1"/>`}
      <g data-confirm-message=${kind.text}>${text}</g>
      ${button(0,x+pad)}${button(1,x+2*pad+bw)}
    </g></${Area}>`;
}

// ---------------------------------------------------------------------------
// Settings: three groups in a vertical carousel (sound effects, RGB light,
// system), each one screen, marked by the small grey dots at the right. No
// group titles: each group is a set of blocks whose content says what it is.
const Part=({i,j,x,y,w,h,label,children})=>html`<${Hit} attrs=${label?{'data-screen-command':'part:'+i+':'+j,'aria-label':label}:{'data-screen-command':'part:'+i+':'+j}} x=${x} y=${y} w=${w} h=${h}>${children}</${Hit}>`;
// Segmented control: one track, the chosen option a solid accent pill.
function Segments({s,i,x,y,w,h,options,active,labelOf}) {
  const n=options.length, cw=Math.floor((w-(n-1)*2)/n), watch=watchUI(s);
  // Watch: a flat platter track, the chosen option a glass pill inset 3 px,
  // its corners concentric with the track's (10 - 3 = 7 px).
  const ink=on=>on?(watch?tone.hilite:tone.ink):tone.text;
  return html`${watch?html`<${Platter} x=${x} y=${y} w=${w} h=${h} inset=${0}/>`:html`<${Rect} x=${x} y=${y} w=${w} h=${h} fill=${tone.surface} r=${metrics.radius}/>`}
    ${options.map((option,j)=>{
      const on=j===active, cx=x+j*(cw+2), label=labelOf(option);
      return html`<${Part} i=${i} j=${j} x=${cx} y=${y} w=${cw} h=${h}>
        ${on?(watch?html`<${Rect} x=${cx+3+space.x} y=${y+3+space.y} w=${cw-6-2*space.x} h=${h-6-2*space.y} fill=${tone.focus} r=${space.r-3} data-segment-pill="1"/>`:html`<${Rect} x=${cx+2} y=${y+3} w=${cw-4} h=${h-6} fill=${tone.accent} r=${5}/>`):null}
        ${textWidth(label)<=cw-10?html`<${Text} x=${cx+Math.round(cw/2)} y=${y+Math.round(h/2)+5} value=${label} fill=${ink(on)} anchor="middle"/>`:
          html`<${LabelBlock} x=${cx+6} top=${y} value=${label} color=${ink(on)} width=${cw-10} elapsed=${s.now-s.lastTouch} height=${h}/>`}
      </${Part}>`;
    })}`;
}
// ---------------------------------------------------------------------------
// Overlays. Physical controls answer with icons and a horizontal slider at
// the top of the screen, never with words. Messages from the screen itself
// (photo mode, language) are short text in the middle.
const Capsule=({x,y,w,h})=>html`<${Rect} x=${x} y=${y} w=${w} h=${h} fill=${tone.raised} r=${Math.round(h/2)} stroke=${tone.line}/>`;
// One optical centre for all in-place actions. Reserve 12 px above screen
// centre for the toolbar, plus a safe gap for the mute badge on wide notes.
function Toast({message,sheet,muted}) {
  const maxWidth=136, width=textWidth(message), single=width<=maxWidth;
  const w=single?Math.max(40,width+20):148, h=single?24:44;
  const cy=sheet?Math.max(76,muted && w>120?70+h/2:0):66;
  const lines=single?[message]:splitLabel(message,maxWidth);
  return html`<g data-notice-center=${cy}>
    <${Rect} x=${Math.round((160-w)/2)} y=${cy-h/2} w=${w} h=${h} fill=${tone.raised} r=${12} stroke=${tone.line}/>
    ${lines.map((line,i)=>html`<${Text} x=${80} y=${cy+5+(single?0:i*18-9)} value=${line} anchor="middle" maxWidth=${maxWidth}/>`)}
  </g>`;
}

function LinkIcon({kind,on,x,y,...rest}) {
  const t='translate('+x+' '+y+')';
  if(on)return html`<path data-icon=${kind} data-link-state="on" ...${rest} transform=${t} fill=${linkColors[kind]} d=${iconPaths[kind]}/>`;
  const cut=slashedIcon(kind);
  return html`<g data-link-state="off"><path data-icon=${kind} ...${rest} transform=${t} fill=${linkColors[kind]} d=${cut.icon}/><path data-link-slash="1" transform=${t} fill=${linkColors.cut} d=${cut.slash}/></g>`;
}
// overlay.feedback: keep the original capsule when possible. A transient
// notice must show the whole status at once, including the end of the verb.
function LinkToast({s,o,compact=false}) {
  const message=say(s,o.text), kind=o.value?.kind==='bt'?'bluetooth':'usb';
  const maxWidth=148, inset=28, room=maxWidth-inset-8;
  const regular=textWidth(message);
  const size=regular>room && textWidth(message,'small')<=room?'small':undefined;
  const lines=regular<=room || size?[message]:wrapWords(message,room,size,s.locale);
  const longest=Math.max(...lines.map(line=>textWidth(line,size)));
  const w=Math.min(maxWidth,Math.max(64,longest+40));
  const pitch=compact?14:16, x=Math.round((160-w)/2), extra=(lines.length-1)*pitch;
  const first=compact?(extra?14:18):70-extra/2;
  const ink=textInk(lines[0],first,size);
  if(extra)ink[1]=textInk(lines.at(-1),first+extra,size)[1];
  const tight=compact && extra>0;
  return html`<${Rect} x=${x} y=${compact?(tight?0:1):52-extra/2} w=${w} h=${compact?(tight?32:24):26+extra} fill=${tone.raised} r=${tight?6:13} stroke=${tone.line}/>
    ${o.value?.action
      ? html`<${MenuArt} kind=${o.value.action} x=${x+16} y=${Math.round((ink[0]+ink[1])/2)} color=${bluetoothAction}/>`
      : html`<${LinkIcon} kind=${kind} on=${Boolean(o.value?.on)} x=${x+10} y=${iconYFor(kind,ink)} data-feedback-icon="link"/>`}
    ${lines.map((line,i)=>html`<${Text} x=${x+inset} y=${first+i*pitch} value=${line} size=${size} maxWidth=${w-inset-8}/>`)}`;
}
const toastIcons={mute:s=>s.muted?'mute':'volume',play:s=>s.playing?'play':'pause',lamp:s=>s.lightOn?'lamp':'lampOff',source:s=>s.source==='USB'?'usb':'bluetooth',
  track:(s,o)=>o.value==='previous'?'previous':'next',power:()=>'power',eq:()=>'eq'};
// Key answers (1.5, Victor 2026-12-14): previous / next, the source key, VOL
// presses and the strip lamp say what happened with an icon and words in a
// capsule at the top edge. No veil: the page stays fully visible under it.
// Words too long for 12 px use the 10 px strike; the source key drops its
// link state ("· connected") when even that does not fit, because the
// icon's slash already shows it.
function IconToast({s,o}) {
  const kind=toastIcons[o.kind](s,o), dim=o.kind==='track'&&o.text==='无可用媒体会话', room=148-34;
  let message=say(s,o.text);
  if(readoutKeys.has(o.kind)){
    const tint=kind==='mute'?panelInk.warm:kind==='lampOff'?tone.muted:panelInk.paper;
    return html`<g data-key-toast=${o.kind}><${Readout} s=${s} kind=${kind} feedback=${o.kind} tint=${tint}>
      <${Text} x=${92} y=${23} value=${message} anchor="middle" size=${textWidth(message)>110?'small':undefined} maxWidth=${110}/>
    </${Readout}></g>`;
  }
  const fit=t=>textWidth(t)<=room?undefined:textWidth(t,'small')<=room?'small':null;
  if(fit(message)===null && message.includes(' · '))message=message.split(' · ')[0];
  const size=fit(message) ?? 'small', w=Math.min(148,Math.max(64,textWidth(message,size)+40)), x=Math.round((160-w)/2);
  const iy=iconYFor(kind,textInk(message,21,size));
  const icon=o.kind==='source'?html`<${LinkIcon} kind=${kind} on=${s.source==='USB'?s.usbReady:s.btConnected} x=${x+8} y=${iy} data-feedback-icon=${o.kind}/>`:
    html`<${Icon} kind=${kind} x=${x+8} y=${iy} dim=${dim} level="w" data-feedback-icon=${o.kind}/>`;
  return html`<g data-key-toast=${o.kind}><${Capsule} x=${x} y=${4} w=${w} h=${24}/><desc>${say(s,o.text)}</desc>
    ${icon}<${Text} x=${x+26} y=${21} value=${message} size=${size} maxWidth=${w-32}/></g>`;
}
// VOL and power hold share a 100 px track. Only VOL has a round thumb.
const meterWidth=100;
const readoutKeys=new Set(['mute','play','lamp']);
const meterKinds=new Set(['volume']);
const manageOpen=layer=>sheetPages.has(layer?.page)||(layer?.page==='photoView'&&layer.sheet);
const noHeader=new Set(['settings','setupLanguage','appPrompt','photoView']);
const hasHeader=page=>Boolean(page)&&!noHeader.has(page)&&!popupPages.has(page);
function Readout({s,kind,feedback,tint,children}){
  // The same frame holds both states of a toggle. On subpages it fits
  // inside the header, leaving the first interactive row untouched.
  const dock=hasHeader(s.stack.at(-1)?.page);
  return html`<g data-readout=${feedback}>
    ${dock?html`<${Rect} x=${0} y=${0} w=${160} h=${24} fill=${tone.screen}/>`:null}
    <${Rect} x=${6} y=${dock?1:3} w=${148} h=${dock?22:30} r=${dock?7:9} fill=${panelInk.base} stroke=${panelInk.edge}/>
    <g transform=${dock?'translate(0 -6)':undefined}>
      ${feedback==='volume'
        ? html`<g data-feedback-icon="volume" data-icon="volume"><${MenuArt} kind="speaker" x=${22} y=${18} color=${tint} level=${100*volumeRatio(s)}/></g>`
        : html`<${Rect} x=${dock?14:12} y=${dock?9:7} w=${dock?18:22} h=${dock?18:22} r=${dock?5:6} fill=${tint}/>
          <${Icon} kind=${kind} x=${15} y=${10} mono=${true} color=${panelInk.base} data-feedback-icon=${feedback}/>`}
      ${children}
    </g>
  </g>`;
}
function LevelTrack({fill,power=false}) {
  const y=power?13:15;
  return html`<${Rect} x=${42} y=${y} w=${meterWidth} h=${6} fill=${panelInk.track} r=${3} data-meter-track="1"/>
    ${fill?html`<${Rect} x=${42} y=${y} w=${fill} h=${6} fill=${power?markTone(0):panelInk.warm} r=${3} data-meter-fill="1"/>`:null}
    ${power?null:html`<${MenuArt} kind="thumb" x=${42+fill} y=${18}/>`}`;
}
function KnobMeter({s,o}) {
  const fill=Math.round(meterWidth*volumeRatio(s,o.value));
  return html`<g data-meter-value=${String(o.value)}>
    <desc>${say(s,o.text)+' '+o.value}</desc>
    <${Readout} s=${s} kind="volume" tint=${panelInk.warm} feedback="volume">
      <${LevelTrack} fill=${fill}/>
    </${Readout}>
  </g>`;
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
  return html`<${Rect} x=${x0-5} y=${117} w=${width+10} h=${10} fill=${tone.screen} r=${5}/>${dots}<desc>${say(s,modules[s.module])}</desc>`;
}
function Overlay({s,m,progress}) {
  // Keep the entire y=6..50 management row and the mute badge clear.
  const sheet=manageOpen(s.stack.at(-1));
  const top=sheet?66:0;
  // Hide the *whole* date line under transient controls, including its ends.
  // It returns with the fade, without changing the underlying clock.
  const clearDate=!m&&s.module==='clock'&&installedFaces(s)[s.clockFace]?.id==='digital'
    ?html`<${Rect} x=${6} y=${16} w=${148} h=${15} fill=${tone.screen} data-date-cover="1"/>`:null;
  if(progress!==null)return html`<g data-power-progress="1" data-sketch-region="feedback" pointer-events="none" transform=${top?'translate(0 '+top+')':undefined}>
    ${clearDate}<${Readout} s=${s} kind="power" feedback="power" tint=${panelInk.paper}>
      <desc>${say(s,'按住待机')}</desc><${LevelTrack} fill=${Math.round(meterWidth*progress)} power=${true}/>
    </${Readout}></g>`;
  if(!s.overlay || deckOf(s))return null;
  const o=s.overlay, compact=m?.page==='confirm';
  const meter=meterKinds.has(o.kind);
  let body;
  if(meter)body=html`<${KnobMeter} s=${s} o=${o}/>`;
  else if(o.kind==='sheet' && m?.page==='pixelMenu' && !workCount(s))body=html`<desc>${say(s,o.text)}</desc>`;
  else if(o.kind==='module')body=html`<${ModuleDots} s=${s}/>`;
  else if(o.kind==='link')body=html`<${LinkToast} s=${s} o=${o} compact=${compact}/>`;
  else if(toastIcons[o.kind])body=html`<${IconToast} s=${s} o=${o}/>`;
  else body=html`<${Toast} sheet=${sheet} muted=${s.muted} message=${o.literal?o.text:say(s,o.text)}/>`;
  const edge=meter||Boolean(toastIcons[o.kind]);
  const offset=!sheet?0:edge?top:o.kind==='link'?24:0;
  return html`<g class="bt-feedback" data-sketch-region="feedback" data-feedback-overlay="1" data-feedback-kind=${o.kind} pointer-events="none" transform=${offset?'translate(0 '+offset+')':undefined} data-compact=${compact?'1':undefined}>${edge?clearDate:null}${body}</g>`;
}
// The readout temporarily owns the top edge. Never move a readout or resize
// the page below it to accommodate this passive status symbol.
function MutedBadge({s,m,progress}) {
  const page=m?.page, sheet=manageOpen(s.stack.at(-1));
  if(!sheet&&(progress!==null||meterKinds.has(s.overlay?.kind)||toastIcons[s.overlay?.kind]||
      (page==='confirm'&&s.overlay?.kind==='link')))return null;
  const header=hasHeader(page);
  const belowTicks=page==='clockMenu'&&installedFaces(s)[s.clockFace]?.id==='digital';
  const x=header&&headerKey(s,m)?116:149;
  const y=belowTicks?119:sheet?58:header?12:8;
  return html`<g data-status-muted="1" data-sketch-region="feedback" pointer-events="none" shape-rendering="crispEdges">
    <${MenuArt} kind="muteStatus" x=${x} y=${y}/>
  </g>`;
}

// The page for a state; a confirmation draws the page under it first.
function Page({s,m}) {
  if(!m)return html`<${Content} s=${s}/>`;
  if(deckOf(s))return html`<${Adjustment} s=${s}/>`;
  if(['settings','bluetooth','about','clockSettings'].includes(m.page))return html`<${DeviceSettings} s=${s} m=${m}/>`;
  if(isClockWheel(m.page))return html`<${ClockWheel} s=${s} page=${m.page}/>`;
  if(sheetPages.has(m.page))return html`<${Content} s=${s}/><g data-popup=${m.page}><${IconSheet} s=${s} m=${m}/></g>`;
  if(m.page==='photoView')return html`<${PhotoView} s=${s} m=${m}/>`;
  if(m.page==='confirm'){
    const below=s.stack.slice(0,-1), top=below.at(-1);
    const under={...s,stack:top?.page==='photoView'?[...below.slice(0,-1),{...top,sheet:false}]:below};
    return html`<g data-under="1" pointer-events="none"><${HitsOff}><${Page} s=${under} m=${menu(under)}/></${HitsOff}></g><g data-popup="confirm"><${ConfirmPopup} s=${s} m=${m}/></g>`;
  }
  if(pagedGrids.has(m.page))return html`<${GridPages} s=${s} m=${m}/>`;
  if(m.page==='appPrompt')return html`<${AppPrompt} s=${s} m=${m}/>`;
  return html`<${List} s=${s} m=${m}/>`;
}
// First-run app page (1.5, Victor 2026-12-14): after the language, the app
// to connect with. Title across the top, the instruction on the left, the
// download QR code on the right (2 px modules on a white quiet zone, about
// 14 mm, so a phone reads it at arm's length) and one skip key at the bottom.
const closing=new Set([...'，。、」』）)!?！？：:;；,.']);
export function wrapWords(text,width,size,locale) {
  // Break at word boundaries (Intl.Segmenter finds Thai words); Han, kana
  // may break between any two characters; a closing mark never starts a
  // line (the character before it moves down with it).
  const parts=[...new Intl.Segmenter(locale,{granularity:'word'}).segment(text)].flatMap(p=>/[\u3040-\u30ff\u3400-\u9fff\uff00-\uffef\u3000-\u303f]/u.test(p.segment)&&!/\s/.test(p.segment)?[...p.segment]:[p.segment]), lines=[];
  let line='';
  for(const part of parts){
    if(!line && /^\s+$/.test(part))continue;
    const next=line+part;
    if(!line || textWidth(next.trimEnd(),size)<=width || /^\s+$/.test(part))line=next;
    else if([...part].every(c=>closing.has(c))){const chars=[...line], keep=chars.slice(0,-1).join('');
      if(keep.trim()){lines.push(keep.trimEnd());line=chars.at(-1)+part;}else line=next;}
    else{lines.push(line.trimEnd());line=part;}
  }
  if(line.trim())lines.push(line.trimEnd());
  return lines;
}
// Layout (Victor, 2026-12-15): the QR code is centred on the screen's
// horizontal midline (y 64), the words beside it centred on the same line
// and the pair centred across the screen; the title sits at the top.
// The skip key sits in the space under the QR code with equal gaps above
// and below it (Victor, 2026-12-15).
export const appPromptBox={textW:80,gap:8,module:2,quiet:3,skip:{w:48,h:20}};
export function appPromptLayout(s) {
  const title=say(s,appPromptTitle), body=say(s,appPromptBody), {textW}=appPromptBox;
  const titleSize=textWidth(title)<=146?undefined:'small';
  // Keep the store, app name and QR instruction together on the first boot.
  let size, lines=body===appPromptBody?['在软件','商城搜索','「点音」，','或扫描右侧','二维码下载']:wrapWords(body,textW,undefined,s.locale);
  if(lines.length>5 || lines.some(l=>textWidth(l)>textW+6)){size='small';lines=wrapWords(body,textW,'small',s.locale);}
  return {title,titleSize,size,lines,pitch:size?12:14};
}
export function appPromptGeometry(s) {
  const o=appPromptLayout(s), {gap,module:k,quiet,skip}=appPromptBox, side=appQr.length*k, box=side+2*quiet;
  const tw=Math.max(...o.lines.map(t=>textWidth(t,o.size))), left=Math.round(80-(tw+gap+box)/2);
  const boxX=left+tw+gap, boxY=64-box/2, below=128-(boxY+box), space=(below-skip.h)/2, skipY=boxY+box+space;
  return {...o,textX:left,boxX,boxY,box,qrX:boxX+quiet,qrY:boxY+quiet,skipMid:skipY+skip.h/2,space,
    skip:{x:80-skip.w/2,y:skipY,w:skip.w,h:skip.h}};
}
function AppPrompt({s,m}) {
  const g=appPromptGeometry(s), {title,titleSize,size,lines,pitch,textX,qrX,qrY,boxX,boxY,box,skip}=g, k=appPromptBox.module;
  const first=Math.round(64-((lines.length-1)*pitch)/2+4);
  const runs=[];
  appQr.forEach((row,y)=>{for(const r of row.matchAll(/#+/g))runs.push(html`<rect x=${qrX+r.index*k} y=${qrY+y*k} width=${r[0].length*k} height=${k} fill="#000"/>`);});
  const at=centreIcon('skip',80,g.skipMid), r=skip.h/2;
  return html`<${Backdrop}/><g data-app-prompt="1"><desc>${title+' · '+say(s,appPromptBody)}</desc>
    <${Text} x=${80} y=${17} value=${title} anchor="middle" size=${titleSize} maxWidth=${146} data-app-title="1"/>
    ${lines.map((t,i)=>html`<${Text} x=${textX} y=${first+i*pitch} value=${t} size=${size} fill=${tone.muted} data-app-line=${i}/>`)}
    <g data-app-qr=${appDownloadUrl}><rect x=${boxX} y=${boxY} width=${box} height=${box} rx="2" fill="#fff"/>${runs}</g>
    <${Hit} attrs=${{'data-action-row':'0','data-press':'key','data-press-r':String(r),'data-app-skip':'1'}} x=${skip.x-4} y=${skip.y-6} w=${skip.w+8} h=${Math.min(128-(skip.y-6),skip.h+12)}>
      <${Rect} x=${skip.x} y=${skip.y} w=${skip.w} h=${skip.h} fill=${tone.raised} r=${r} data-press-face="1"/><desc>${say(s,'跳过')}</desc>
      <${Icon} kind="skip" x=${at.x} y=${at.y} level="w" data-key-glyph="skip"/></${Hit}></g>`;
}
// Choose album and the play borders: one screen holds four whole previews
// (2 × 2); up and down switch screens, and grey carousel dots at the right
// show which one.
function GridPages({s,m}) {
  const g=layoutOf(s), c=gridSpecs[m.page], page=albumPage(s), pages=Math.ceil(m.rows.length/c.perPage);
  const keyed=Boolean(s.stack.at(-1)?.keyed), top=g.contentY+c.top, albumsPage=m.page==='browseAlbums';
  const stack=albumsPage?albumStack:0, Tile=albumsPage?AlbumTile:BorderTile;
  const tiles=[];
  for(let k=0;k<c.perPage;k++){
    const i=page*c.perPage+k;
    if(i>=m.rows.length)break;
    const x=c.left+(k%2)*(c.width+c.gapX), y=top+Math.floor(k/2)*(c.height+c.gapY+stack);
    tiles.push(html`<${Tile} s=${s} i=${i} x=${x} y=${y} w=${c.width} h=${c.height} focus=${keyed && i===m.cursor} selected=${i===m.checked}/>`);
  }
  return html`<${Backdrop}/><${Area} name="content"><g data-album-page=${page+'/'+pages}>${tiles}</g>${pages>1?html`<${Dots} index=${page} count=${pages} cy=${77}/>`:null}</${Area}><${Header} s=${s} m=${m} g=${g}/>`;
}
// Play border preview: the whole screen at the screen's 5:4 shape (50 × 40)
// with the border either side and, so the border stands out, the 1:1 pixel
// area in the middle as a grey placeholder with the pixel display mark (like
// an empty album); no name. The chosen border is outlined in the theme
// highlight, the way touch selection reads everywhere.
function BorderTile({s,i,x,y,w,h,focus,selected}) {
  const hue=currentPixel(s)?.hue ?? panelInk.warm, key='bd-clip-'+i;
  const side=(w-h)/2, area=h, cx=x+Math.round(w/2), cy=y+Math.round(h/2);
  return html`<${Hit} attrs=${{'data-action-row':String(i)}} x=${x} y=${y} w=${w} h=${h}><desc>${say(s,'播放边框')+' '+(i+1)}</desc>
    <g data-border-preview=${i}><clipPath id=${key}><rect x=${x} y=${y} width=${w} height=${h} rx=${albumRadius}/></clipPath>
      <g clip-path=${'url(#'+key+')'}><${Rect} x=${x} y=${y} w=${w} h=${h} fill=${tone.screen}/>
        <g transform=${'translate('+x+' '+y+')'}><${PixelBorder} mode=${i} hue=${hue} small=${true} t=${s.reduceMotion?0:s.now}/></g>
        <${Rect} x=${x+side} y=${y} w=${area} h=${h} fill=${tone.surface}/>
        <${Icon} kind="pixelArea" x=${cx-13} y=${cy-13} data-border-area="1"/></g></g>
    ${selected?html`<rect x=${x-1} y=${y-1} width=${w+2} height=${h+2} rx=${albumRadius+1} fill="none" stroke=${tone.accent} stroke-width="2" data-border-chosen="1"/>`:null}
    ${focus && !selected?html`<rect x=${x+.5} y=${y+.5} width=${w-1} height=${h-1} rx=${albumRadius} fill="none" stroke=${tone.text}/>`:null}
  </${Hit}>`;
}
// Ultra glass: the gradients every surface is painted with, and the CSS
// variables that point the surface tones at them. The rasterizer copies these
// defs into each layer it renders on its own (feedback, popups).
const glassStops=(id,colors)=>html`<linearGradient id=${id} x1="0" y1="0" x2="0" y2="1">${colors.map((c,i)=>html`<stop offset=${glass.stops[i]} stop-color=${c}/>`)}</linearGradient>`;
function GlassDefs() {
  return html`<defs data-glass-defs="1">${glassStops('bt-glass',glass.surface)}${glassStops('bt-glass-raised',glass.raised)}${glassStops('bt-glass-focus',glass.focus)}
    <linearGradient id="bt-glass-rim" x1="0" y1="0" x2="0" y2="1">${glass.rim.map(([at,a])=>html`<stop offset=${at} stop-color="#ffffff" stop-opacity=${a}/>`)}</linearGradient></defs>`;
}
const glassVars=theme=>[...(theme.hilite?['--lcd-hilite:'+theme.hilite]:[]),'--lcd-bg:'+glass.bg,'--lcd-surface:'+(theme.watch?glass.platter:'url(#bt-glass)'),'--lcd-raised:url(#bt-glass-raised)','--lcd-selection:url(#bt-glass-focus)',
  '--lcd-rim:url(#bt-glass-rim)','--lcd-line:'+glass.line,'--lcd-ink:'+(theme.ink ?? '#000000')];
// Air: flat greys in place of the glass panes, no rim.
const flatVars=theme=>['--lcd-hilite:'+theme.hilite,'--lcd-bg:'+air.bg,'--lcd-surface:'+air.surface,'--lcd-raised:'+air.raised,
  '--lcd-line:'+air.line,'--lcd-ink:'+(theme.ink ?? '#000000')];
function Screen({s,progress,sketch}) {
  const m=menu(s);
  const {width=160,height=128}=s.rules?.screen || {};
  const appearance={...s.rules?.appearance,...themeOverride(s)};
  const glassy=Boolean(themeOverride(s).glass), flat=Boolean(themeOverride(s).flat);
  space=flat?airSpace:watchSpace;
  const palette=['accent','text','muted','selection'].filter(key=>/^#[0-9a-f]{6}$/i.test(appearance[key])).map(key=>'--lcd-'+key+':'+appearance[key])
    .concat(glassy?glassVars(themeOverride(s)):flat?flatVars(themeOverride(s)):[]).join(';');
  const on=!s.screenOff&&!s.standby;
  let inside=null;
  if(on && booting(s))inside=html`<${BootAnimation} t=${s.now-s.bootAt} level=${volumeRatio(s)}/>`;
  else if(on){
    const g=layoutOf(s);
    const top=m?.page==='settings'||m?.page==='setupLanguage'||isClockWheel(m?.page)?0:g.headerHeight;
    const page=html`<${Page} s=${s} m=${m}/>`;
    inside=html`      ${page}
      ${s.muted&&!deckOf(s)?html`<${MutedBadge} s=${s} m=${m} progress=${progress}/>`:null}
      <${Overlay} s=${s} m=${m} progress=${progress}/>
      ${sketch?html`<g data-sketch-guides="1" pointer-events="none" fill="none" stroke="#9edaba" stroke-dasharray="2 2"><rect x="1" y="1" width="158" height="126"/>${m&&top?html`<path d=${'M0 '+top+'h160'}/>`:null}</g>`:null}`;
  }
  // The drawing uses the source board's 160 × 128 coordinate grid. Fit the
  // entire grid inside the configured viewport without cropping touch targets.
  return html`<svg width=${Number(width)} height=${Number(height)} viewBox="0 0 160 128" data-lcd-theme=${s.lcdTheme ?? 'lime'} data-device-page=${m?.page ?? s.module} data-device-module=${s.module} data-setup-complete=${String(Boolean(s.setupComplete))} data-popup=${m&&popupPages.has(m.page)?'1':undefined} style=${palette} preserveAspectRatio="xMidYMid meet" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
    ${glassy?html`<${GlassDefs}/>`:null}<rect x="0" y="0" width="160" height="128" fill=${glassy?glass.bg:flat?air.bg:'#05070a'}/>${inside}</svg>`;
}

export function screenMarkup(s, progress=null, {sketch=false,reduceMotion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches}={}) {
  setTextLocale(s.locale ?? 'zh-Hans');
  return toMarkup(html`<${Screen} s=${reduceMotion?{...s,reduceMotion}:s} progress=${progress} sketch=${sketch}/>`);
}
export function screenLabel(s){
  if(s.standby || s.screenOff)return say(s,s.standby?'待机':'息屏');
  const m=menu(s);
  if(!m)return say(s,modules[s.module])+' · '+(moduleKeys(s).indexOf(s.module)+1)+'/'+moduleKeys(s).length;
  if(deckOf(s)||m.page==='settings')return say(s,m.title);
  const geo=listGeometry(s,m.page,m.rows.length);
  return say(s,m.title)+(geo.max>0?' · '+(m.cursor+1)+'/'+m.rows.length:'');
}
