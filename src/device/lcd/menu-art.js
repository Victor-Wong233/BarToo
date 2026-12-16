// Menu illustrations are rendered at native LCD resolution in both Node and
// the browser. The caller owns animation timing, placement, input and labels.
import { html } from './html.js'
import { painter } from './pixel-painter.js'
import { lightColors } from '../model.js'

export const bluetoothAction = '#2094FA'
export const eqTone = [
  ['#606e83', '#e5f0ff'], ['#168cea', '#55ffe2'], ['#14b579', '#cefe4f'],
  ['#ef661d', '#ffe688'], ['#7a53fa', '#ff76c1']
]

const dark = '#06070a', white = '#fbf7ed', ivory = '#fffaf3'
const clamp = n => Math.max(0, Math.min(1, n))
const wrap = (n, count) => ((Math.trunc(n) % count) + count) % count

function mix(a, b, fraction) {
  const t = clamp(fraction)
  return '#' + [1, 3, 5].map(i => {
    const from = parseInt(a.slice(i, i + 2), 16), to = parseInt(b.slice(i, i + 2), 16)
    return Math.round(from * (1 - t) + to * t).toString(16).padStart(2, '0')
  }).join('')
}

// Small, muted identifiers above the readout. Keep the one-shot highlight
// inside the silhouette so the label and the number never move.
function stripIcon({rect,box},level,phase) {
  const rim=level?'#cf863e':'#79634d'
  const face=level?'#ffd68c':'#928377'
  const curve=[3,3,3,3,3,3,2,2,1,1,0,-1,-1,-2,-2,-3,-3,-3,-3,-3,-3]
  curve.forEach((dy,i)=>{
    rect(42+i,11+dy,1,7,level?'#713e20':'#463c33')
    rect(42+i,11+dy,1,6,rim)
    rect(42+i,12+dy,1,4,level?'#784118':'#4d433a')
  })
  for(let i=0;i<3;i++){
    const x=45+7*i,y=14+curve[x-42]
    const lit=level && phase>0 && phase<1 && Math.floor(phase*3)===i
    box(x-2,y-2,5,5,1,lit?'#ffb14e':rim)
    rect(x-1,y-1,3,2,lit?'#fff8dc':face)
    rect(x-1,y+1,3,1,lit?'#ffdc8c':rim)
  }
}

function monitorIcon({rect,box,mask},level,phase) {
  box(43,7,19,12,2,'#569bcb')
  rect(46,7,13,1,'#89bcdb')
  box(44,8,17,10,1,mix('#102644','#143e61',level/100))
  rect(51,19,3,2,'#446d8b')
  rect(47,21,11,1,'#76a7c6')
  if(phase>0 && phase<1){
    for(let i=0;i<8;i++){
      const x=44+Math.floor(phase*24)-i
      if(x>=44 && x<=59)rect(x,9+i,2,1,'#468bb8')
    }
  }
  mask(52,13,'...1.../.1...1./...2.../1.222.1/...2.../.1...1./...1...','#79bfed','#e0f6ff')
}

// Seven columns by eleven rows, drawn at double size.
const digits = [
  '0111110/1100011/1100011/1100011/1100011/1100011/1100011/1100011/1100011/1100011/0111110',
  '...11../..111../.1111../...11../...11../...11../...11../...11../...11../.111111/.111111',
  '0111110/1100011/.....11/.....11/....11./...11../..11.../.11..../11...../11...../1111111',
  '1111110/.....11/.....11/.....11/....11./..1111./.....11/.....11/.....11/.....11/1111110',
  '....11./...111./..1111./.11.11./11..11./11..11./11..11./1111111/....11./....11./....11.',
  '1111111/11...../11...../11...../1111110/.....11/.....11/.....11/.....11/1100011/0111110',
  '0111110/1100011/11...../11...../1111110/1100011/1100011/1100011/1100011/1100011/0111110',
  '1111111/.....11/.....11/....11./....11./...11../...11../..11.../..11.../.11..../.11....',
  '0111110/1100011/1100011/1100011/1100011/0111110/1100011/1100011/1100011/1100011/0111110',
  '0111110/1100011/1100011/1100011/1100011/0111111/.....11/.....11/.....11/1100011/0111110'
].map(digit => digit.split('/'))

