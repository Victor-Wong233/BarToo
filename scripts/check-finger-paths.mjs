import { useChineseUi } from './initialized-device.mjs'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { build, preview } from 'vite'

const project=fileURLToPath(new URL('../',import.meta.url))
const report = {started:new Date().toISOString(),device:'Chromium CDP emulated touch',physicalDevice:'not-tested',
  matrix:[],locales:[],faces:[],errors:[]}
let browser, base, spec, overlays, buildDir, server

// nav.onboarding (1.5) has four adjoining language targets with no title.
// Keep this independent of the header and gaps on ordinary lists.
const setupRowHeight=32
const setupRowCenter=(index,scroll=0)=>(index+.5)*setupRowHeight-scroll

async function setup(width, dpr) {
  const context = await browser.newContext({viewport:{width,height:900},deviceScaleFactor:dpr,hasTouch:true})
  const page = await context.newPage()
  await useChineseUi(page)

  page.setDefaultTimeout(4500)
  page.on('pageerror',e=>report.errors.push(e.message))
  await page.goto(base.href)
  const host = page.locator('#device-host [data-testid=device]')
  await host.waitFor()
  const cdp = await context.newCDPSession(page)
  return {context,page,host,cdp}
}

function finger(harness, surface) {
  const {host,cdp} = harness
  // The drawing is replaced on every animated frame (slideshow themes), so
  // resolve it from the stable touch surface inside the page.
  const surfaceEl = host.locator('[data-touch='+surface+']').first()
  async function coords(points) {
    return surfaceEl.evaluate((surfaceNode, points) => {
      const screen = surfaceNode.querySelector('svg')
      screen.scrollIntoView({block:'center',inline:'center',behavior:'instant'})
      const scroll=screen.closest('[data-lcd-scroll]')
      function transform([x,y]) {return new DOMPoint(x,y).matrixTransform(screen.getScreenCTM())}
      if (scroll) {
        const clip=scroll.getBoundingClientRect(), start=transform(points[0]), end=transform(points.at(-1))
        if(Math.min(start.x,end.x)<clip.left+2 || Math.max(start.x,end.x)>clip.right-2)
          scroll.scrollLeft+=(start.x+end.x-clip.left-clip.right)/2
      }
      return points.map(p=>{
        const {x,y} = transform(p)
        const hit=document.elementFromPoint(x,y)
        if(!screen.closest('[data-touch]').contains(hit)) throw new Error('原生坐标 '+p+' 在屏外或被遮挡，浏览器坐标 '+[x,y])
        return {x,y,id:1,radiusX:1,radiusY:1,force:.5}
      })
    },points)
  }
  async function stroke(points,{hold=0,cancel=false}={}) {
    const native=await coords(points)
    const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
    await send('touchStart',[native[0]])
    for(const point of native.slice(1)) await send('touchMove',[point])
    if(hold) await new Promise(resolve=>setTimeout(resolve,hold))
    await send(cancel?'touchCancel':'touchEnd',[])
  }
  return {stroke,tap:(x,y)=>stroke([[x,y]])}
}
const snapshot = host => host.evaluate(el=>({page:el.dataset.page,face:el.dataset.faceId,module:el.dataset.module,
  cursor:el.dataset.cursor,setup:el.dataset.setupComplete,locale:el.dataset.locale,scroll:el.dataset.scroll}))
// Lists glide after a release; wait until the strip rests on a row.
async function settled(host) {
  const start=Date.now()
  while(await host.evaluate(el=>el.dataset.scrolling==='true')) {
    assert.ok(Date.now()-start<3000,'列表滑动未在 3 秒内停下')
    await new Promise(resolve=>setTimeout(resolve,30))
  }
  return host.evaluate(el=>Number(el.dataset.scroll || 0))
}
async function expected(host, values, reason) {
  const actual=await snapshot(host)
  for(const [key,value] of Object.entries(values)) assert.equal(actual[key],String(value),reason+' · '+key)
}

