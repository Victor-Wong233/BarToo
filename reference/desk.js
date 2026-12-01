const drawer = document.querySelector('#references')
const toggle = document.querySelector('#drawer-toggle')
const content = document.querySelector('#reference-content')
const frame = document.querySelector('iframe')
const sheets = [...document.querySelectorAll('figure')]
const storageKey = 'bartoo.referenceDesk.open'
const texts = {
  en:['Reference diagrams','Controls','Screen feedback','Front panel controls','Touch and screen feedback','Actual size','Fit to width','BarToo simulator'],
  'zh-Hans':['操作参考图','实体控件','屏幕反馈','按键与旋钮','触屏操作与设备反馈','原始尺寸','适应宽度','BarToo 模拟器']
}
function render() {
  let lang
  try {lang = localStorage.getItem('bartoo.ui.locale.v1')} catch {}
  const locale = Object.hasOwn(texts,lang) ? lang : 'en'
  const t = texts[locale]
  document.documentElement.lang = locale
  document.title = 'BarToo · ' + t[0]
  frame.title = t[7]
  toggle.textContent = t[0]
  drawer.setAttribute('aria-label',t[0])
  sheets.forEach((sheet,i)=>{
    document.querySelector('[data-jump="'+sheet.id+'"]').textContent=t[i+1]
    sheet.querySelector('b').textContent=t[i+3]
    const img=sheet.querySelector('img')
    img.alt=t[i+3]
    const source = new URL((i?'interactions':'controls')+(locale==='zh-Hans'?'.zh-Hans':'')+'.svg',document.baseURI).href
    if(img.src!==source)img.src=source
    sheet.querySelector('.toggle').textContent=t[sheet.classList.contains('expanded')?6:5]
  })
}
function openWorkspace(){
  const hash=location.hash.slice(1)
  frame.src='../#'+(/^(device|map|wireframe|checks)(\/[a-zA-Z0-9._-]+){0,2}$/.test(hash)?hash:'device')
}
function setOpen(open) {
  drawer.classList.toggle('open',open)
  content.hidden=!open
  toggle.setAttribute('aria-expanded',String(open))
  try {sessionStorage.setItem(storageKey,String(open))} catch {}
}
toggle.onclick=()=>setOpen(content.hidden)
drawer.addEventListener('keydown',event=>{if(event.key==='Escape'){setOpen(false);toggle.focus()}})
document.querySelectorAll('[data-jump]').forEach(button=>button.onclick=()=>document.getElementById(button.dataset.jump).scrollIntoView({block:'start'}))
for(const sheet of sheets){
  const button=sheet.querySelector('.toggle')
  function zoom(){button.setAttribute('aria-pressed',String(sheet.classList.toggle('expanded')));render()}
  button.onclick=zoom;sheet.querySelector('img').onclick=zoom
}
try {setOpen(sessionStorage.getItem(storageKey)==='true')} catch {setOpen(false)}
window.addEventListener('storage',render)
window.addEventListener('hashchange',openWorkspace)
openWorkspace()
render()