function brightness(p,display,level,pulse) {
  const n=Math.max(display?10:0,Math.min(100,Math.round(level)))
  const phase=(1-pulse)*1.58-.44
  if(display)monitorIcon(p,n,phase)
  else stripIcon(p,n,phase)

  // Centre the visible ink, including the percent glyph and the narrower
  // leading 1. The 104 px frame starts at x=28 on the 160 px LCD.
  const value=String(n), leftBearing=value[0]==='1'?2:0
  const width=16*value.length-2-leftBearing+4+11
  let x=Math.round(52-width/2)-leftBearing
  for(const ch of value){
    digits[ch].forEach((row,y)=>{
      for(let col=0;col<7;col++)if(row[col]==='1')p.rect(x+col*2,29+y*2,2,2,ivory)
    })
    x+=16
  }
  p.mask(x+7,44,'.111.....11/11.11....11/11.11...11./11.11..11../.111...11../......11.../.....11..../....11...../...11..111./...11.11.11/..11..11.11/.11...11.11/11.....111.',ivory)
}

// Keep the strip colour at the centre of each palette. The cool reflected
// edge distinguishes neutral white from the warm bulb at native size.
const globeShades = [
  ['#ffdbb9','#ff8063','#c6213b','#781535'],
  ['#fff0a8','#ffbf4a','#ed4916','#af2e18'],
  ['#ffffcf','#fff78a','#f2aa0c','#b9760d'],
  ['#e3ffbb','#8bff9d','#0dab65','#05724d'],
  ['#d7ffff','#79fdff','#08a7c9','#06618d'],
  ['#dcf5ff','#73c9ff','#254ee0','#302598'],
  ['#ffdeff','#d6a3ff','#7135d4','#4a239d'],
  ['#ffe3f3','#ff9fc9','#d32b7d','#871254'],
  ['#fffcef','#ffeabd','#f3a464','#b55934'],
  ['#ffffff','#edf6ff','#b2c8e7','#7590bd']
]

function globe({rect, box, ellipse, mask, jewel, spark}, index, pulse) {
  const [hi, light, deep, base] = globeShades[index], mid = lightColors[index]
  ellipse(51, 54, 27, 4, mix(base, '#060609', .67))
  box(32, 45, 39, 11, 5, '#333749')
  box(34, 49, 35, 6, 3, '#66697b')
  rect(37, 50, 3, 5, '#afb7c5')
  rect(61, 50, 4, 5, '#3b3d4c')
  rect(49, 52, 5, 2, hi)
  ellipse(51, 47, 19, 4, '#313746')
  ellipse(51, 46, 19, 3, light)
  ellipse(51, 45, 18, 3, deep)
  // Stepped highlights, rim and a reflection from the lamp base.
  for (let y = -19; y <= 17; y++) for (let x = -19; x <= 19; x++) {
    const r = x * x + y * y
    if (r > 381) continue
    const near = (x + 5) ** 2 + (y + 6) ** 2
    let color = near < 111 ? light : near < 325 ? mid : deep
    if (r > 310 && x + y > 0) color = base
    if (y > 10 && r < 305) color = mid
    if (r > 346) color = x + y < 0 ? hi : light
    if (y < -5 && near < 163 && x < 8) color = light
    if ((x + 9) ** 2 + (y + 13) ** 2 < 24) color = hi
    if ((x - 5) ** 2 + (y - 23) ** 2 < 96 && r < 310) color = light
    if (x > 13 && y > -1 && y < 9 && r < 328 && r > 277) color = mid
    rect(51 + x, 31 + y, 1, 1, color)
  }
  mask(42, 21, '.....1111/...111111/..111111./.11111.../1111...../111....../11.......', '#fffdf4')
  rect(36, 29, 2, 3, hi)
  rect(56, 45, 4, 1, hi)
  rect(47, 54, 9, 1, light)
  if (pulse > .02 && pulse < .75) {
    const radius = Math.floor(7 * pulse)
    if (radius) jewel(64 - Math.round(pulse * 19), 14 - Math.round(-3 * Math.cos(pulse * 6)), radius, hi)
    if (pulse < .45) spark(30, 39, 2, hi)
  }
}