async function gestures(w, dpr) {
  const h = await setup(w,dpr)
  try {
    await finger(h,'zoom').tap(60,setupRowCenter(1))
    await expected(h.host,{page:'appPrompt',setup:true,locale:'zh-Hans'},'首启 App 页')
    await finger(h,'zoom').tap(80,110)
    await expected(h.host,{page:'clock',setup:true},'首启')
    const {contentX,contentY,rowHeight,rowGap} = overlays
    const boundary=contentY+rowHeight,second=boundary+rowGap
    for(const [surface,factor] of [['mini',null],['zoom',1],['zoom',2],['zoom',4]]) {
      const task=surface+(factor ? ' '+factor+'×' : '')+' / '+w+'px @'+dpr
      if(factor) await h.host.locator('[data-lcd-mode]').selectOption(String(factor))
      await h.host.locator('[data-module-key=clock]').click()
      const f=finger(h,surface)
      const initial=(await snapshot(h.host)).face
      await f.stroke([[96,86],[84,74],[61,51]])
      await expected(h.host,{page:'clock',face:initial},task+' 斜滑')
      await f.stroke([[105,65],[85,64],[58,64]])
      await expected(h.host,{module:'photo'},task+' 左滑')
      await f.stroke([[58,64],[80,65],[106,65]])
      await expected(h.host,{module:'clock'},task+' 右滑')
      await f.stroke([[80,95],[80,75],[80,51]])
      assert.notEqual((await snapshot(h.host)).face,initial,task+' 上滑更换表盘')
      await f.stroke([[80,50],[80,75],[80,94]])
      await expected(h.host,{face:initial},task+' 下滑恢复前一款')
      await f.stroke([[80,65]],{hold:760})
      await expected(h.host,{page:'clockMenu'},task+' 稳定长按仅执行一次')
      await f.tap(80,90)
      await expected(h.host,{page:'clock'},task+' 点弹窗外关闭')
      await f.tap(80,64)
      await expected(h.host,{page:'clockMenu'},task+' 点按打开管理弹窗')
      await f.tap(26,28)
      await expected(h.host,{page:'faces'},task+' 点开列表')
      const before=await snapshot(h.host)
      // The face list is a sub page with the shared header. A tap on the title
      // band does nothing; the back key on the left closes it. A tap during the
      // entrance hits the moving frame, so wait until it rests.
      await settled(h.host)
      await h.page.waitForFunction(()=>![...document.querySelectorAll('#device-host [data-touch] canvas')].some(c=>c.dataset.moving))
      await f.tap(80,14)
      await expected(h.host,{page:'faces'},task+' 点标题空白不响应')
      await f.tap(12,14)
      await expected(h.host,{page:'clockMenu'},task+' 顶栏返回弹窗')
      await f.tap(26,28)
      await expected(h.host,{page:'faces',cursor:before.cursor},task+' 重新打开列表')
      await settled(h.host)
      await f.stroke([[60,boundary-1.5],[60,second+1.5]])
      await expected(h.host,{page:'faces',cursor:before.cursor},task+' 跨行释放')
      await f.stroke([[60,contentY+13]],{cancel:true,hold:60})
      await new Promise(resolve=>setTimeout(resolve,680))
      await expected(h.host,{page:'faces',cursor:before.cursor},task+' 取消不提交且不遗留长按')
      // Drag the list: the strip follows the finger, the focus stays put, and a
      // fast flick carries on with momentum until it rests on a row boundary.
      await f.stroke([[80,118],[80,100],[80,82],[80,64],[80,46]])
      let scroll=await settled(h.host)
      // Rests on a row boundary, or at the end of the list.
      const endScroll=spec.behavior.watchfaces.length*(rowHeight+rowGap)-rowGap-(128-contentY)
      assert.ok(scroll>0 && (scroll%(rowHeight+rowGap)===0 || scroll===endScroll),task+' 拖动后停在整行 '+scroll)
      await expected(h.host,{page:'faces',cursor:before.cursor},task+' 拖动不改焦点')
      await f.stroke([[80,40],[80,70],[80,100],[80,124]])
      scroll=await settled(h.host)
      assert.equal(scroll,0,task+' 下拉回到顶部')
      const visible=Math.floor((second+9-contentY)/rowHeight)
      await f.stroke([[contentX+8,second+9],[contentX+10,second+11]])
      await expected(h.host,{page:'clock',face:spec.behavior.watchfaces[visible].id},task+' 行边缘轻微抖动')
      report.matrix.push({width:w,dpr,surface,factor,status:'pass'})
    }
    assert.ok(await h.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'工作台整页横向溢出 '+w)
  } finally {await h.context.close()}
}

