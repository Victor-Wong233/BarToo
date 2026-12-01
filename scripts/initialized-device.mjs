// Legacy regression scenarios start with a configured Chinese-language unit.
// First-boot checks use a separate clean browser context.
export function useInitializedDevice(pageOrContext) {
  return pageOrContext.addInitScript(() => {
    if(!localStorage.getItem('bartoo.ui.locale.v1'))localStorage.setItem('bartoo.ui.locale.v1','zh-Hans')
    const key='bartoo.device.profile.v1'
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({setupComplete:true,locale:'zh-Hans',faceId:'digital'}))
  })
}

export function useChineseUi(pageOrContext) {
  return pageOrContext.addInitScript(() => {
    if (!localStorage.getItem('bartoo.ui.locale.v1')) localStorage.setItem('bartoo.ui.locale.v1', 'zh-Hans')
  })
}