const rainbow = ['#ff608a','#ff934c','#ffda5f','#63f5ac','#45d5fc','#6971ff','#bb6aff']

function spectrumAt(position) {
  const step = Math.floor(position)
  return mix(rainbow[wrap(step, rainbow.length)], rainbow[wrap(step + 1, rainbow.length)], position - step)
}

function breathing({disk, mask, spark}, time) {
  const breath = (1 - Math.cos(time * 2.6)) * .5
  for (const [i,color] of ['#391330','#8d2654','#ff4c79'].entries()) {
    const radius = 20 - i * 5 + Math.round((5 - i) * breath)
    disk(52, 34, radius, mix(color, '#ff77a0', breath * .16))
  }
  mask(52, 34, '..111...111../.11111.11111./1111111111111/1111111111111/1111111111111/.11111111111./..111111111../...1111111.../....11111..../.....111...../......1......', '#ffe6d7')
  const r = Math.round(2 * breath)
  spark(34, 18, r, '#ffb5d0')
  spark(72, 47, 2 - r, '#ffc4a8')
}

// A freely floating orb with a tilted orbit and a travelling spectrum.
// Only the six palette stops change per frame, never the silhouette.
function gradient({rect, spark, jewel}, time) {
  const phase = time * 1.15
  const stops = Array.from({length: 6}, (_, i) => spectrumAt(phase + (5 - i) * .6))
  function orbit(front) {
    for (let j = -31; j <= 31; j++) {
      const arc = 7 * Math.sqrt(1 - (j / 31) ** 2)
      rect(52 + j, 34 + Math.round((front ? arc : -arc) - j / 3), 1, 2, front ? '#ffe7cb' : '#825bb9')
    }
  }
  orbit(false)
  for (let j = -20; j <= 20; j++) {
    const w = Math.floor(Math.sqrt(20.4 ** 2 - j * j))
    const band = Math.min(5, Math.floor((j + 20) / 7))
    rect(52 - w, 34 + j, w * 2 + 1, 1, stops[band])
  }
  orbit(true)
  rect(42, 21, 2, 2, ivory)
  rect(44, 19, 3, 2, ivory)
  rect(47, 18, 4, 2, ivory)
  const x = Math.round(31 * Math.sin(time * 2.4))
  jewel(52 + x, 34 - Math.round(x / 3) + Math.round(7 * Math.cos(time * 2.4)), 4, '#fff098')
  spark(27, 22, 2, '#b5f6ff')
  spark(76, 48, 2, '#dcacff')
}

function comet({rect, jewel, spark}, time) {
  const h = Math.round(Math.cos(time * 2) * 2), drift = Math.round(3 * Math.sin(time * 3))
  const streaks = ['#f37beb','#9d6aff','#528bff','#39d1ff','#99fff0']
  for (let j = 0; j < 55; j++) {
    const y = 22 + Math.round(25 * (1 - j / 54) ** 1.8) + h
    for (let i = 0; i < 5; i++) {
      const start = [5,2,0,3,10][i] + drift
      if (j < start) continue
      const shift = Math.round(Math.max(0, 1 - (j - start) / 16) * 1.5)
      rect(j + 20, y + i * 3 + shift, 1, Math.max(1, 3 - shift), streaks[i])
    }
  }
  jewel(73 + drift, 27 + h, 14, '#ffb445', '#fffbd8')
  jewel(42, 20 - h, 4 - h, '#75dfff')
  spark(81, 46, 2 + Math.round(Math.cos(time * 5)), '#c79aff')
  rect(58, 47 - h, 2, 2, '#8fffe2')
}

