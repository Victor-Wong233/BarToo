import {getUiLocale,word} from '../shell-i18n.js'
import {categories,customLimit,replacePixelList} from './pixel-library.js'
import {pixelCopy} from './pixel-copy.js'
import {decodePixelFile} from './pixel-import.js'
import {analyzePixelAudio} from './pixel-audio.js'
import './pixel-studio.css'

// The simulator stands in for the phone app. Store only local artwork, never
// save audio, and never put bitmap data in the device profile or wireframe.
function groupsStore(write) {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('bartoo.pixels.v1',1)
    request.onupgradeneeded=()=>request.result.createObjectStore('groups')
    request.onerror=()=>reject(request.error)
    request.onsuccess=()=>{
      const db=request.result, tx=db.transaction('groups',write?'readwrite':'readonly')
      const table=tx.objectStore('groups')
      const reads=write?[]:[2,3,4].map(id=>table.get(id))
      if(write)for(const [id,items] of write)table.put(items,id)
      tx.oncomplete=()=>{db.close();resolve(reads.map(q=>q.result))}
      tx.onabort=()=>{db.close();reject(tx.error)}
    }
  })
}
function button(label,run){
  const b=document.createElement('button')
  b.type='button';b.textContent=label;b.onclick=run
  return b
}
export function mountPixelStudio(host,model,render,signal) {
  const launcher=host.querySelector('[data-pixel-studio]')
  if(!launcher)return null
  let revision=0, spectrum=null, fileName='', elapsed=0, previous=0
  const loading=groupsStore().then(lists=>{
    if(signal.aborted || revision)return
    lists.forEach((list,i)=>{
      if(list && !model.state.pixelLists[i+2].length)replacePixelList(model.state,i+2,list)
    })
    render()
  }).catch(()=>{}) // Private browsing can disable persistence.
  const dialog=document.createElement('dialog')
  dialog.className='pixel-studio'
  dialog.setAttribute('aria-labelledby','pixel-studio-title')
  document.body.append(dialog)
  signal.addEventListener('abort',()=>dialog.remove(),{once:true})
  launcher.addEventListener('click',async()=>{
    await loading
    if(signal.aborted || dialog.open)return
    const copy=pixelCopy(getUiLocale())
    let current=model.state.category>=2?model.state.category:2
    const drafts=model.state.pixelLists.map(items=>items.slice())
    const changed=new Set()
    let audio=spectrum, name=fileName
    dialog.innerHTML='<header><h2 id="pixel-studio-title"></h2><output></output></header>'+
      '<div class="px-groups"></div><div class="px-grid"></div>'+
      '<input type="file" data-px-file multiple accept="image/png,image/gif,image/webp" hidden>'+
      '<p class="px-formats">PNG · GIF · WebP　16 / 32 / 64 / 128 px</p>'+
      '<div class="px-audio"><input type="file" accept="audio/*" hidden data-px-audio></div>'+
      '<p class="px-status" role="status"></p><footer></footer>'
    const find=q=>dialog.querySelector(q)
    const file=find('[data-px-file]'), music=find('[data-px-audio]'), grid=find('.px-grid'), status=find('.px-status')
    find('h2').textContent=word('像素设置')
    const tabs=[2,3,4].map(id=>button(word(categories[id]),()=>{current=id;draw()}))
    find('.px-groups').append(...tabs)
    const cancel=button(word('取消'),()=>dialog.close())
    const save=button(copy.save,async()=>{
      busy(copy.loading)
      try{
        if(changed.size)await groupsStore([...changed].map(id=>[id,drafts[id]]))
        if(signal.aborted)return
        for(const id of changed)replacePixelList(model.state,id,drafts[id])
        if(audio!==spectrum){spectrum=audio;fileName=name;previous=model.state.now;elapsed=0}
        render()
        dialog.close()
      }catch{busy('',copy.storage)}
    })
    save.dataset.pxSave=''
    find('footer').append(cancel,save)
    const selectMusic=button('',()=>music.click()), clearMusic=button('×',()=>{name='';audio=null;draw()})
    clearMusic.setAttribute('aria-label',copy.reset)
    clearMusic.title=copy.reset
    const hint=document.createElement('p')
    hint.textContent=copy.audioHint
    find('.px-audio').append(selectMusic,clearMusic,hint)
    function busy(message,error=''){
      dialog.setAttribute('aria-busy',String(Boolean(message)))
      for(const b of dialog.querySelectorAll('button'))b.disabled=Boolean(message)
      status.textContent=message||error||copy.offline
      status.classList.toggle('px-error',Boolean(error))
    }
    function draw(){
      const list=drafts[current]
      find('output').textContent=list.length+' / '+customLimit
      tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(current===i+2)))
      grid.replaceChildren()
      for(let i=0;i<customLimit;i++){
        const item=list[i]
        if(item){
          const cell=document.createElement('div'), image=new Image()
          image.src=item.frames[0]; image.alt=item.name
          const remove=button('×',()=>{list.splice(i,1);changed.add(current);draw()})
          remove.setAttribute('aria-label',word('删除')+' '+item.name)
          cell.append(image,remove);grid.append(cell)
        }else if(i===list.length){
          const add=button('+',()=>file.click())
          add.setAttribute('aria-label',word('选择作品'));add.dataset.pxAdd=''
          grid.append(add)
        }else{
          const box=document.createElement('span')
          box.textContent=String(i+1).padStart(2,'0')
          grid.append(box)
        }
      }
      selectMusic.textContent='♫  '+word('音乐EQ')+' · '+(name||'+')
      clearMusic.hidden=!audio
      busy('')
    }
    file.onchange=async()=>{
      const selected=Array.from(file.files), list=drafts[current]
      file.value=''
      if(selected.length+list.length>customLimit)return busy('',copy.capacity)
      busy(copy.loading)
      try{
        const items=[]
        for(const f of selected)items.push(await decodePixelFile(f))
        list.push(...items);changed.add(current);draw()
      }catch(error){busy('',error.code==='animation-unavailable'?copy.unsupported:copy.invalid)}
    }
    music.onchange=async()=>{
      const track=music.files[0];music.value=''
      if(!track)return
      busy(copy.analyzing)
      try{audio=await analyzePixelAudio(track);name=track.name;draw()}
      catch{busy('',copy.audioError)}
    }
    dialog.oncancel=e=>{if(dialog.getAttribute('aria-busy')==='true')e.preventDefault()}
    dialog.onclose=()=>dialog.replaceChildren()
    draw()
    dialog.showModal()
  },{signal})
  return {
    reset(){
      revision++;spectrum=null;fileName=''
      groupsStore([[2,[]],[3,[]],[4,[]]]).catch(()=>{})
    },
    frame(s){
      launcher.disabled=!s.setupComplete
      if(!spectrum)return s
      if(s.playing)elapsed+=Math.max(0,s.now-previous)
      previous=s.now
      if(s.module!=='pixel'||s.category!==1||s.pixelSpectrum)return s
      return {...s,pixelSpectrum:spectrum[Math.floor(elapsed/100)%spectrum.length]}
    }
  }
}
