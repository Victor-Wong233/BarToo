import { ui, translateShell, installUiLanguage } from './shell-i18n.js'
import './mobile.css'
import { lcdViewportMarkup } from './device/lcd-preview.js'

const host = document.querySelector('#mobile-device')
const layoutRoot = document.documentElement
document.title = 'BarToo · ' + ui('mobile')
translateShell()
const uiFontKey = 'bartoo.mobile.ui-font.v1'
try {
  if (localStorage.getItem(uiFontKey) === 'pixel') layoutRoot.dataset.mobileUiFont = 'pixel'
} catch {}

function displayControls() {
  return `
    <div class="bt-preview-tools mobile-tools">
      <label><span data-ui="phone"></span><select data-mobile-display></select></label>
      <label><span data-ui="scale"></span><select data-lcd-mode>
        <option value="physical" data-ui="physical"></option>
        ${[1, 2, 3, 4, 5, 6].map(n => '<option value="'+n+'">'+n+'×</option>').join('')}
      </select></label>
      <label><span data-ui="font"></span><select data-mobile-ui-font>
        <option value="system" data-ui="systemFont"></option>
        <option value="pixel">BarToo Pixel</option>
      </select></label>
      <p class="mobile-match-notice" data-mobile-match-notice hidden></p>
      <div class="mobile-size"><span data-lcd-size></span><button type="button" data-lcd-calibrate data-ui="calibrate"></button></div>
    </div>`
}

function calibrationPanel() {
  return `<section id="mobile-ruler-panel" class="bt-calibration mobile-ruler-panel" data-lcd-calibration hidden data-ui-aria="calibrate">
      <h2><span data-ui="calibrate"></span> <span data-calibration-model></span></h2>
      <p><span data-ui="align"></span> (0–<span data-ruler-reference-text>50 mm</span>)</p>
      <div class="bt-ruler-scroll"><div class="bt-ruler" data-lcd-ruler aria-label="50 mm"><span>0</span><span data-ruler-end>50 mm</span></div></div>
      <div class="bt-calibration-actions">
        <button type="button" data-ruler-step="-1" data-ui-title="shorter">− <span data-ui="shorter"></span></button>
        <input type="range" data-lcd-adjust min="24" step="1" data-ui-aria="ruler">
        <button type="button" data-ruler-step="1" data-ui-title="longer">＋ <span data-ui="longer"></span></button>
        <label><span data-ui="pixels"></span> / 50 mm <input data-lcd-length type="number" inputmode="numeric" step="1" min="24" max="4096" required></label>
        <p data-calibration-zoom hidden role="status" data-ui="zoom"></p>
        <div class="mobile-cal-actions">
          <button type="button" data-lcd-save data-ui="save"></button><button type="button" data-lcd-cancel data-ui="@取消"></button><button type="button" data-lcd-reset data-ui="reset"></button>
        </div>
      </div>
    </section>`
}

function mobileDial(id, action, name, label, key, icon) {
  const hold = action === 'volumePress' ? ' data-hold="powerHold"' : ''
  return `<button type="button" class="mobile-dial" data-knob="${id}" data-act="${action}"${hold}
      data-ui-aria-prefix="${name}" data-ui-aria="${key}" data-ui-title="dialHint">
    <span class="mobile-dial-label"><span>${icon(id==='volume'?'mute':action)}${name}</span><span data-dial-label="${id}" data-ui="@${label}"></span></span>
    <i class="mobile-metal" aria-hidden="true"><i></i></i>
    <output data-val="${id}" data-ui-aria="@${label}"></output>
  </button>`
}

async function start() {
  const specUrl = new URL('../spec/features.json', document.baseURI)
  const [response, device] = await Promise.all([
    fetch(specUrl, {cache:'no-cache'}), import('./device/index.js')
  ])
  if (!response.ok) throw new Error('HTTP '+response.status)
  const spec = await response.json()
  installUiLanguage(spec)
  const updateTitle = () => { document.title = 'BarToo · '+ui('mobile') }
  updateTitle()
  window.addEventListener('bartoo:ui-language',updateTitle)
  const { mountDevice, hardwareButton, hardwareIcon, environmentControls, frontKeys } = device
  const mobileLayout = rules => `
    <section class="bt-device mobile-device" data-testid="device" data-ui-aria="mobile">
      <header class="mobile-header">
        <img src="../mark.svg" alt="" width="32" height="32">
        <h1>BarToo <span data-ui="mobile"></span></h1>
        <span class="bt-device-state"></span>
        <button type="button" class="mobile-ruler-entry" data-mobile-calibration-entry aria-controls="mobile-ruler-panel" aria-expanded="false" data-ui="calibrate"></button>
      </header>
      <div class="mobile-panels">
        ${calibrationPanel()}
        <section class="mobile-screen-panel" data-ui-aria="screen">
          <header class="mobile-heading"><h2 data-ui="screen"></h2><span data-screen-geometry></span></header>
          <p class="bt-module-notice" hidden></p>
          <div class="bt-touch-lab mobile-screen-stage">${lcdViewportMarkup}</div>
          <p class="bt-hint" data-touch-hint></p>
        </section>
        <section class="mobile-hardware" data-ui-aria="hardware">
            <header class="mobile-heading"><h2 data-ui="hardware"></h2><div class="mobile-strip" aria-hidden="true"></div></header>
            <div class="mobile-dials">
              ${mobileDial('volume','volumePress','VOL','音量','muteToggle',hardwareIcon)}
              ${mobileDial('light','lightPress','LIGHT','灯带亮度','lampToggle',hardwareIcon)}
            </div>
            <p class="mobile-help" data-ui="dialHint"></p>
            <div class="bt-buttons mobile-buttons">${frontKeys.map(key=>hardwareButton(key)).join('')}</div>
            <p class="mobile-help" data-power-hint></p>
        </section>
        <details class="mobile-display-settings" data-mobile-settings>
          <summary><span data-ui="@显示"></span> <span data-mobile-setting-summary></span></summary>
          ${displayControls()}
        </details>
        <details class="mobile-scenarios">
          <summary><span data-ui="scenario"></span> · <span data-ui="@音源"></span></summary>
          <div class="mobile-environment">${environmentControls()}</div>
          <div class="bt-telemetry"><span data-status-source></span><span data-status-media></span><span data-status-lamp></span></div>
        </details>
      </div>
    </section>`

  const simulator = mountDevice(host, {
    spec, renderLayout:mobileLayout, storageKey:'bartoo.device.profile.v1', lcdStorageKey:'bartoo.mobile.lcd.v1'
  })
  const listeners = new AbortController()
  const listenerOptions = {signal:listeners.signal}
  const uiFont = host.querySelector('select[data-mobile-ui-font]')
  uiFont.value = layoutRoot.dataset.mobileUiFont
  uiFont.addEventListener('change', () => {
    layoutRoot.dataset.mobileUiFont = uiFont.value
    try { localStorage.setItem(uiFontKey, uiFont.value) } catch {}
  }, listenerOptions)
  matchMedia('(orientation: portrait)').addEventListener('change', () => simulator.cancelGesture(), listenerOptions)
  host.addEventListener('contextmenu', event => {
    if (event.target.closest('[data-touch],[data-knob],[data-hold]')) event.preventDefault()
  })
  window.addEventListener('pagehide', event => {
    if (!event.persisted) {
      listeners.abort()
      simulator.destroy()
    }
  })
}

start().catch(error => {
  console.error(error)
  translateShell()
  host.textContent = ui('zoomFail')
  host.setAttribute('role','alert')
})