function wave({rect}, time) {
  const shades = [['#1944ba','#407afe'],['#148dff','#50bcff'],['#2be3e4','#afffef']]
  shades.forEach(([body, crest], i) => {
    for (let j = 0; j < 69; j++) {
      const y = 21 + i * 10 + Math.round(Math.sin(j * .13 + time * 2.6 + i * .96) * 8)
      const thickness = Math.min(6, j + 1, 69 - j)
      rect(18 + j, y, 1, thickness, body)
      rect(18 + j, y, 1, Math.min(2, thickness), crest)
    }
  })
}

function rainbowArc({rect, box, disk, spark}, time) {
  for (let i = 0; i < rainbow.length; i++) {
    const r = 29 - 3 * i, tint = spectrumAt(i + time * 4)
    for (let y = -r; y <= 0; y++) {
      const w = Math.floor(Math.sqrt(r * r - y * y))
      rect(52 - w, 44 + y, w * 2 + 1, 1, tint)
    }
  }
  disk(52, 44, 8, null)
  for (const [x, y] of [[26,46],[78,45]]) {
    box(x - 12, y - 4, 25, 9, 4, '#cde9ff')
    disk(x - 3, y - 5, 6, '#f4fcff')
    disk(x + 4, y - 3, 5, '#f4fcff')
  }
  spark(79, 21, 2 + Math.round(Math.sin(time * 4)), '#fff8c7')
}

function starlight({disk, jewel, spark}, time) {
  disk(47, 34, 20, '#ffb542')
  disk(47, 32, 18, '#ffe790')
  disk(55, 26, 17, null)
  jewel(64, 31, 8 + Math.round(2 * Math.cos(time * 4)), '#ffe186')
  jewel(73, 17, 4 + Math.round(2 * Math.sin(time * 4)), '#a7b3ff')
  spark(23, 23, 2 + Math.round(Math.sin(time * 3)), '#8addff')
  spark(69, 47, 2 + Math.round(Math.cos(time * 3)), '#b98dfb')
}

function chase({rect}, time) {
  const colors = ['#fff1ac','#ff8246','#ae3932']
  const edges = ['#ffffff','#ffc979','#e65336']
  for (let i = 0; i < 3; i++) {
    const step = wrap(i - Math.floor(time * 4), 3)
    for (let y = -15; y <= 15; y++) {
      const x = 37 + i * 18 - Math.abs(y)
      rect(x, 34 + y, 10, 1, colors[step])
      rect(x + 8, 34 + y, 2, 1, edges[step])
    }
  }
}

function rhythm({box, rect, ellipse}, time) {
  for (let i = 0; i < 13; i++) {
    const n = 5 + Math.round(8 * (Math.sin(time * 5 + i) + 1))
    const color = rainbow[i % 7]
    box(14 + i * 6, 34 - n, 4, 2 * n, 2, mix(color, dark, .5))
    rect(15 + i * 6, 31 - n, 2, 2, color)
  }
  rect(43, 23, 3, 22, ivory)
  rect(60, 19, 3, 22, ivory)
  for (let j = 0; j < 20; j++) rect(43 + j, 22 - Math.floor(j / 4), 1, 5, ivory)
  ellipse(39, 45, 6, 4, ivory)
  ellipse(56, 41, 6, 4, ivory)
}

const effectIcons = [breathing, gradient, comet, wave, rainbowArc, starlight, chase, rhythm]

const eqLevels = [
  [5,5,5,5,5,5,5,5,5,5,5,5,5], [9,8,7,5,4,4,5,4,4,5,7,8,9],
  [3,4,5,6,7,8,9,8,7,6,5,4,3], [8,8,7,6,6,6,5,5,4,4,4,3,3], [9,8,5,3,4,6,7,5,3,4,6,8,9]
]
const eqBars = eqTone.map(([low, high]) => Array.from({length: 10}, (_, step) => mix(low, high, step / 9)))

