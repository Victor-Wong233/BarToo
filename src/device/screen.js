// BarToo LCD renderer. Pages are Preact components (htm templates) that
// render to one SVG string at the panel's native 160 × 128 grid.
// Visual system "Pixel Glow": near-black glass, warm white 1× pixel text,
// one electric-lime accent and a hue per module. See docs/lcd-standard.md.
import { photoNames, albums, albumList, albumPage, gridSpecs, allAlbum, installedFaces, confirmKinds, categories, clockText, clockPeriod, hueColor, menu, moduleKeys, modules, photoCount, presets, trackName, temperatureText, workCount, workFrame, works, settingGroups, faceList, themes, layoutOf, listGeometry, popupPages, sheetPages, gearPages, photoMode, pagedGrids, booting } from './model.js';
import { textWidth, setTextLocale } from './lcd-text.js';
import { localizeDevice } from './device-words.js';
import { workPaths, workHue } from './lcd/pixel-works.js';
import { BootAnimation } from './lcd/boot.js';
import { tone, moduleHue, metrics, lcdThemes } from './lcd-theme.js';
import { html, toMarkup } from './lcd/html.js';
import { Rect, Line, Text, Icon, Hit, HitsOff, Scrollbar, Dots, Switch, markTone } from './lcd/ui.js';
import { Clock, FaceThumb } from './lcd/faces.js';
import { photoSource, photoTones } from './photo-art.js';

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
const Glass=({x,y,w,h,r=metrics.radius})=>html`<${Rect} x=${x} y=${y} w=${w} h=${h} fill=${tone.bg} r=${r}/>`;

function Empty({title,hint,icon='photo',hue=tone.muted}) {
  return html`<${Backdrop}/>
    <${Rect} x=${68} y=${28} w=${24} h=${24} fill=${tone.surface} r=${12}/>
    <${Icon} kind=${icon} x=${72} y=${32}/>
    <${Text} x=${80} y=${78} value=${title} anchor="middle" maxWidth=${144}/>
    <${Text} x=${80} y=${98} value=${hint} fill=${tone.muted} anchor="middle" maxWidth=${144}/>`;
}