async function languages() {
  assert.equal(spec.behavior.locales.length,19)
  assert.equal(spec.behavior.screen.height,4*setupRowHeight,'首启语言页四行满屏')
  for(const [i,locale] of spec.behavior.locales.entries()) {
    const h=await setup(390,2)
    try {
      const f=finger(h,'zoom')
      await expected(h.host,{page:'setupLanguage',setup:false},'全新上下文 '+locale.id)
      // Slow drags of three rows each, held before release so nothing flings.
      for(let offset=0;offset+3<=i;offset+=3) {
        await f.stroke([[75,124],[75,100],[75,76],[75,52],[75,28]],{hold:160})
        await settled(h.host)
      }
      const scroll=await settled(h.host)
      await expected(h.host,{page:'setupLanguage',setup:false,cursor:0},'仅滚动不改焦点 '+locale.id)
      const y=setupRowCenter(i,scroll)
      assert.ok(y>=setupRowHeight/2 && y<=spec.behavior.screen.height-setupRowHeight/2,'目标行完整可见 '+locale.id+' '+y)
      await f.tap(65,y)
      // 1.5: the app page (QR code) comes first; its skip key is at the bottom centre.
      await expected(h.host,{page:'appPrompt',setup:true,locale:locale.id},'App 页 '+locale.id)
      await f.tap(80,110)
      await expected(h.host,{page:'clock',setup:true,face:spec.behavior.watchfaces[0].id,locale:locale.id},'首次选择 '+locale.id)
      await h.page.reload()
      await h.host.waitFor()
      await expected(h.host,{page:'clock',setup:true,locale:locale.id},'刷新回流 '+locale.id)
      report.locales.push(locale.id)
    } finally {await h.context.close()}
  }
}

async function faces() {
  assert.equal(spec.behavior.watchfaces.length,6)
  const h=await setup(1280,1)
  try {
    // Hold wall-clock content constant. Reload after selection removes the transient face-name overlay.
    await h.page.clock.setFixedTime(new Date('2026-11-30T10:22:04Z'))
    const f=finger(h,'zoom')
    await f.tap(60,setupRowCenter(1))
    await f.tap(80,110) // 1.5: skip the app page
    const hashes=new Set()
    const pictures=[]
    const output=new URL('../.bartoo/qa/wireframe-faces/',import.meta.url)
    await mkdir(output,{recursive:true})
    for(const [index,face] of spec.behavior.watchfaces.entries()) {
      await f.tap(75,60)
      await expected(h.host,{page:'clockMenu'},'表盘管理弹窗 '+face.id)
      await f.tap(26,28)
      // The list opens with the current face centred, so the next one is in view.
      const scroll=await settled(h.host)
      const y=overlays.contentY+index*(overlays.rowHeight+overlays.rowGap)-scroll+12
      assert.ok(y>overlays.contentY && y<128-12,'表盘行可见 '+face.id)
      await f.tap(65,y)
      await expected(h.host,{page:'clock',face:face.id},'选择表盘 '+face.id)
      await h.page.reload();await h.host.waitFor()
      await expected(h.host,{page:'clock',face:face.id},'表盘记忆 '+face.id)
      const canvas=h.host.locator('[data-touch=zoom] canvas')
      await h.page.waitForFunction(()=>{
        const c=document.querySelector('#device-host [data-touch=zoom] canvas')
        return c && c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4!==3 && v>60)
      })
      assert.equal(await h.host.locator('[data-touch=zoom] [data-feedback-overlay]').count(),0)
      const {hash,png}=await canvas.evaluate(async c=>{
        const native=document.createElement('canvas');native.width=160;native.height=128
        const ctx=native.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(c,0,0,160,128)
        const image=ctx.getImageData(0,0,160,128).data
        const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',image)),v=>v.toString(16).padStart(2,'0')).join('')
        return {hash,png:native.toDataURL('image/png')}
      })
      assert.ok(!hashes.has(hash),'表盘像素应有不同构图 '+face.id)
      const filename=String(index+1).padStart(2,'0')+'-'+face.id+'.png'
      await writeFile(new URL(filename,output),Buffer.from(png.split(',')[1],'base64'))
      hashes.add(hash);report.faces.push({id:face.id,rgbaSha256:hash,file:filename});pictures.push({name:face.title,png})
    }
    const sheet=await h.page.evaluate(async items=>{
      const montage=document.createElement('canvas')
      montage.width=1080;montage.height=684
      const ctx=montage.getContext('2d');ctx.imageSmoothingEnabled=false
      ctx.fillStyle='#151a18';ctx.fillRect(0,0,montage.width,montage.height)
      await document.fonts.ready
      const family=getComputedStyle(document.body).fontFamily
      ctx.fillStyle='#f2e8cc';ctx.font='24px '+family;ctx.fillText('BarToo  表盘对照',28,39)
      ctx.fillStyle='#b7c1b4';ctx.font='14px '+family;ctx.fillText('160 × 128 px   /   2×',820,36)
      for(const [i,item] of items.entries()) {
        const pic=new Image();pic.src=item.png;await pic.decode()
        const x=28+(i%3)*352, y=98+Math.floor(i/3)*303
        ctx.fillStyle='#dbc391';ctx.font='16px '+family;ctx.fillText(String(i+1).padStart(2,'0')+'   '+item.name,x,y-11)
        ctx.fillStyle='#647266';ctx.fillRect(x-1,y-1,322,258)
        ctx.drawImage(pic,x,y,320,256)
      }
      return montage.toDataURL('image/png')
    },pictures)
    await writeFile(new URL('BarToo-watchfaces-2x.png',output),Buffer.from(sheet.split(',')[1],'base64'))
    report.preview='wireframe-faces/BarToo-watchfaces-2x.png'
  } finally {await h.context.close()}
}