function equalizer({rect}, index, time, pulse) {
  const peak = mix(eqTone[index][1], '#ffffff', .6)
  eqLevels[index].forEach((n, j) => {
    const sweep = 3 * Math.max(0, 1 - Math.abs((1 - pulse) * 26 - 7 - j) / 3)
    const h = Math.max(1, Math.min(10, Math.round(n + Math.sin(time * 1.7 + j * 1.4) * .85 + sweep)))
    const x = 1 + j * 8
    for (let m = 0; m < 10; m++) {
      rect(x, 56 - m * 5, 6, 4, m < h ? eqBars[index][m] : '#171d26')
    }
    rect(x, 54 - h * 5, 6, 2, peak)
  })
}

function bluetooth({rect, box}, pulse) {
  box(32, 10, 40, 48, 16, '#153f9c')
  box(32, 9, 40, 46, 16, '#1f70f9')
  box(33, 9, 38, 28, 14, '#218dff')
  rect(44, 9, 16, 1, '#8edfff')
  rect(38, 13, 4, 1, '#75cbff')
  rect(50, 14, 3, 37, white)
  for (const d of [-1,1]) {
    for (let j = 0; j <= 9; j++) rect(50 + j, 32 + d * (18 - j), j ? 4 : 3, 1, white)
    for (let j = 1; j <= 9; j++) {
      rect(50 + j, 32 + d * j, 4, 1, white)
      rect(49 - j, 32 + d * j, 4, 1, white)
    }
  }
  if (!pulse) return
  for (let j = 0; j < 2; j++) {
    const phase = (1 - pulse) * 1.8 - .29 * j - .48
    if (phase < 0 || phase > 1) continue
    const tint = mix('#72ccff', dark, phase)
    for (const d of [-1,1]) for (let n = -6 - j * 3; n <= 6 + j * 3; n++) {
      const reach = 28 + j * 6 - Math.round(n * n * .067)
      rect(51 + d * reach, 33 + n, 2, 1, tint)
    }
  }
}

function usb({rect, line, box, mask}, pulse) {
  line(51, 43, 51, 53, '#558896', 5)
  line(52, 45, 52, 54, '#84e1dc', 2)
  rect(50, 49, 5, 11, '#8496aa')
  rect(51, 49, 2, 11, '#d4dfed')
  box(45, 45, 15, 11, 3, '#153d47')
  rect(47, 51, 11, 1, '#547a82')
  box(39, 8, 27, 21, 2, '#697487')
  rect(40, 8, 25, 19, '#c5d5e3')
  rect(41, 8, 23, 2, '#ecfaff')
  rect(41, 10, 4, 15, '#eaf2fc')
  rect(60, 10, 4, 15, '#98afc2')
  for (const x of [43,56]) {
    rect(x, 14, 6, 6, '#f7fbff')
    rect(x, 14, 6, 5, '#202a39')
    rect(x, 14, 6, 1, '#07101c')
  }
  box(34, 25, 37, 25, 5, '#0d636f')
  box(34, 24, 37, 23, 4, '#17bfae')
  box(35, 24, 35, 19, 3, '#57eed1')
  rect(38, 24, 29, 2, '#b4ffe9')
  rect(36, 28, 2, 13, '#85ffe0')
  rect(67, 27, 2, 16, '#09a598')
  mask(52, 36, '......1....../.....111...../....11111..../......1...111/111...1...111/111...1...111/111...1....1./.1....1....1./.11...1...11./..11..1..11../...11.1.11.../....11111..../......1....../.....111...../....11111..../.....111.....', '#08363e')
  if (!pulse) return
  const q = 1 - pulse
  if (q > .08 && q < .75) {
    for (let j = 0; j < 15; j++) {
      const x = Math.floor((q - .08) / .67 * 37) - Math.floor(.58 * j) - 3
      if (x >= 0 && x < 22) rect(41 + x, 9 + j, 2, 1, '#edfaff')
    }
  }
  if (q > .38) for (const d of [-1,1]) for (let n = -1; n <= 1; n++) {
    const r = 21 + Math.round(9 * q)
    line(52 + r * d, 34 + n * 6, 52 + d * (r + 3), 34 + n * 8, mix('#59e1bc', dark, q), 2)
  }
}

