import { dt } from './developer-i18n.js'
// Positions are in viewport pixels. The stage and all of its branches share one transform.
export function createMapViewport({ viewport, stage, zoomValue, smaller, larger, fit, currentNode }) {
  const maxZoom = 3
  const minZoom = .02
  const pointers = new Map()
  let x = 0, y = 0, zoom = 1
  let size = null
  let dragged = false
  let spaceDown = false
  let usedSpace = false
  let pinch = null
  let pendingFrame

  function paint() {
    stage.style.transform = `translate(${x}px, ${y}px) scale(${zoom})`
    const percent = Math.max(1, Math.round(zoom * 100)) + '%'
    if (zoomValue.textContent !== percent) zoomValue.textContent = percent
    const label = dt('当前 ', 'Current zoom ') + percent + dt('，恢复 100%', ', reset to 100%')
    if (zoomValue.getAttribute('aria-label') !== label) zoomValue.setAttribute('aria-label', label)
    smaller.disabled = zoom <= minZoom
    larger.disabled = zoom >= maxZoom
    viewport.style.backgroundPosition = `${x}px ${y}px`
  }

  function move(dx, dy) {
    x += dx
    y += dy
    paint()
  }

  function point(event) {
    const box = viewport.getBoundingClientRect()
    return { x: event.clientX - box.left, y: event.clientY - box.top }
  }

  function center() {
    return { x: viewport.clientWidth / 2, y: viewport.clientHeight / 2 }
  }

  function scaleBetween(before, after, next) {
    const scale = Math.max(minZoom, Math.min(maxZoom, next))
    x = after.x - (before.x - x) * scale / zoom
    y = after.y - (before.y - y) * scale / zoom
    zoom = scale
    paint()
  }

  function scaleAt(anchor, next) { scaleBetween(anchor, anchor, next) }

  function frameView(callback) {
    const width = viewport.clientWidth, height = viewport.clientHeight
    if (!width || !height) {
      pendingFrame = callback
      return
    }
    pendingFrame = null
    size = { width, height }
    callback()
  }

  function fitAll() {
    frameView(() => {
      const width = stage.offsetWidth, height = stage.offsetHeight
      const padding = 18
      if (!width || !height) return
      const scale = Math.min(1, (size.width - padding * 2) / width, (size.height - padding * 2) / height)
      zoom = Math.max(.001, scale)
      x = (size.width - width * zoom) / 2
      y = (size.height - height * zoom) / 2
      paint()
    })
  }

  function restore() {
    frameView(() => {
      const node = currentNode()
      const anchor = center()
      if (node && node.getClientRects().length) {
        const box = node.getBoundingClientRect(), frame = viewport.getBoundingClientRect()
        const middle = { x: box.left - frame.left + box.width / 2, y: box.top - frame.top + box.height / 2 }
        scaleBetween(middle, anchor, 1)
      } else scaleAt(anchor, 1)
    })
  }

  function shiftIntoFrame(near, far, length, inset = 18) {
    return near < inset ? inset - near : Math.min(0, length - inset - far)
  }

  function show(node) {
    frameView(() => {
      if (!node.getClientRects().length) return
      const frame = viewport.getBoundingClientRect()
      const box = node.getBoundingClientRect()
      const inset = 18
      const maxVisibleZoom = Math.min((size.width - 2 * inset) * zoom / box.width,
        (size.height - 2 * inset) * zoom / box.height)
      if (zoom < .8 || zoom > maxVisibleZoom) {
        const middle = { x: box.left - frame.left + box.width / 2, y: box.top - frame.top + box.height / 2 }
        scaleBetween(middle, center(), Math.min(1, maxVisibleZoom))
        return
      }
      move(shiftIntoFrame(box.left - frame.left, box.right - frame.left, size.width),
        shiftIntoFrame(box.top - frame.top, box.bottom - frame.top, size.height))
    })
  }

  function showNewBranch(parent, children) {
    const frame = viewport.getBoundingClientRect()
    const childBoxes = children.map(button => button.getBoundingClientRect())
    if (!childBoxes.length || childBoxes.some(box =>
      box.right > frame.left && box.left < frame.right && box.bottom > frame.top && box.top < frame.bottom)) return
    const parentBox = parent.getBoundingClientRect(), child = childBoxes[0]
    // Keep both nodes on each axis where they fit. Otherwise prioritize the newly opened child.
    const shift = (p1, p2, c1, c2, length) => {
      const near = Math.min(p1, c1), far = Math.max(p2, c2)
      return far - near <= length - 36 ? shiftIntoFrame(near, far, length) : shiftIntoFrame(c1, c2, length)
    }
    move(shift(parentBox.left - frame.left, parentBox.right - frame.left, child.left - frame.left, child.right - frame.left, frame.width),
      shift(parentBox.top - frame.top, parentBox.bottom - frame.top, child.top - frame.top, child.bottom - frame.top, frame.height))
  }

  function holdPosition(node, update) {
    const before = node.getBoundingClientRect()
    update()
    const after = node.getBoundingClientRect()
    move((before.left + before.right - after.left - after.right) / 2,
      (before.top + before.bottom - after.top - after.bottom) / 2)
  }

  smaller.addEventListener('click', () => scaleAt(center(), zoom / 1.25))
  larger.addEventListener('click', () => scaleAt(center(), zoom * 1.25))
  zoomValue.addEventListener('click', restore)
  fit.addEventListener('click', fitAll)

  viewport.addEventListener('wheel', event => {
    if (!event.deltaY && !event.deltaX) return
    event.preventDefault()
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1
    if (event.shiftKey || !event.deltaY) move(-(event.deltaX || event.deltaY) * unit, 0)
    else {
      const amount = Math.max(-320, Math.min(320, event.deltaY * unit))
      scaleAt(point(event), zoom * Math.exp(-amount * (event.ctrlKey ? .008 : .002)))
    }
  }, { passive: false })

  function pinchState() {
    const [a, b] = [...pointers.values()].filter(p => p.type === 'touch')
    if (!a || !b) return null
    return { middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) }
  }

  function startDrag() {
    dragged = true
    if (spaceDown) usedSpace = true
    viewport.dataset.dragging = ''
  }

  viewport.addEventListener('pointerdown', event => {
    if (event.button !== 0 && event.button !== 1) return
    if (!pointers.size) dragged = false
    const pos = point(event)
    const node = event.target.closest('[data-op-node]')
    const target = node || viewport
    // Capturing on the original button preserves the native click after a stationary tap.
    target.setPointerCapture(event.pointerId)
    pointers.set(event.pointerId, { ...pos, origin: pos, type: event.pointerType })
    if (!node) viewport.focus({ preventScroll: true })
    if (event.button === 1 || spaceDown) {
      event.preventDefault()
      startDrag()
    }
    pinch = pinchState()
    if (pinch) startDrag()
  })

  viewport.addEventListener('pointermove', event => {
    const pointer = pointers.get(event.pointerId)
    if (!pointer) return
    const pos = point(event)
    let dx = pos.x - pointer.x, dy = pos.y - pointer.y
    Object.assign(pointer, pos)
    const nextPinch = pinchState()
    if (pinch && nextPinch) scaleBetween(pinch.middle, nextPinch.middle, zoom * nextPinch.distance / pinch.distance)
    else {
      if (!dragged) {
        dx = pos.x - pointer.origin.x
        dy = pos.y - pointer.origin.y
        if (Math.hypot(dx, dy) < 5) return
        startDrag()
      }
      move(dx, dy)
    }
    pinch = nextPinch
  })

  function release(event) {
    if (!pointers.delete(event.pointerId)) return
    pinch = pinchState()
    if (!pointers.size) delete viewport.dataset.dragging
  }
  viewport.addEventListener('pointerup', release)
  viewport.addEventListener('pointercancel', release)
  viewport.addEventListener('lostpointercapture', release)
  viewport.addEventListener('click', event => {
    if (dragged && event.detail) {
      event.preventDefault()
      event.stopImmediatePropagation()
    }
  }, true)
  viewport.addEventListener('auxclick', event => { if (event.button === 1) event.preventDefault() })

  const externalEvents = new AbortController()
  document.addEventListener('keydown', event => {
    if (event.code !== 'Space' || event.altKey || event.ctrlKey || event.metaKey || !viewport.getClientRects().length) return
    const focus = document.activeElement
    if (!viewport.contains(focus) && (focus !== document.body || !viewport.matches(':hover'))) return
    if (!spaceDown) usedSpace = false
    spaceDown = true
    viewport.dataset.spacePan = ''
    if (!focus?.closest('button')) event.preventDefault()
  }, {signal:externalEvents.signal})
  document.addEventListener('keyup', event => {
    if (event.code !== 'Space' || !spaceDown) return
    if (usedSpace) event.preventDefault()
    spaceDown = false
    delete viewport.dataset.spacePan
  }, {capture:true,signal:externalEvents.signal})
  window.addEventListener('blur', () => {
    pointers.clear()
    pinch = null
    spaceDown = false
    delete viewport.dataset.dragging
    delete viewport.dataset.spacePan
  }, {signal:externalEvents.signal})
  viewport.addEventListener('keydown', event => {
    if (event.target !== viewport || event.altKey || event.ctrlKey || event.metaKey) return
    const commands = {
      ArrowLeft: () => move(60, 0), ArrowRight: () => move(-60, 0),
      ArrowUp: () => move(0, 60), ArrowDown: () => move(0, -60),
      '+': () => scaleAt(center(), zoom * 1.25), '=': () => scaleAt(center(), zoom * 1.25),
      '-': () => scaleAt(center(), zoom / 1.25), '0': restore, Home: fitAll,
    }
    if (Object.hasOwn(commands, event.key)) { event.preventDefault(); commands[event.key]() }
  })
  viewport.addEventListener('focusin', event => {
    const node = event.target.closest('[data-op-node]')
    if (node && !pointers.size && node.matches(':focus-visible')) show(node)
  })

  const observer = new ResizeObserver(() => {
    const width = viewport.clientWidth, height = viewport.clientHeight
    if (!width || !height) return
    if (pendingFrame) frameView(pendingFrame)
    else if (!size) fitAll()
    else {
      move((width - size.width) / 2, (height - size.height) / 2)
      size = { width, height }
    }
  })
  observer.observe(viewport)
  paint()
  return {
    fitAll, holdPosition, show, showNewBranch,
    snapshot: () => ({x, y, zoom}),
    restoreSnapshot(view) { frameView(() => { x = view.x; y = view.y; zoom = view.zoom; paint() }) },
    destroy() { observer.disconnect(); externalEvents.abort() }
  }
}
