import { dt } from './developer-i18n.js'
import './operation-map.css'
import { createMapViewport } from './map-viewport.js'

let mapCount = 0

function make(tag, className, text) {
  const element = document.createElement(tag)
  element.className = className
  if (text !== undefined) element.textContent = text
  return element
}

function makeButton(className, text) {
  const button = make('button', className, text)
  button.type = 'button'
  return button
}

export function createOperationMap({ root, features, onSelect }) {
  const overviewDepth = 2
  const prefix = 'opmap-' + (++mapCount) + '-'
  const featureById = new Map(features.map(feature => [feature.id, feature]))
  const records = new Map()
  const byFeature = new Map()
  const branches = []
  let selected = null

  const element = make('section', 'opmap')
  element.setAttribute('aria-label', dt("整机操作逻辑图", "Device operation map"))
  const toolbar = make('div', 'opmap-toolbar')
  const key = make('div', 'opmap-key')
  for (const [kind, label] of [['action', dt("操作", "Action")], ['feedback', dt("反馈", "Feedback")], ['pending', dt("待确认", "Pending")]]) {
    key.append(make('span', 'opmap-key-' + kind, label))
  }
  const controls = make('div', 'opmap-controls')
  const expandAll = makeButton('opmap-command', dt("全部展开", "Expand all"))
  const collapseAll = makeButton('opmap-command', dt("收起分支", "Collapse branches"))
  const cameraControls = make('div', 'opmap-camera-controls')
  cameraControls.setAttribute('role', 'group')
  cameraControls.setAttribute('aria-label', dt("画布视图", "Canvas view"))
  function cameraButton(label, text, className = '') {
    const button = makeButton(('opmap-command ' + className).trim(), text)
    button.setAttribute('aria-label', label)
    button.title = label
    cameraControls.append(button)
    return button
  }
  const smaller = cameraButton(dt("缩小", "Zoom out"), '−')
  const resetZoom = cameraButton(dt("恢复 100%", "Reset to 100%"), '100%', 'opmap-zoom-value')
  const larger = cameraButton(dt("放大", "Zoom in"), '+')
  const fit = cameraButton(dt("适应画布", "Fit to view"), dt("适应画布", "Fit to view"))
  controls.append(expandAll, collapseAll, cameraControls)
  const hint = make('span', 'opmap-hint', dt("拖动画布 · 滚轮或双指缩放", "Drag to pan · scroll or pinch to zoom"))
  toolbar.append(key, hint, controls)
  const viewport = make('div', 'opmap-viewport')
  viewport.tabIndex = 0
  viewport.setAttribute('role', 'region')
  viewport.setAttribute('aria-label', dt("操作路径画布", "Operation canvas"))
  viewport.title = dt("拖动平移，滚轮或双指缩放。聚焦画布后可用方向键平移、加减键缩放、Home 适应画布。", "Drag to pan, scroll or pinch to zoom. Focus the canvas to pan with the arrow keys, zoom with plus/minus or press Home to fit.")
  const stage = make('div', 'opmap-stage')
  const tree = make('ul', 'opmap-tree')
  const trail = make('ol', 'opmap-trail')
  trail.setAttribute('aria-label', dt("当前操作路径", "Selected operation path"))
  stage.append(tree)
  viewport.append(stage)
  element.append(toolbar, viewport, trail)

  function build(node, parent, depth) {
    const item = make('li', 'opmap-item')
    item.dataset.depth = String(depth)
    const button = makeButton('opmap-node')
    button.dataset.opNode = node.id
    const title = make('span', 'opmap-label', node.label)
    button.append(title)
    const pending = featureById.get(node.featureId)?.status === 'pending'
    if (node.kind) button.dataset.kind = node.kind
    if (pending) button.dataset.pending = ''
    item.append(button)
    const entry = { node, item, button, list: null, parent, depth }
    records.set(node.id, entry)
    if (node.featureId) {
      if (!byFeature.has(node.featureId)) byFeature.set(node.featureId, [])
      byFeature.get(node.featureId).push(entry)
    }
    if (node.children?.length) {
      const list = make('ul', 'opmap-children')
      list.id = prefix + node.id
      button.setAttribute('aria-controls', list.id)
      button.setAttribute('aria-expanded', 'false')
      list.hidden = true
      entry.list = list
      branches.push(entry)
      if (depth === 0) {
        list.classList.add('opmap-root-branches')
        list.setAttribute('role', 'presentation')
        const middle = Math.ceil(node.children.length / 2)
        for (const [side, children] of [['left', node.children.slice(0, middle)], ['right', node.children.slice(middle)]]) {
          if (!children.length) continue
          const wing = make('li', 'opmap-wing')
          wing.dataset.side = side
          wing.setAttribute('role', 'presentation')
          const sections = make('ul', 'opmap-sections')
          for (const child of children) sections.append(build(child, entry, depth + 1).item)
          wing.append(sections)
          list.append(wing)
        }
      } else {
        for (const child of node.children) list.append(build(child, entry, depth + 1).item)
      }
      item.append(list)
    }
    return entry
  }

  const rootEntry = build(root, null, 0)
  tree.append(rootEntry.item)
  const camera = createMapViewport({
    viewport, stage, smaller, zoomValue: resetZoom, larger, fit,
    currentNode: () => selected?.button.getClientRects().length ? selected.button : rootEntry.button,
  })

  function expand(entry, open) {
    if (!entry.list) return
    entry.list.hidden = !open
    entry.button.setAttribute('aria-expanded', String(open))
  }

  function toggleBranch(entry, open) {
    camera.holdPosition(entry.button, () => {
      expand(entry, open)
      updateControls()
    })
    if (open) camera.showNewBranch(entry.button, entry.node.children.map(child => records.get(child.id).button))
  }

  function updateControls() {
    const atOverview = branches.every(entry => entry.list.hidden === (entry.depth >= overviewDepth))
    element.toggleAttribute('data-overview', atOverview)
    expandAll.disabled = !branches.some(entry => entry.list.hidden)
    collapseAll.disabled = !branches.some(entry => entry !== rootEntry && !entry.list.hidden)
  }

  function pathTo(entry) {
    const path = []
    for (let current = entry; current; current = current.parent) path.unshift(current)
    return path
  }

  function select(entry) {
    if (entry === selected) return
    if (selected) {
      selected.button.removeAttribute('aria-current')
      for (const ancestor of pathTo(selected)) ancestor.item.removeAttribute('data-trail')
    }
    selected = entry
    trail.replaceChildren()
    trail.hidden = !entry
    if (!entry) return
    entry.button.setAttribute('aria-current', 'true')
    for (const ancestor of pathTo(entry)) {
      ancestor.item.dataset.trail = ''
      trail.append(make('li', 'opmap-crumb', ancestor.node.label))
    }
  }

  function representative(featureId) {
    const entries = byFeature.get(featureId) ?? []
    return entries.find(entry => entry.node.kind === 'feedback' && !entry.list)
      ?? entries.find(entry => !entry.list) ?? entries[0]
  }

  function openPath(entry) {
    for (const ancestor of pathTo(entry)) expand(ancestor, true)
    updateControls()
  }

  function reveal(featureId, nodeId) {
    const entry = records.get(nodeId) ?? representative(featureId)
    if (!entry) return false
    if (entry === rootEntry) {
      showOverview()
      return true
    }
    openPath(entry)
    select(entry)
    if (entry.depth === 1 && element.hasAttribute('data-overview')) camera.fitAll()
    else camera.show(entry.button)
    return true
  }

  function setSelection(featureId) {
    if (selected?.node.featureId === featureId) return
    select(representative(featureId))
  }

  function entryFor(target) {
    const button = target.closest('button[data-op-node]')
    return button && records.get(button.dataset.opNode)
  }

  tree.addEventListener('click', event => {
    const entry = entryFor(event.target)
    if (!entry) return
    if (entry.list) toggleBranch(entry, entry.list.hidden)
    select(entry)
    onSelect?.(entry.node.featureId, entry.node.id)
  })

  // Native buttons support Tab, Enter and Space. Arrows follow the drawn branches.
  tree.addEventListener('keydown', event => {
    const entry = entryFor(event.target)
    if (!entry || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === 'ArrowRight' && entry.list) {
      if (entry.list.hidden) toggleBranch(entry, true)
      else records.get(entry.node.children[0].id).button.focus({ preventScroll: true })
    } else if (event.key === 'ArrowLeft') {
      if (entry.list && !entry.list.hidden) toggleBranch(entry, false)
      else entry.parent?.button.focus({ preventScroll: true })
    } else return
    event.preventDefault()
  })

  expandAll.addEventListener('click', () => {
    camera.holdPosition(rootEntry.button, () => {
      for (const entry of branches) expand(entry, true)
      updateControls()
    })
  })
  function showThroughDepth(depth) {
    for (const entry of branches) expand(entry, entry.depth < depth)
    select(rootEntry)
    updateControls()
    camera.fitAll()
  }
  function showOverview() { showThroughDepth(overviewDepth) }
  collapseAll.addEventListener('click', () => {
    showThroughDepth(1)
    onSelect?.(rootEntry.node.featureId, rootEntry.node.id)
  })

  function snapshot() {
    return { open:branches.filter(entry => !entry.list.hidden).map(entry => entry.node.id), selected:selected?.node.id, view:camera.snapshot() }
  }
  function restore(snapshot) {
    const open = new Set(snapshot.open)
    for (const entry of branches) expand(entry, open.has(entry.node.id))
    select(records.get(snapshot.selected))
    updateControls()
    camera.restoreSnapshot(snapshot.view)
  }
  return { element, setSelection, reveal, showOverview, snapshot, restore, destroy:camera.destroy }
}