const badgeColors = [
  ['#0c368b','#1262d3','#188bff','#61cfff'],
  ['#096252','#0d927b','#1bbc96','#77f4c6'],
  ['#90420b','#ee7919','#ff9927','#ffdc79'],
  ['#143882','#2359c5','#288af7','#80dfff'], // playback speed
  ['#095448','#0b9279','#18bc95','#86ffce'], // slideshow
  ['#49219c','#7440cb','#a475fa','#e2bcff'], // reverse order
  ['#973528','#e95130','#ff8341','#ffdf8c'], // clock
  ['#12508f','#1979c7','#2fa9ed','#97f2ff'], // weather
  ['#413091','#5c50c5','#8674f0','#c1baff'], // date format
  ['#175476','#1489a8','#22b3c7','#8ef3ff']  // calendar
]
const btTop = ['......11.....','......111....','......1111...','......11.11..','11....11..11.','.11...11...11','..11..11..11.','...11.11.11..','....111111...','.....1111....']
const btGlyph = btTop.concat(btTop.slice(0,9).reverse()).join('/')

function badge({box,rect,mask,disk,line},index,pulse) {
  const colors = badgeColors[index]
  box(-11, -11, 23, 23, 6, colors[0])
  box(-11, -11, 23, 21, 6, colors[1])
  box(-11, -11, 23, 14, 5, colors[2])
  rect(-6, -11, 13, 1, colors[3])
  rect(-9, -9, 3, 1, colors[3])
  if (index === 0) {
    mask(0, 0, btGlyph, '#ffffff')
  } else if (index === 1) {
    disk(0, 0, 8, '#f2fffb')
    disk(0, 0, 6, '#0c876f')
    const arcs = [3,3,3,3,2,2,1]
    for (let i = -6; i <= 6; i++) {
      const r = arcs[Math.abs(i)]
      rect(-r, i, 1, 1, '#eafff9')
      rect(r, i, 1, 1, '#eafff9')
    }
    rect(-7, -1, 15, 2, '#edfff9')
  } else if(index===2) {
    box(-2, -8, 5, 4, 1, '#fffbe7')
    rect(-1, -1, 3, 9, '#fffbe7')
    rect(-3, -2, 5, 2, '#fffbe7')
    rect(-3, 6, 7, 2, '#fffbe7')
  } else if(index===3) {
    // Leave an open arc below the needle, even on the native 1× grid.
    mask(0,0,[
      '.....1111111.....',
      '...11111111111...',
      '..1112222222111..',
      '.111222112222111.',
      '.112222112222211.',
      '11211222222322211',
      '11222222223322211',
      '11222222233222211',
      '11222222332222211',
      '11112223332221111',
      '11222223332222211',
      '.112222333222211.',
      '.112222222222211.',
      '..1122222222211..'
    ].join('/'),white,'#113878','#ffcc4d')
  } else if(index===4) {
    // A landscape with two distinct ridgelines and a sun.
    box(-8,-6,17,13,2,white)
    rect(-6,-4,13,9,'#0b665f')
    box(-5,-3,3,3,1,'#ffe079')
    for(let x=-6;x<=6;x++){
      const y=Math.min(4,1+Math.abs(x+3),-2+Math.abs(x-3))
      rect(x,y,1,5-y,x<0?'#89ffd4':x>3?'#11c19b':white)
    }
  } else if(index===5) {
    for(const dir of [-1,1]){
      const y=dir*4
      rect(-5,y-1,11,3,white)
      for(let i=0;i<=4;i++)rect(-dir*(4+i),y-4+i,1,9-2*i,white)
    }
  } else if(index===6) {
    disk(0,0,8,white)
    disk(0,0,6,'#a83121')
    rect(-1,-5,2,6,white)
    line(0,0,3,2,white,2)
    rect(-1,-1,3,3,'#ffdf83')
  } else if(index===8) {
    for(const [y,x] of [[-5,3],[0,-3],[5,1]]){
      rect(-7,y-1,15,2,'#f8fcff')
      box(x-3,y-3,6,6,2,'#443485')
      box(x-2,y-2,4,4,1,'#f8fcff')
    }
  } else if(index===9) {
    const ice='#f8fcff', navy='#104159'
    box(-8,-6,17,14,2,'#125067')
    box(-8,-6,17,13,2,ice)
    rect(-8,-5,17,3,navy)
    rect(-7,-6,15,2,navy)
    for(const x of [-4,4]){
      rect(x-1,-8,3,5,'#9be7ff')
      rect(x-1,-8,2,4,ice)
    }
    for(const x of [-5,0,5])for(const y of [0,4])rect(x-1,y-1,3,3,!x&&!y?'#ff6939':navy)
  } else {
    disk(-4,-4,4,'#ffac29')
    disk(-4,-5,3,'#ffe475')
    disk(2,0,5,'#298bd3')
    disk(2,1,5,white)
    disk(-3,3,4,white)
    disk(6,4,2,white)
    box(-6,3,14,5,2,'#bce9ff')
    box(-6,2,14,5,2,white)
  }
  const phase = (1 - pulse) * 4 - index * .55
  if (pulse > 0 && phase >= 0 && phase < 1) {
    const x = -7 + Math.floor(phase * 14)
    rect(x, -10, 3, 1, '#ffffff')
    rect(x + 1, -11, 1, 3, '#ffffff')
  }
}

