import { ui, getUiLocale, translateShell } from '../shell-i18n.js'
import { createLcdRaster } from './lcd-raster.js'

const factors = ['1', '2', '3', '4']
const rulerMm = 50
const validLength = value => Number.isSafeInteger(value) && value >= 24 && value <= 4096

export const lcdToolsMarkup = `
  <div class="bt-preview-tools">
    <label><span data-ui="scale"></span> <select data-lcd-mode>
      ${factors.map(n => '<option value="' + n + '">' + n + '×</option>').join('')}
      <option value="physical" data-ui="physical"></option>
    </select></label>
    <span data-lcd-size></span>
    <button type="button" data-lcd-calibrate data-ui="calibrate" hidden></button>
  </div>
  <div class="bt-calibration" data-lcd-calibration hidden>
    <p><span data-ui="align"></span> (50 mm)</p>
    <div class="bt-ruler-scroll"><div class="bt-ruler" data-lcd-ruler aria-hidden="true"><span>50 mm</span></div></div>
    <div class="bt-calibration-actions">
      <input type="range" data-lcd-adjust min="24" step="1" data-ui-aria="ruler">
      <label><span data-ui="ruler"></span> <input data-lcd-length type="number" step="1" min="24" max="4096" required> <span data-ui="pixels"></span></label>
      <button type="button" data-lcd-save data-ui="save"></button>
      <button type="button" data-lcd-cancel data-ui="@取消"></button>
    </div>
  </div>`

export const lcdViewportMarkup = `
  <div class="bt-zoom">
    <div class="bt-lcd-scroll" data-lcd-scroll tabindex="0" role="region" data-ui-aria="screen">
      <div class="bt-lcd-tray"><div class="bt-lcd-origin">
        <div class="bt-lcd" data-touch="zoom" data-testid="device-screen" tabindex="0" role="application" data-ui-aria="screen">
          <canvas aria-hidden="true"></canvas><div class="bt-lcd-hit"></div>
        </div>
      </div></div>
    </div>
    <div class="bt-lcd-caption"></div>
  </div>`

function loadPreferences(storageKey) {
  try { return JSON.parse(localStorage.getItem(storageKey)) || {} } catch { return {} }
}

function matchIphoneDisplay(displays) {
  const ratio = window.devicePixelRatio
  if (!/\biPhone\b/i.test(navigator.userAgent) || ratio !== 3) return
  // screen dimensions are not affected by Safari's address bar or the page's scroll position.
  const {width, height} = window.screen
  const shortSide = Math.round(Math.min(width, height) * ratio)
  const longSide = Math.round(Math.max(width, height) * ratio)
  return displays.find(item => item.widthPx === shortSide && item.heightPx === longSide)
}