// Slideshow themes: six popular looks, each a looping background drawn in
// code around the photo, in the speaker's neon palette. Everything is a
// function of the clock, so a frame always looks the same.
//   0 Instant: a white instant-photo card bobbing over drifting confetti
//   1 Film: the photo in a film frame, sprocket holes running past
//   2 Neon: a pink and cyan frame with a light chasing round it over a
//     pulsing grid
//   3 Vinyl: the photo as a record sleeve, a spinning record sliding out
//   4 Wave: the photo over an equaliser of bouncing bars and its reflection
//   5 Aurora: the photo floating over flowing aurora bands
const themeNeon=['#ff3dbb','#8a5cff','#2de2ff','#ffd23f'];
const loop=(v,n)=>((v%n)+n)%n;
function PhotoTheme({s,id}) {
  const t=s.now ?? 0;
  switch(s.photoTheme ?? 0){
    case 1: {
      const holes=[], shift=loop(t*0.03,12);
      for(let k=-1;k<15;k++)for(const y of [17,105])holes.push(html`<${Rect} x=${Math.round(k*12-shift)} y=${y} w=${6} h=${6} fill="#d8d2c4" r=${1}/>`);
      return html`<${Rect} x=${0} y=${0} w=${160} h=${128} fill="#08080a"/><${Rect} x=${0} y=${12} w=${160} h=${104} fill="#1c1a17"/>
        ${holes}
        <${PhotoImage} id=${id} x=${34} y=${28} w=${92} h=${72}/><rect x="33.5" y="27.5" width="93" height="73" fill="none" stroke="#3a362f"/>`;
    }
    case 2: {
      const pulse=0.5+0.5*Math.sin(t/400), lines=[];
      for(let x=0;x<160;x+=10)lines.push(html`<${Rect} x=${x} y=${0} w=${1} h=${128} fill="#8a5cff" opacity=${(0.08+0.1*pulse).toFixed(2)}/>`);
      for(let y=4;y<128;y+=10)lines.push(html`<${Rect} x=${0} y=${y} w=${160} h=${1} fill="#8a5cff" opacity=${(0.08+0.1*pulse).toFixed(2)}/>`);
      // A light runs round the frame (perimeter 2 × (104 + 84)).
      const x0=28,y0=22,w=104,h=84,per=2*(w+h), dots=[];
      for(let k=0;k<14;k++){
        let d=loop(t*0.12-k*2,per), x, y;
        if(d<w){x=x0+d;y=y0;}else if((d-=w)<h){x=x0+w;y=y0+d;}else if((d-=h)<w){x=x0+w-d;y=y0+h;}else{d-=w;x=x0;y=y0+h-d;}
        dots.push(html`<${Rect} x=${Math.round(x)-1} y=${Math.round(y)-1} w=${3} h=${3} fill=${k<3?'#ffffff':'#2de2ff'} opacity=${(1-k/14).toFixed(2)}/>`);
      }
      return html`<${Rect} x=${0} y=${0} w=${160} h=${128} fill="#0a0820"/>${lines}
        <rect x="25.5" y="19.5" width="109" height="89" fill="none" stroke="#2de2ff" opacity=${(0.4+0.4*pulse).toFixed(2)}/>
        <rect x="27" y="21" width="106" height="86" fill="none" stroke="#ff3dbb" stroke-width="2"/>
        <${PhotoImage} id=${id} x=${30} y=${24} w=${100} h=${80}/>${dots}`;
    }
    case 3: {
      const a=t/1000*Math.PI*0.9, out=Math.round(8*Math.sin(t/1600)), cx=98+out, cy=64;
      const grooves=[40,34,28,22].map(r=>html`<circle cx=${cx} cy=${cy} r=${r} fill="none" stroke="#2a2a2e"/>`);
      const sheen=[0,Math.PI].map(o=>html`<line x1=${(cx+Math.cos(a+o)*14).toFixed(1)} y1=${(cy+Math.sin(a+o)*14).toFixed(1)} x2=${(cx+Math.cos(a+o)*42).toFixed(1)} y2=${(cy+Math.sin(a+o)*42).toFixed(1)} stroke="#5a5a64" stroke-width="2"/>`);
      return html`<${Rect} x=${0} y=${0} w=${160} h=${128} fill="#140d0a"/>
        <circle cx=${cx} cy=${cy} r="46" fill="#0c0c0e"/>${grooves}${sheen}
        <circle cx=${cx} cy=${cy} r="11" fill="#ff3dbb"/><circle cx=${cx} cy=${cy} r="2" fill="#140d0a"/>
        <${Rect} x=${12} y=${22} w=${86} h=${86} fill="#000" opacity=".5"/>
        <${PhotoImage} id=${id} x=${10} y=${20} w=${84} h=${84}/>`;
    }
    case 4: {
      const bars=[];
      for(let k=0;k<20;k++){
        const h=Math.round(6+28*Math.abs(Math.sin(k*0.7+t/260)*Math.cos(k*0.23-t/410))), c=themeNeon[k%3===0?0:k%3===1?1:2], x=1+k*8;
        bars.push(html`<${Rect} x=${x} y=${116-h} w=${6} h=${h} fill=${c}/><${Rect} x=${x} y=${118} w=${6} h=${Math.min(10,Math.round(h/3))} fill=${c} opacity=".3"/>`);
      }
      return html`<${Rect} x=${0} y=${0} w=${160} h=${128} fill="#070611"/>${bars}<${Rect} x=${0} y=${116} w=${160} h=${1} fill="#2de2ff" opacity=".5"/>
        <${PhotoImage} id=${id} x=${35} y=${6} w=${90} h=${72}/>`;
    }
    case 5: {
      const cells=[];
      for(let j=0;j<32;j++)for(let i=0;i<40;i++){
        const x=i*4, y=j*4, crest=64+Math.sin(x*0.04+t/900)*26+Math.sin(x*0.09-t/700)*8;
        const b=Math.exp(-((y-crest)**2)/(2*22*22));
        if(b<0.06)continue;
        const u=loop(i/40*0.7+t/6000,1)*3, c=themeNeon[Math.floor(u)%3];
        cells.push(html`<${Rect} x=${x} y=${y} w=${4} h=${4} fill=${c} opacity=${(b*0.7).toFixed(2)}/>`);
      }
      const bob=Math.round(2*Math.sin(t/700));
      return html`<${Rect} x=${0} y=${0} w=${160} h=${128} fill="#060818"/>${cells}
        <${Rect} x=${32} y=${27+bob} w=${100} h=${80} fill="#000" opacity=".4" r=${3}/>
        <${PhotoImage} id=${id} x=${30} y=${24+bob} w=${100} h=${80} r=${3}/>`;
    }
    default: {
      const bits=[];
      for(let k=0;k<26;k++){
        const x=(k*37)%156, y=Math.round(loop(k*53-t*0.018*(1+k%3),140))-8;
        bits.push(html`<${Rect} x=${x} y=${y} w=${k%4?2:3} h=${k%4?2:3} fill=${themeNeon[k%4]} opacity=".8"/>`);
      }
      const bob=Math.round(2*Math.sin(t/900));
      return html`<${Rect} x=${0} y=${0} w=${160} h=${128} fill="#1a1426"/>${bits}
        <${Rect} x=${33} y=${15+bob} w=${98} h=${104} fill="#000" opacity=".35" r=${2}/>
        <${Rect} x=${31} y=${12+bob} w=${98} h=${104} fill="#f6f2ea" r=${2}/>
        <${PhotoImage} id=${id} x=${35} y=${16+bob} w=${90} h=${72}/>`;
    }
  }
}