// Both symbols have a two-pixel stroke and share the on-state thumb's axis.
// Explicit masks keep the gaps open at 1× on either side of the centre line.
const disconnectGlyph = [
  '..111111..',
  '.11111111.',
  '111....111',
  '11......11',
  '11......11',
  '11..11..11',
  '....11....',
  '....11....',
  '....11....',
  '....11....',
  '11..11..11',
  '11......11',
  '11......11',
  '111....111',
  '.11111111.',
  '..111111..'
].join('/')
const linkGlyph = [
  '...1111111..111...',
  '..111111111..111..',
  '.11......111...11.',
  '11....11..11....11',
  '11....11..11....11',
  '.11...111......11.',
  '..111..111111111..',
  '...111..1111111...'
].join('/')

// The cone stays in place as the arcs light from inside to outside.
// Zero is a silent speaker, distinct from the persistent mute badge.
function speaker({box, rect, mask}, level, color) {
  box(-10,-4,7,8,2,'#c4cdda')
  box(-10,-4,7,7,2,ivory)
  for (let i=0;i<6;i++) rect(-6+i,-4-Math.min(4,i),1,8+2*Math.min(4,i),ivory)
  rect(-1,-7,1,14,'#d6dce2')
  rect(-6,-3,1,6,'#d6dce2')
  if(level>0) mask(3,0,'11./.11/.11/.11/.11/11.',color)
  if(level>33) mask(7,0,'11../.11./..11/..11/..11/..11/..11/..11/.11./11..',color)
  if(level>66) mask(10,0,'11.../.11../..11./...11/...11/...11/...11/...11/...11/...11/...11/..11./.11../11...',color)
}

function toggleArt({box, rect}, progress) {
  const t = clamp(progress)
  const color = (off,on) => mix(off,on,t)
  // Concentric, whole-pixel steps. The thumb travels 14 px with a 2 px inset.
  box(-16, -9, 32, 18, 9, color('#515c6b','#25ef92'))
  box(-16, -8, 32, 17, 8, color('#222a34','#00944c'))
  box(-15, -8, 30, 16, 8, color('#353b46','#04de71'))
  const x = -14 + Math.round(14*t)
  box(x, -6, 14, 14, 7, color('#1c2330','#028345'))
  box(x, -7, 14, 14, 7, color('#78879c','#badfda'))
  box(x, -7, 14, 13, 6, color('#a9b2c0','#ffffff'))
  rect(x+4, -7, 6, 1, color('#d4dce4','#ffffff'))
}