try {
  if(process.argv[2]) {
    base=new URL(process.argv[2])
    assert(['http:', 'https:'].includes(base.protocol) && ['127.0.0.1','localhost','[::1]'].includes(base.hostname), '使用本机预览网址')
    report.target='existing-local-preview'
  } else {
    // Keep ongoing Vite hot reloads in the designers' workspace out of gesture and first-run sequences.
    buildDir=await mkdtemp(join(tmpdir(),'bartoo-finger-build-'))
    const config={root:project,logLevel:'silent',build:{outDir:buildDir,emptyOutDir:false}}
    await build(config)
    server=await preview({...config,preview:{host:'127.0.0.1',port:0,open:false}})
    base=new URL('http://127.0.0.1:'+server.httpServer.address().port+'/')
    report.target='isolated-production-build'
  }
  const specResponse=await fetch(new URL('spec/features.json',base))
  assert.ok(specResponse.ok)
  spec=await specResponse.json();overlays=spec.behavior.wireframeLayout;report.version=spec.version
  try {browser=await chromium.launch({headless:true})} catch {browser=await chromium.launch({headless:true,channel:'chrome'})}
  await gestures(1280,1)
  await gestures(390,2)
  await gestures(320,1.25)
  await languages()
  await faces()
  assert.deepEqual(report.errors,[])
  report.status='pass'
  console.log('PASS · '+report.matrix.length+' 个屏幕/倍率/视口组合，19 种语言独立首启与刷新，6 款表盘像素摘要各异。')
} catch(error) {
  report.status='fail';report.failure=error.message;throw error
} finally {
  report.finished=new Date().toISOString()
  await browser?.close()
  await server?.close()
  if(buildDir) {
    assert.equal(dirname(resolve(buildDir)),resolve(tmpdir()))
    assert.ok(basename(buildDir).startsWith('bartoo-finger-build-'))
    await rm(buildDir,{recursive:true,force:true})
  }
  const folder=new URL('../.bartoo/qa/',import.meta.url)
  await mkdir(folder,{recursive:true})
  await writeFile(new URL('finger-paths.json',folder),JSON.stringify(report,null,2)+'\n')
}