function Photo({s}) {
  if(!photoCount(s))return html`<${Empty} title=${say(s,'空相簿')} hint=${say(s,'去 App 添加照片')} hue=${moduleHue.photo}/>`;
  const i=albumList(s)[s.photoIndex];
  const time=[clockText(s),clockPeriod(s)].filter(Boolean).join(' ');
  const caption=say(s,albums[s.album]), count=(s.photoIndex+1)+'/'+photoCount(s);
  return html`<g data-photo-position=${count} data-photo=${photoNames[i]} data-photo-theme=${s.photoTheme}><${PhotoTheme} s=${s} id=${i}/></g>
    ${s.photoClock?html`<${Glass} x=${4} y=${4} w=${Math.min(126,Math.max(50,textWidth(time)+12))} h=${20} r=${10}/><${Text} x=${10} y=${19} value=${time} maxWidth=${116}/>`:null}
    ${s.photoWeather?html`<${Glass} x=${4} y=${27} w=${150} h=${20} r=${10}/><${Text} x=${10} y=${42} value=${s.weatherC==null?say(s,'无天气数据'):say(s,'示例天气')+' '+temperatureText(s)} maxWidth=${140}/>`:null}
    <desc>${caption+' '+count}</desc>`;
}

// Pixel art plays 1:1 in a centred 128 × 128 square (x 16–143). The border
// setting fills the 16 px columns either side with one of eight styles:
// none (glass), ambient light (the work's hue fading outwards), a pixel
// checker frame, neon double lines, CRT scanlines with a sweep, a flowing
// colour gradient, pixel bricks and equaliser light bars. Animated styles
// move with the work's clock.
const mix=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
const neon={pink:'#ff3dd8',cyan:'#38f4ff'};
const sides=(x,y,w,h,fill)=>html`<${Rect} x=${x} y=${y} w=${w} h=${h} fill=${fill}/><${Rect} x=${160-x-w} y=${y} w=${w} h=${h} fill=${fill}/>`;
function PixelBorder({mode,hue,t=0}) {
  switch(mode){
    case 1:
      // Ambient: four 4 px bands per side, from 45 % of the hue at the art to glass at the edge.
      return [0,1,2,3].map(k=>sides(12-k*4,0,4,128,mix(tone.bg,hue,[0.45,0.28,0.15,0.06][k])));
    case 2: {
      // Pixel frame: a 4 px checker strip one cell in from each side.
      const cells=[];
      for(let y=0;y<128;y+=4){
        const on=(y/4)%2===0, a=on?hue:mix(tone.bg,hue,0.3), b=on?mix(tone.bg,hue,0.3):hue;
        cells.push(html`<${Rect} x=${4} y=${y} w=${4} h=${4} fill=${a}/><${Rect} x=${8} y=${y} w=${4} h=${4} fill=${b}/><${Rect} x=${148} y=${y} w=${4} h=${4} fill=${a}/><${Rect} x=${152} y=${y} w=${4} h=${4} fill=${b}/>`);
      }
      return cells;
    }
    case 3: {
      // Neon: a pink tube and a cyan tube per side, breathing slowly.
      const glow=0.18+0.1*Math.sin(t/500);
      return html`${sides(6,0,6,128,mix(tone.bg,neon.pink,glow))}${sides(8,0,2,128,neon.pink)}${sides(12,0,1,128,neon.cyan)}`;
    }
    case 4: {
      // Scanlines: every other row in the hue, a bright band sweeping down.
      const rows=[], band=Math.floor(t/16)%160-16;
      for(let y=0;y<128;y+=2)rows.push(sides(0,y,16,1,mix(tone.bg,hue,y>=band&&y<band+12?0.9:0.32)));
      return rows;
    }
    case 5: {
      // Flowing gradient: 4 px cells walking round the colour wheel.
      const cells=[];
      for(let y=0;y<128;y+=4)cells.push(sides(2,y,12,4,hueColor(Math.round(y*2.8+t/8)%360)));
      return cells;
    }
    case 6: {
      // Pixel bricks: 8 × 4 bricks with dark mortar, every other row offset.
      const bricks=[], face=mix(tone.bg,hue,0.6), edge=mix(tone.bg,hue,0.85);
      for(let row=0;row<32;row++){
        const y=row*4, spans=row%2?[[0,3],[4,11],[12,15]]:[[0,7],[8,15]];
        for(const [a,b] of spans)bricks.push(sides(a,y,b-a,3,face),sides(a,y,b-a,1,edge));
      }
      return bricks;
    }
    case 7: {
      // Equaliser: bars grow in from the screen edges with the beat.
      const bars=[];
      for(let k=0;k<16;k++){
        const len=3+Math.round(13*Math.abs(Math.sin(t/260+k*0.85)*Math.sin(t/610+k*0.37)));
        bars.push(sides(0,k*8+1,len,6,mix(tone.bg,hue,0.35+0.6*len/16)));
      }
      return bars;
    }
    default: return null;
  }
}
function Pixel({s}) {
  if(!workCount(s))return html`<${Empty} title=${say(s,categories[s.category])} hint=${say(s,'在 App 添加作品')} icon="pixel"/>`;
  const id=s.work[s.category], hue=workHue[s.category][id];
  // A 64 × 64 colour animation shown at 2× in the 128 × 128 square.
  return html`<${Backdrop}/><g data-pixel-border=${s.pixelBorder}><${PixelBorder} mode=${s.pixelBorder} hue=${hue} t=${s.now-s.pixelAt}/></g>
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
// The header's right key: the module settings gear, or multi-select inside
// an album (filled while selecting).
export function headerKey(s,m) {
  if(gearPages.has(m.page))return {command:'settings',kind:'gear',label:'设置'};
  // Face list: delete mode on and off; red while on.
  if(m.page==='faces')return {command:'delete',kind:'trash',label:'删除',active:Boolean(s.stack.at(-1)?.deleting)};
  if(m.page==='photoGrid' && m.rows.length)return {command:'select',kind:s.stack.at(-1)?.selecting?'picked':'select',label:'多选'};
  return null;
}
function Header({s,m,g}) {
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
    <${Rect} x=${0} y=${0} w=${160} h=${Math.max(height,g.contentY)} fill=${tone.bg}/>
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

// Manage overlay (photo, watch face, pixel): a floating sheet inset 7 px
// from the sides and 6 px from the top, with rounded corners and a
// translucent glass fill so the content shows through: it reads as a popup
// over the content, not a new page. Large icons, no words, no boxes and no
// selected mark. Photo: album (stacked photos), play this album, the current
// play mode (single, loop or shuffle; a tap cycles it) and settings. Watch
// face: face list, temperature unit (°C / °F), hour cycle (24 / 12) and
// date format. Pixel: source (a person for my works, a heart for
// recommended), play time and border. Keys that switch in place show the
// new value as their icon and say it under the sheet. The raster lifts
// `data-popup-layer` into its own layer so the sheet can drop in and fade
// out over the unchanged content.
export const photoSheet={x:7,y:6,w:146,h:44,r:10};
const sheetKinds={
  photoMenu:s=>['album','nowPlaying',['repeatOne','repeat','shuffle'][photoMode(s)],'settings'],
  clockMenu:s=>['faceList',s.temperatureUnit==='F'?'tempF':'tempC',s.use24?'clock24':'clock12','calendar'],
  pixelMenu:s=>[s.category?'heart':'person','timer','frame']
};
function IconSheet({s,m}) {
  const kinds=sheetKinds[m.page](s);
  const {x:sx,y:sy,w:sw,h:sh,r}=photoSheet, kw=36, left=sx+Math.round((sw-kinds.length*kw)/2);
  return html`<${Area} name="popup"><g data-popup-layer=${[sx,sy,sw,sh].join(' ')}>
    <${Rect} x=${sx} y=${sy} w=${sw} h=${sh} fill=${tone.raised} fill-opacity=".8" r=${r} stroke=${tone.track} stroke-opacity=".7" data-popup-sheet="1"/>
    ${kinds.map((kind,i)=>{
      const x=left+i*kw;
      return html`<${Hit} attrs=${{'data-action-row':String(i)}} x=${x} y=${sy} w=${kw} h=${sh}><desc>${say(s,m.rows[i])}</desc>
        <${Icon} kind=${kind} x=${x+4} y=${sy+8} data-sheet-key=${kind}/>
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
  const items=[];
  for(let i=0;i<m.rows.length;i++){
    const line=Math.floor(i/geo.columns), col=i%geo.columns;
    const x=grid?(geo.cell.left ?? g.contentX)+col*(geo.cell.width+geo.cell.gapX):g.contentX;
    const y=Math.round(geo.top+line*geo.pitch-scroll), h=geo.row;
    if(y+h<=geo.top || y>=bottom)continue;
    const live=y>=geo.top && y+h<=bottom;
    const w=grid?geo.cell.width:160-2*g.contentX;
    const selected=i===m.checked,focus=i===m.cursor;
    const raw=['language','setupLanguage','works'].includes(m.page) || (m.page==='choice' && m.raw);
    const label=raw?m.rows[i]:say(s,m.rows[i]);
    let item;
    const control=m.controls?.[i];
    if(control?.kind==='segment')item=html`<g data-row-kind="segment" data-row=${i}><desc>${say(s,m.rows[i])}</desc><${Segments} s=${s} i=${i} x=${x} y=${y} w=${w} h=${h} options=${control.options} active=${control.index} labelOf=${o=>say(s,o)}/></g>`;
    else if(control)item=html`<${SettingRow} s=${s} c=${{...m.controls[i],label:m.rows[i]}} i=${i} x=${x} y=${y} w=${w} h=${h} focus=${focus}/>`;
    else if(m.page==='browseAlbums')item=html`<${AlbumTile} s=${s} i=${i} x=${x} y=${y} w=${w} h=${h} focus=${focus && keyed}/>`;
    else if(grid)item=html`<${PhotoTile} s=${s} i=${i} x=${x} y=${y} w=${w} h=${h} focus=${focus && keyed}/>`;
    else {
      const visual=w;
      let tx=x+metrics.textInset;
      const faced=m.page==='faces', trash=faced && Boolean(s.stack.at(-1)?.deleting);
      const thumb=faced?html`<${FaceThumb} id=${installedFaces(s)[i].id} x=${x+5} y=${y+2}/>`:null;
      if(thumb)tx=x+46;
      const width=x+visual-tx-(selected||trash?22:metrics.textInset);
      const color=focus?tone.accent:tone.text;
      item=html`<${Hit} attrs=${{'data-action-row':String(i)}} x=${x} y=${y} w=${w} h=${h}>
        ${focus?html`<${FocusPill} x=${x} y=${y} w=${visual} h=${h}/>`:null}
        ${thumb}
        <${LabelBlock} x=${tx} top=${y} value=${label} color=${color} width=${width} elapsed=${s.now-s.lastTouch} height=${h}/>
        ${selected?html`<${Check} x=${x+visual-20} cy=${y+Math.round(h/2)}/>`:null}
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
  return html`<${Backdrop}/>${list}<${Header} s=${s} m=${m} g=${g}/>`;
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
      <${Rect} x=${x} y=${y} w=${w} h=${h} fill=${tone.bg} r=${r}/>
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
    ${picking?html`<${Rect} x=${mx+1} y=${my+1} w=${10} h=${10} fill=${tone.bg} r=${2}/>
      <${Icon} kind=${picked?'picked':'select'} x=${mx} y=${my} level=${picked?'w':'l'} data-picked=${picked?'1':'0'}/>`:null}
  </${Hit}>`;
}

// A single photo, full screen. A tap shows or hides the same kind of
// floating sheet as the photo overlay, here with three icons: back to the
// album, play the album from this photo, and delete it from the device.
export const viewSheet={x:18,y:6,w:124,h:44,r:10};
function PhotoView({s,m}) {
  const layer=s.stack.at(-1), list=albumList(s,s.browseAlbum), id=list[layer.index];
  const {x:sx,y:sy,w:sw,h:sh,r}=viewSheet, kw=36, kinds=['goBack','nowPlaying','delete'], left=sx+Math.round((sw-kinds.length*kw)/2);
  const photo=id===undefined?html`<${Empty} title=${say(s,'空相簿')} hint=${say(s,'去 App 添加照片')}/>`:
    html`<g data-photo-view=${photoNames[id]} data-photo-position=${(layer.index+1)+'/'+list.length}><${PhotoImage} id=${id}/></g>`;
  return html`<${Area} name="content">${photo}<desc>${say(s,albums[s.browseAlbum])+' '+(layer.index+1)+'/'+list.length}</desc></${Area}>
    ${layer.sheet && id!==undefined?html`<${Area} name="popup"><g data-popup-layer=${[sx,sy,sw,sh].join(' ')}>
      <${Rect} x=${sx} y=${sy} w=${sw} h=${sh} fill=${tone.raised} fill-opacity=".8" r=${r} stroke=${tone.track} stroke-opacity=".7" data-popup-sheet="1"/>
      ${kinds.map((kind,i)=>{
        const x=left+i*kw;
        return html`<${Hit} attrs=${{'data-action-row':String(i)}} x=${x} y=${sy} w=${kw} h=${sh}><desc>${say(s,m.rows[i])}</desc><${Icon} kind=${kind} x=${x+4} y=${sy+8}/></${Hit}>`;
      })}
    </g></${Area}>`:null}`;
}

// Confirmation popup, the same everywhere: a local sheet over the page it
// belongs to (dimmed behind), the message centred on top, and two buttons
// side by side under it: Cancel on the left, the action on the right (red
// when it deletes). A tap outside the sheet cancels.
export const confirmSheet={x:10,y:22,w:140,h:84,r:10};
function ConfirmPopup({s,m}) {
  const layer=s.stack.at(-1), kind=confirmKinds[layer.key];
  const {x,y,w,h,r}=confirmSheet, pad=6, bh=32, by=y+h-pad-bh, bw=Math.floor((w-3*pad)/2);
  const message=say(s,kind.text), room=w-16;
  const lines=textWidth(message)<=room?[message]:splitLabel(message,room).slice(0,2);
  const mid=y+Math.round((by-y)/2);
  const text=lines.length===1?html`<${Text} x=${80} y=${mid+5} value=${lines[0]} anchor="middle" maxWidth=${room}/>`:
    html`<${Text} x=${80} y=${mid-3} value=${lines[0]} anchor="middle" maxWidth=${room}/><${Text} x=${80} y=${mid+13} value=${lines[1]} anchor="middle" maxWidth=${room}/>`;
  const button=(i,bx)=>{
    const label=say(s,m.rows[i]), color=i&&kind.danger?tone.danger:tone.text, cx=bx+Math.round(bw/2);
    const ink=textWidth(label)<=bw-8?html`<${Text} x=${cx} y=${by+21} value=${label} fill=${color} anchor="middle"/>`:
      textWidth(label,'small')<=bw-8?html`<${Text} x=${cx} y=${by+20} value=${label} fill=${color} anchor="middle" size="small"/>`:
      html`<${LineFrames} x=${bx+4} y=${by+20} value=${label} color=${color} width=${bw-8} elapsed=${s.now-s.lastTouch} markY=${by+bh-4}/>`;
    return html`<${Hit} attrs=${{'data-action-row':String(i)}} x=${bx} y=${by} w=${bw} h=${bh}>
      <${Rect} x=${bx} y=${by} w=${bw} h=${bh} fill=${tone.surface} r=${metrics.pill} data-confirm-button=${i?'action':'cancel'}/>${ink}</${Hit}>`;
  };
  return html`<${Rect} x=${0} y=${0} w=${160} h=${128} fill="#000" fill-opacity=".45" data-popup-scrim="1"/>
    <${Area} name="popup"><g data-popup-layer=${[x,y,w,h].join(' ')} data-confirm=${layer.key}>
      <${Rect} x=${x} y=${y} w=${w} h=${h} fill=${tone.raised} fill-opacity=".94" r=${r} stroke=${tone.track} stroke-opacity=".7" data-popup-sheet="1"/>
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
// track's first x and its length, to turn a touch into a 0–1 ratio). A 10 px
// track drawn in 2 px steps (whole pixels, no blur) with rounded ends: the hue
// wheel, or the chosen hue from dim to full for brightness. The thumb is a
// thick white ring filled with the colour under it, so the pick stays visible
// on any part of the track. No labels or numbers.
function Slider({s,c,i,x,y,w,h}) {
  const R=8, x0=x+R+1, len=w-2*R-2, cy=y+Math.round(h/2), hue=c.kind==='hue', T=10;
  const low=s.rules?.model?.rangeMin ?? 0, high=s.rules?.model?.rangeMax ?? 100;
  const ratio=hue?c.value/359:(c.value-low)/Math.max(1,high-low);
  const colorAt=t=>hue?hueColor(Math.round(t*359)):mix(tone.bg,hueColor(s.hue),0.12+0.88*t);
  const segments=[];
  for(let k=0;k<len;k+=2){
    // Round the ends: the outer two steps lose a pixel or two top and bottom.
    const edge=Math.min(k,len-2-k), inset=edge<2?2:edge<4?1:0;
    segments.push(html`<${Rect} x=${x0+k} y=${cy-T/2+inset} w=${2} h=${T-2*inset} fill=${colorAt(k/(len-2))}/>`);
  }
  const tx=x0+Math.round(ratio*(len-1)), pick=colorAt(Math.max(0,Math.min(1,ratio)));
  return html`<${Hit} attrs=${{'data-screen-command':'slider:'+i,'data-slider':c.kind,'data-slider-track':x0+' '+len,'aria-label':say(s,c.label)}} x=${x} y=${y} w=${w} h=${h}>
    <g data-slider-value=${String(c.value)}>${segments}</g>
    <circle cx=${tx} cy=${cy} r=${R+1} fill=${tone.bg}/>
    <circle cx=${tx} cy=${cy} r=${R} fill=${tone.text}/>
    <circle cx=${tx} cy=${cy} r=${R-3} fill=${pick} data-slider-thumb=${hue?hueColor(c.value):pick}/>
  </${Hit}>`;
}

// Settings title: a left-aligned path like a folder, "Settings › RGB light":
// the parent in grey, a fine chevron, the group name in white. A path too
// long for the band tries the 10 px strike, then shows the parent as the
// settings gear.
function Breadcrumb({s,title}) {
  const parent=say(s,'设置'), x=7, room=146;
  for(const size of [undefined,'small']){
    const pw=textWidth(parent,size), tw=textWidth(title,size);
    if(pw+13+tw<=room)return html`<g data-settings-title="1" data-settings-path=${parent+' > '+title}>
      <${Text} x=${x} y=${17} value=${parent} fill=${tone.muted} size=${size}/>
      <${Icon} kind="chevron" x=${x+pw-1} y=${5}/>
      <${Text} x=${x+pw+13} y=${17} value=${title} fill=${tone.text} size=${size}/></g>`;
  }
  return html`<g data-settings-title="1" data-settings-path=${parent+' > '+title}>
    <${Icon} kind="gear" x=${x-2} y=${4}/><${Icon} kind="chevron" x=${x+11} y=${5}/>
    <${Text} x=${x+24} y=${17} value=${title} fill=${tone.text} maxWidth=${room-24}/></g>`;
}
// Settings groups: a title band (the group path, left-aligned) so each screen says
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
    <${Area} name="content"><${Breadcrumb} s=${s} title=${title}/>${rows}<${Dots} index=${s.settingsGroup} count=${settingGroups.length} cy=${76}/></${Area}>`;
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
  // Under a manage sheet it moves just below the sheet's right end.
  const x=m && m.page!=='settings' && headerKey(s,m)?108:142, y=header?4:m && sheetPages.has(m.page)?52:0;
  return html`<g data-status-muted="1" data-sketch-region="feedback" style="pointer-events:none">
    <${Rect} x=${x+1} y=${y+1} w=${14} h=${14} fill=${tone.bg} r=${4}/>
    <${Icon} kind="mute" x=${x} y=${y} data-status-icon="mute"/>
  </g>`;
}

// The page for a state; a confirmation draws the page under it first.
function Page({s,m}) {
  if(!m)return html`<${Content} s=${s}/>`;
  if(m.page==='settings')return html`<${SettingsPanel} s=${s} m=${m}/>`;
  if(sheetPages.has(m.page))return html`<${Content} s=${s}/><g data-popup=${m.page}><${IconSheet} s=${s} m=${m}/></g>`;
  if(m.page==='photoView')return html`<${PhotoView} s=${s} m=${m}/>`;
  if(m.page==='confirm'){
    const below=s.stack.slice(0,-1), top=below.at(-1);
    const under={...s,stack:top?.page==='photoView'?[...below.slice(0,-1),{...top,sheet:false}]:below};
    return html`<g data-under="1" pointer-events="none"><${HitsOff}><${Page} s=${under} m=${menu(under)}/></${HitsOff}></g><g data-popup="confirm"><${ConfirmPopup} s=${s} m=${m}/></g>`;
  }
  if(pagedGrids.has(m.page))return html`<${GridPages} s=${s} m=${m}/>`;
  return html`<${List} s=${s} m=${m}/>`;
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
  const id=s.work[s.category], hue=workHue[s.category]?.[id] ?? tone.accent, key='bd-clip-'+i, k=w/160;
  const side=Math.round(16*k), area=w-2*side, cx=x+Math.round(w/2), cy=y+Math.round(h/2);
  return html`<${Hit} attrs=${{'data-action-row':String(i)}} x=${x} y=${y} w=${w} h=${h}><desc>${say(s,'播放边框')+' '+(i+1)}</desc>
    <g data-border-preview=${i}><clipPath id=${key}><rect x=${x} y=${y} width=${w} height=${h} rx=${albumRadius}/></clipPath>
      <g clip-path=${'url(#'+key+')'}><${Rect} x=${x} y=${y} w=${w} h=${h} fill=${tone.bg}/>
        <g transform=${'translate('+x+' '+y+') scale('+k+')'}><${PixelBorder} mode=${i} hue=${hue} t=${s.now-s.pixelAt}/></g>
        <${Rect} x=${x+side} y=${y} w=${area} h=${h} fill=${tone.surface}/>
        <${Icon} kind="pixelArea" x=${cx-13} y=${cy-13} data-border-area="1"/></g></g>
    ${selected?html`<rect x=${x-1} y=${y-1} width=${w+2} height=${h+2} rx=${albumRadius+1} fill="none" stroke=${tone.accent} stroke-width="2" data-border-chosen="1"/>`:null}
    ${focus && !selected?html`<rect x=${x+.5} y=${y+.5} width=${w-1} height=${h-1} rx=${albumRadius} fill="none" stroke=${tone.text}/>`:null}
  </${Hit}>`;
}
function Screen({s,progress,sketch}) {
  const m=menu(s);
  const {width=160,height=128}=s.rules?.screen || {};
  const appearance={...s.rules?.appearance,...themeOverride(s)};
  const palette=['accent','text','muted','selection'].filter(key=>/^#[0-9a-f]{6}$/i.test(appearance[key])).map(key=>'--lcd-'+key+':'+appearance[key]).join(';');
  const on=!s.screenOff&&!s.standby;
  let inside=null;
  if(on && booting(s))inside=html`<${BootAnimation} t=${s.now-s.bootAt} level=${Math.max(0,Math.min(1,(s.volume ?? 50)/100))}/>`;
  else if(on){
    const g=layoutOf(s);
    const top=m?.page==='settings'?0:g.headerHeight;
    const page=html`<${Page} s=${s} m=${m}/>`;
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