export function mountLcdPreview(host, screen, signal, storageKey = 'bartoo.lcd-preview.v1', mobileDisplays = []) {
  const find = selector => host.querySelector(selector)
  const select = find('[data-lcd-mode]')
  const panel = find('[data-lcd-calibration]')
  const input = find('[data-lcd-length]')
  const slider = find('[data-lcd-adjust]')
  const calibrate = find('[data-lcd-calibrate]')
  const mobileEntry = find('[data-mobile-calibration-entry]')
  const zoomNotice = find('[data-calibration-zoom]')
  const save = find('[data-lcd-save]')
  const origin = find('.bt-lcd-origin')
  const canvas = find('[data-touch="zoom"] canvas')
  const ruler = find('[data-lcd-ruler]')
  const rulerViewport = mobileEntry && ruler.parentElement
  const readout = find('[data-lcd-size]')
  const phoneSelect = find('[data-mobile-display]')
  const reset = find('[data-lcd-reset]')
  const availableFactors = Array.from(select.options, item => item.value).filter(value => value !== 'physical')
  const raster = createLcdRaster(canvas, screen)
  const diagonalPixels = Math.hypot(screen.width, screen.height)
  const pitch = screen.diagonalInches * 25.4 / diagonalPixels
  const physicalAvailable = Number.isFinite(pitch) && pitch > 0
  const saved = loadPreferences(storageKey)
  const displays = phoneSelect ? mobileDisplays.filter(item => item && Number.isFinite(item.ppi) && item.ppi > 0) : []
  const calibrations = Object.fromEntries(displays.filter(item => validLength(saved.calibrations?.[item.id]))
    .map(item => [item.id, saved.calibrations[item.id]]))
  const previousDisplay = displays.find(item => item.id === saved.displayId)
  // The first mobile version saved its default iPhone X even when only the zoom changed.
  const legacyChoice = !Object.hasOwn(saved, 'displayPreference') && previousDisplay &&
    (previousDisplay.id !== 'iphone-x' || Object.hasOwn(calibrations, previousDisplay.id))
  let preference = 'default'
  if (previousDisplay && (saved.displayPreference === 'manual' || legacyChoice)) preference = 'manual'
  else if (previousDisplay && saved.displayPreference === 'auto') preference = 'auto'
  let display = preference === 'default' ? displays[0] : previousDisplay
  let lastManual = preference === 'manual' ? display : displays.find(item => item.id === saved.lastManualId)
  if (phoneSelect) {
    phoneSelect.replaceChildren(...displays.map(item => new Option(item.title, item.id)))
    if (display) phoneSelect.value = display.id
  }
  let length = display ? calibrations[display.id] ?? null : validLength(saved.length) ? saved.length : null
  const canUsePhysical = physicalAvailable && (length || display)
  let storedMode = availableFactors.includes(saved.mode) || (saved.mode === 'physical' && canUsePhysical)
    ? saved.mode : display && physicalAvailable ? 'physical' : '2'
  let draft = null
  let sliderMax = 0
  let calibrationTrigger
  let frame = 0

  select.value = storedMode
  select.querySelector('[value="physical"]').disabled = !physicalAvailable
  const dpr = () => window.devicePixelRatio || 1
  const effectiveLength = () => length ?? (display ? rulerMm * display.ppi / 25.4 : null)
  function persist() {
    const preferences = display ?
      {mode: storedMode, displayId: display.id, displayPreference: preference, lastManualId: lastManual?.id, calibrations} :
      {mode: storedMode, length}
    try { localStorage.setItem(storageKey, JSON.stringify(preferences)) } catch {}
  }
  if (display && saved.displayId && !Object.hasOwn(saved, 'displayPreference')) persist()

  // Layout can put an otherwise exact bitmap between two monitor pixels.
  // Measure its unshifted origin so repeated alignment never accumulates error.
  function align() {
    frame = 0
    const ratio = dpr()
    const rect = origin.getBoundingClientRect()
    const offset = value => Math.round(value * ratio) / ratio - value
    origin.style.setProperty('--bt-align-x', offset(rect.left) + 'px')
    origin.style.setProperty('--bt-align-y', offset(rect.top) + 'px')
  }
  function queueAlign() {
    if (!frame) frame = requestAnimationFrame(align)
  }
  function sizeRuler() {
    if (draft === null) return
    const fullWidth = draft / dpr()
    let reference = rulerMm
    if (rulerViewport) {
      const style = getComputedStyle(rulerViewport)
      const available = rulerViewport.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - 1
      // Only the physical reference span changes. The input, slider, stored
      // value and LCD all use the same device pixels per 50 mm.
      reference = [rulerMm, 25, 10, 5, 2, 1].find(mm => fullWidth * mm / rulerMm <= available) ?? 1
      if (ruler.dataset.referenceMm !== String(reference)) {
        ruler.dataset.referenceMm = String(reference)
        ruler.setAttribute('aria-label', ui('ruler') + ' · ' + reference + ' mm')
        find('[data-ruler-end]').textContent = reference + ' mm'
        find('[data-ruler-reference-text]').textContent = reference + (getUiLocale() === 'zh-Hans' ? ' 毫米' : ' mm')
      }
    }
    ruler.style.width = fullWidth * reference / rulerMm + 'px'
  }
  const millimeters = value => value.toLocaleString(getUiLocale(), {minimumFractionDigits:2, maximumFractionDigits:2})
  function updateSize() {
    const ratio = dpr()
    const physical = select.value === 'physical'
    const factor = physical ? pitch * (draft ?? effectiveLength()) / rulerMm : Number(select.value)
    const width = Math.max(1, Math.round(screen.width * factor))
    const height = Math.max(1, Math.round(screen.height * factor))
    host.style.setProperty('--bt-lcd-width', width / ratio + 'px')
    host.style.setProperty('--bt-lcd-height', height / ratio + 'px')
    if (phoneSelect) {
      // Mobile compositors may round a fractional CSS box before rasterizing
      // it. Pad the backing surface to whole CSS pixels, leaving the spare
      // right/bottom edge transparent. E.g. 4× / DPR 3 draws 640 ×
      // 512 into 642 × 513 without ever resampling the active pixels.
      const surfaceWidth = Math.ceil(width / ratio)
      const surfaceHeight = Math.ceil(height / ratio)
      canvas.style.width = surfaceWidth + 'px'
      canvas.style.height = surfaceHeight + 'px'
      raster.setOutputSize(width, height, Math.round(surfaceWidth * ratio), Math.round(surfaceHeight * ratio))
    } else {
      raster.setOutputSize(width, height)
    }
    panel.hidden = draft === null
    mobileEntry?.setAttribute('aria-expanded', String(draft !== null))
    calibrate.hidden = !physical || draft !== null
    if (draft !== null) {
      sizeRuler()
      // Once a typed value extends the range, keep that scale for the drag.
      sliderMax = Math.min(4096, Math.max(sliderMax, Math.ceil(rulerMm * 96 / 25.4 * ratio * 2.5), draft))
      slider.max = sliderMax
      slider.value = draft
      if (mobileEntry) {
        find('[data-calibration-model]').textContent = display.title
        updateSaveButton()
      }
    }
    const physicalNote = draft !== null ? ' · '+ui('calibrating') : display ? ' · '+ui(length === null?'estimated':'calibrated') : ''
    readout.textContent = physical
      ? millimeters(screen.width * pitch) + ' × ' + millimeters(screen.height * pitch) + ' mm' + physicalNote
      : width + ' × ' + height + ' ' + ui('pixels')
    const summary = find('[data-mobile-setting-summary]')
    if (summary && display) {
      const sizeLabel = physical ? ui(draft !== null ? 'calibrating' : length === null ? 'estimated' : 'calibrated') :
        select.selectedOptions[0].textContent
      summary.textContent = display.title + ' · ' + sizeLabel
    }
    queueAlign()
  }
  function updateSaveButton() {
    const zoomed = mobileEntry && Math.abs((window.visualViewport?.scale ?? 1) - 1) > 0.01
    if (zoomNotice) zoomNotice.hidden = !zoomed
    save.disabled = !!zoomed || !validLength(input.valueAsNumber)
  }
  function startCalibration(trigger) {
    // CSS reference inches give a starting line only. The saved measurement is in device pixels.
    calibrationTrigger = trigger
    select.value = 'physical'
    sliderMax = 0
    draft = Math.round(effectiveLength() ?? (rulerMm * 96 / 25.4 * dpr()))
    input.value = draft
    save.disabled = false
    updateSize()
    if (mobileEntry) {
      slider.focus({preventScroll:true})
      panel.scrollIntoView({block:'nearest', inline:'nearest'})
    }
  }
  function finishCalibration() {
    draft = null
    select.value = storedMode
    updateSize()
    const target = mobileEntry && calibrationTrigger?.getClientRects().length ? calibrationTrigger :
      mobileEntry ?? select
    target.focus({preventScroll:true})
    if (mobileEntry) target.scrollIntoView({block:'nearest', inline:'nearest'})
  }

  select.addEventListener('change', () => {
    if (select.value === 'physical' && effectiveLength() === null) return startCalibration(select)
    draft = null
    storedMode = select.value
    persist()
    updateSize()
  }, {signal})
  calibrate.addEventListener('click', () => {
    startCalibration(calibrate)
    if (!phoneSelect) input.focus({preventScroll:true})
  }, {signal})
  mobileEntry?.addEventListener('click', () => {
    if (draft !== null) finishCalibration()
    else startCalibration(mobileEntry)
  }, {signal})
  if (mobileEntry) {
    window.visualViewport?.addEventListener('resize', updateSaveButton, {signal})
    for (const button of panel.querySelectorAll('[data-ruler-step]')) {
      button.addEventListener('click', () => {
        draft = Math.max(24, Math.min(4096, draft + Number(button.dataset.rulerStep)))
        input.value = draft
        updateSize()
      }, {signal})
    }
  }
  input.addEventListener('input', () => {
    const next = input.valueAsNumber
    updateSaveButton()
    if (!validLength(next)) return
    draft = next
    updateSize()
  }, {signal})
  slider.addEventListener('input', () => {
    draft = slider.valueAsNumber
    input.value = draft
    save.disabled = false
    updateSize()
  }, {signal})
  save.addEventListener('click', () => {
    updateSaveButton()
    if (save.disabled) return
    length = input.valueAsNumber
    if (display) calibrations[display.id] = length
    storedMode = 'physical'
    persist()
    finishCalibration()
  }, {signal})
  find('[data-lcd-cancel]').addEventListener('click', finishCalibration, {signal})
  function chooseDisplay(selected, source, match = '') {
    display = selected
    phoneSelect.value = selected.id
    preference = source
    if (source === 'manual') lastManual = selected
    const notice = find('[data-mobile-match-notice]')
    if (notice) {
      host.dataset.displayMatch = match
      notice.hidden = !match
      notice.textContent = ui(match === 'matched' ? 'match' : 'noMatch')
    }
    length = calibrations[display.id] ?? null
    draft = null
    storedMode = physicalAvailable ? 'physical' : '2'
    select.value = storedMode
    persist()
    updateSize()
  }
  if (phoneSelect) {
    phoneSelect.addEventListener('change', () => {
      chooseDisplay(displays.find(item => item.id === phoneSelect.value), 'manual')
    }, {signal})
    const url = new URL(window.location.href)
    const requested = displays.find(item => item.id === url.searchParams.get('model'))
    const auto = url.searchParams.get('auto') === '1'
    if (requested) {
      chooseDisplay(requested, 'manual')
      url.searchParams.delete('model')
    } else if (auto && displays.length) {
      const matched = matchIphoneDisplay(displays)
      if (matched) chooseDisplay(matched, 'auto', 'matched')
      else chooseDisplay(lastManual ?? displays[0], lastManual ? 'manual' : 'default', 'fallback')
    }
    if (auto) url.searchParams.delete('auto')
    if (requested || auto) {
      history.replaceState(history.state, '', url.href)
    }
  }
  reset?.addEventListener('click', () => {
    if (!display) return
    delete calibrations[display.id]
    length = null
    draft = null
    storedMode = 'physical'
    select.value = storedMode
    persist()
    finishCalibration()
  }, {signal})

  // A resolution media query only fires when leaving its current DPR.
  function watchResolution() {
    const resolutionQuery = matchMedia('(resolution: ' + dpr() + 'dppx)')
    resolutionQuery.addEventListener('change', watchResolution, {once:true, signal})
    updateSize()
  }
  window.addEventListener('bartoo:ui-language', () => {
    translateShell(host)
    if (mobileEntry) {
      delete ruler.dataset.referenceMm
      const notice = find('[data-mobile-match-notice]')
      if (notice && !notice.hidden) notice.textContent = ui(host.dataset.displayMatch === 'matched' ? 'match' : 'noMatch')
    }
    updateSize()
  }, {signal})
  watchResolution()
  window.addEventListener('resize', queueAlign, {signal})
  window.addEventListener('scroll', queueAlign, {capture:true, passive:true, signal})
  const observer = new ResizeObserver(() => {
    if (rulerViewport) sizeRuler()
    queueAlign()
  })
  if (rulerViewport) observer.observe(rulerViewport)
  observer.observe(find('.bt-touch-lab'))
  observer.observe(find('.bt-lcd-scroll'))
  signal.addEventListener('abort', () => {
    observer.disconnect()
    cancelAnimationFrame(frame)
    raster.destroy()
  }, {once:true})
  return raster
}
