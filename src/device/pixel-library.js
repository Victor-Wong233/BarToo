// module.pixel. Keep image frames immutable so polling the simulator does not
// copy three libraries of bitmaps into every snapshot.
import { demoScenes, workFrameMs, workFrames, workLoopMs } from './lcd/pixel-works.js'

export const categories = ['推荐','音乐EQ','自定义1','自定义2','自定义3']
export const categoryIcons = ['heart','musicBars','custom1','custom2','custom3']
export const pixelSizes = [128,64,32,16]
export const customLimit = 12
const recommended = demoScenes.map((scene,demo)=>Object.freeze({...scene,demo,loop:workLoopMs}))
const equalizers = ['#22e3bc','#ff774c','#a886ff'].map((hue,eq)=>Object.freeze({
  name:'EQ '+(eq+1), size:128, hue, eq, loop:5000
}))
export const defaultLists = Object.freeze([recommended,equalizers,[],[],[]].map(list=>Object.freeze(list)))
export const pixelItems = (s,category=s.category) => s.empty && category!==1 ? [] : s.pixelLists[category]
export const currentPixel = s => pixelItems(s)[s.work[s.category]]
export const workCount = s => pixelItems(s).length
export const animatedWork = (s,i=s.work[s.category]) => {
  const item=pixelItems(s)[i]
  return Boolean(item && (!item.frames || item.frames.length>1))
}
export function workFrame(s) {
  const item=currentPixel(s)
  if(!item)return 0
  let t=Math.max(0,s.now-s.pixelAt)%item.loop
  if(item.demo!=null)return Math.floor(t/workFrameMs)%workFrames
  if(item.eq!=null)return 0
  for(let i=0;i<item.delays.length;i++){
    if(t<item.delays[i])return i
    t-=item.delays[i]
  }
  return 0
}

// App feeds contain square PNG frames. Check the IHDR before accepting the
// complete batch. A bad update must leave the old playlist usable.
function pngFrame(frame,size) {
  if(typeof frame!=='string' || frame.length>128*1024 ||
     !/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$/.test(frame))return false
  try {
    const header=atob(frame.slice(22,54))
    const side=String.fromCharCode(0,0,0,size)
    return header.slice(12,16)==='IHDR' && header.slice(16,24)===side+side
  }catch{return false}
}
export function normalizePixel(item) {
  if(!item || !pixelSizes.includes(item.size) || typeof item.name!=='string' || !item.name.trim())return null
  const {size,frames}=item
  if(!Array.isArray(frames) || !frames.length || frames.length>240 || !Array.from(frames).every(f=>pngFrame(f,size)))return null
  const delays=item.delays ?? frames.map(()=>workFrameMs)
  if(!Array.isArray(delays) || delays.length!==frames.length ||
    !Array.from(delays).every(ms=>Number.isInteger(ms)&&ms>=10&&ms<=60000))return null
  const hue=typeof item.hue==='string' && /^#[0-9a-f]{6}$/i.test(item.hue)?item.hue:'#ffae64'
  return Object.freeze({name:item.name.trim().slice(0,96),size,hue,frames:Object.freeze([...frames]),
    delays:Object.freeze([...delays]),loop:frames.length===1?5000:delays.reduce((n,t)=>n+t,0)})
}
export function replacePixelList(s,category,items) {
  if(![0,2,3,4].includes(category) || !Array.isArray(items) || (category!==0 && items.length>customLimit))return false
  const list=Array.from(items,normalizePixel)
  if(list.includes(null))return false
  const next=s.pixelLists.slice()
  next[category]=Object.freeze(list)
  s.pixelLists=Object.freeze(next)
  s.work[category]=0
  if(s.category===category){s.singleWork=false;s.pixelAt=s.now}
  return true
}
export function applyPixelUpdate(s,value) {
  if('pixelRecommendations' in value)replacePixelList(s,0,value.pixelRecommendations)
  const custom=value.pixelCustom
  if(custom && [1,2,3].includes(custom.group))replacePixelList(s,custom.group+1,custom.items)
  if('pixelSpectrum' in value) {
    const levels=value.pixelSpectrum
    if(levels===null)s.pixelSpectrum=null
    else if(Array.isArray(levels) && levels.length===16 && Array.from(levels).every(Number.isFinite))
      s.pixelSpectrum=levels.map(n=>Math.max(0,Math.min(1,n)))
  }
}