// A slash has one empty pixel on each side, including where it crosses a link.
function connectionGlyph(p,kind,color) {
  const device = kind==='disconnect'||kind==='disconnected'
  const cut = kind==='disconnected'||kind==='unpaired'
  if (cut && device) {
    p.box(-5,-8,10,16,3,color)
    p.box(-3,-6,6,12,1,null)
  } else p.mask(0,0,device?disconnectGlyph:linkGlyph,color)
  if(!cut)return
  const sign = device ? 1 : -1
  for(let y=-7;y<7;y++){
    const x = sign===1?y:-1-y
    p.rect(x-2,y,6,1,null)
    p.rect(x,y,2,1,color)
  }
}

// The 11 × 9 speaker and cross stay legible over bright photos. Only their
// one-pixel contour is darkened, keeping the rest of the image visible.
const muteSymbol='....1....../...11....../..111.1...1/11111..1.1./11111...1../11111..1.1./..111.1...1/...11....../....1......'
function muteStatus(p){
  for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++)p.mask(x,y,muteSymbol,'#100b0d')
  p.mask(0,0,muteSymbol,'#ff514f')
}

const largeKinds = new Set(['brightness','globe','effect','eq','source'])

/**
 * Large illustrations use a 104 × 68 local frame at (x,y). Small icons are
 * centred on (x,y). Indices are zero based. t is elapsed seconds, pulse fades
 * from 1 to 0, progress is the switch position and dim is the opacity loss.
 */
export function MenuArt({kind, x = 0, y = 0, index = 0, t = 0, pulse = 0,
                         level = 100, color, progress = 0, dim = 0, radius = 2}) {
  const time = t / .41, flash = clamp(pulse)
  const p = largeKinds.has(kind) ? painter(104,68) : painter(36,36,18)
  switch (kind) {
    case 'brightness':
      brightness(p, index === 1, level, flash)
      break
    case 'globe': globe(p, wrap(index, lightColors.length), flash); break
    case 'effect': effectIcons[wrap(index, effectIcons.length)](p, t); break
    case 'eq': equalizer(p, wrap(index, eqTone.length), time, flash); break
    case 'source': (index ? bluetooth : usb)(p, flash); break
    case 'badge': badge(p, wrap(index, badgeColors.length), flash); break
    case 'muteStatus': muteStatus(p); break
    case 'speaker': speaker(p,level,color); break
    case 'thumb':
      p.disk(0, 0, 6, '#10151c')
      p.disk(0, 0, 5, '#c9d1da')
      p.disk(0,-1, 4, '#ffffff')
      break
    case 'switch': toggleArt(p, progress); break
    case 'warning':
      ;[9,8,7,7,6,6,5,5,4,4,3,3,2,2,1,1,0,0,1].forEach((cut, i) =>
        p.rect(-10 + cut, i - 9, 21 - 2 * cut, 1, color ?? '#ff8075'))
      p.rect(-1, -4, 3, 7, '#481715')
      p.rect(-1, 5, 3, 2, '#481715')
      break
    case 'disconnect': case 'disconnected': case 'forget': case 'unpaired':
      connectionGlyph(p,kind,color ?? bluetoothAction)
      break
    case 'arrow':
      for (let i = -5; i <= 5; i++) p.rect((2 - Math.abs(i)) * (index < 0 ? -1 : 1) - 1, i, 3, 1, color ?? '#a9b3c1')
      break
    case 'check':
      p.line(-5, 0, -2, 3, color ?? '#59e1bc', 2)
      p.line(-2, 3, 4, -3, color ?? '#59e1bc', 2)
      break
    case 'dot': p.disk(0, 0, radius, color ?? '#59e1bc'); break
    default: return null
  }
  return html`<g data-menu-art=${kind} transform=${'translate(' + Math.round(x) + ' ' + Math.round(y) + ')'}
    data-status-icon=${kind==='muteStatus'?'mute':undefined} data-art-index=${largeKinds.has(kind)?index:undefined} opacity=${dim ? 1 - clamp(dim) : undefined} pointer-events="none">${p.paths()}</g>`
}
