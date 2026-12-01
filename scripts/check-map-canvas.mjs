import { useChineseUi } from './initialized-device.mjs'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { operationRoot } from '../src/workbench.js'

const operationMap = operationRoot(JSON.parse(await readFile(new URL('../public/spec/features.json', import.meta.url), 'utf8')))
const overviewBranches = [operationMap.id, ...operationMap.children.map(branch => branch.id)].sort()
const overviewNodes = [
  operationMap.id, ...operationMap.children.flatMap(branch => [branch.id, ...branch.children.map(node => node.id)]),
].sort()

export async function checkDefaultOverview(page) {
  await page.locator('[data-op-node="bartoo"]').waitFor()
  const visible = page.locator('[data-op-node]:visible')
  const ids = await visible.evaluateAll(nodes => nodes.map(button => button.dataset.opNode).sort())
  assert.deepEqual(ids, overviewNodes, '打开导图应显示根、主分支和它们的直接子项，操作和反馈留待展开')
  const opened = await visible.evaluateAll(nodes => nodes.filter(button => button.getAttribute('aria-expanded') === 'true')
    .map(button => button.dataset.opNode).sort())
  assert.deepEqual(opened, overviewBranches, '只有整机根和主分支预先展开')
  assert(await page.locator('#map-detail').isHidden(), '总览不应自动显示某项操作的详情')
  const clipped = await visible.evaluateAll(async nodes => {
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
    const frame = nodes[0].closest('.opmap-viewport').getBoundingClientRect()
    return nodes.filter(button => {
      const box = button.getBoundingClientRect()
      return box.left < frame.left - 1 || box.right > frame.right + 1 ||
        box.top < frame.top - 1 || box.bottom > frame.bottom + 1
    }).map(button => button.dataset.opNode)
  })
  assert.deepEqual(clipped, [], '初次打开时模块与控件应全部进入画布')
}

// Find an actual blank part of the visible canvas, leaving space for a diagonal gesture.
async function blankPoint(canvas) {
  return canvas.evaluate(el => {
    const frame = el.getBoundingClientRect()
    for (let y = Math.max(0, frame.top) + 18; y < Math.min(innerHeight, frame.bottom) - 75; y += 19) {
      for (let x = Math.max(0, frame.left) + 18; x < Math.min(innerWidth, frame.right) - 90; x += 19) {
        const hit = document.elementFromPoint(x, y)
        if (el.contains(hit) && !hit.closest('button')) return { x, y }
      }
    }
    throw Error('没有找到可拖动的画布空白位置')
  })
}

function near(actual, expected, label, tolerance = 3) {
  assert(Math.abs(actual - expected) <= tolerance, `${label}，实际 ${actual}，期望 ${expected}`)
}

export async function checkMapCanvas(page, base) {
  const canvas = page.locator('.opmap-viewport')
  const root = page.locator('[data-op-node="bartoo"]')
  const command = name => page.getByRole('button', { name, exact: true })
  const resetZoom = page.getByRole('button', { name: /恢复 100%/ })
  await page.goto(new URL('#map', base).href)
  await checkDefaultOverview(page)
  await command('收起分支').click()
  assert.equal(await canvas.locator('[data-op-node]:visible').count(), overviewBranches.length)
  await resetZoom.click()
  await canvas.scrollIntoViewIfNeeded()
  const hash = page.url()

  async function drag(start, button = 'left') {
    const before = await root.boundingBox()
    await page.mouse.move(start.x, start.y)
    await page.mouse.down({ button })
    await page.mouse.move(start.x + 58, start.y + 39, { steps: 6 })
    await page.mouse.up({ button })
    const after = await root.boundingBox()
    near(after.x - before.x, 58, '水平拖动跟随指针')
    near(after.y - before.y, 39, '垂直拖动跟随指针')
    assert.equal(await root.getAttribute('aria-expanded'), 'true')
    assert.equal(page.url(), hash, '拖动不得选中其他节点')
  }
  await drag(await blankPoint(canvas))
  await resetZoom.click()
  const rootCenter = async () => {
    const box = await root.boundingBox()
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  }
  await drag(await rootCenter())
  await resetZoom.click()
  await drag(await rootCenter(), 'middle')
  await resetZoom.click()
  await root.focus()
  await page.keyboard.down('Space')
  try { await drag(await rootCenter()) }
  finally { await page.keyboard.up('Space') }
  assert.equal(await root.getAttribute('aria-expanded'), 'true', '松开空格不能误触当前节点')

  await resetZoom.click()
  const start = await root.boundingBox()
  const pointer = { x: start.x + start.width / 3, y: start.y + start.height / 2 }
  await page.mouse.move(pointer.x, pointer.y)
  await page.mouse.wheel(0, -110)
  await page.waitForFunction(w => document.querySelector('[data-op-node="bartoo"]').getBoundingClientRect().width > w, start.width + 1)
  const zoomed = await root.boundingBox()
  const factor = zoomed.width / start.width
  near(zoomed.x + (pointer.x - start.x) * factor, pointer.x, '滚轮缩放的横向锚点')
  near(zoomed.y + (pointer.y - start.y) * factor, pointer.y, '滚轮缩放的纵向锚点')
  await command('放大').click()
  const larger = await root.boundingBox()
  assert(larger.width > zoomed.width)
  await command('缩小').click()
  assert((await root.boundingBox()).width < larger.width)
  await resetZoom.click()
  near((await root.boundingBox()).width, start.width, '恢复实际大小')
  await command('全部展开').click()
  await command('适应画布').click()
  const clipped = await canvas.evaluate(el => {
    const frame = el.getBoundingClientRect()
    return [...el.querySelectorAll('[data-op-node]')].filter(button => {
      const box = button.getBoundingClientRect()
      return box.width > 0 && (box.left < frame.left - 1 || box.right > frame.right + 1
        || box.top < frame.top - 1 || box.bottom > frame.bottom + 1)
    }).map(button => button.dataset.opNode)
  })
  assert.deepEqual(clipped.slice(0, 5), [], '适应画布后，所有已展开节点均在画框内')
  await resetZoom.click()
  near((await root.boundingBox()).width, start.width, '全图适应后可恢复阅读比例')
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.mouse.move(12, 8)
  await page.mouse.wheel(0, 150)
  await page.waitForFunction(() => window.scrollY > 0)
  near((await root.boundingBox()).width, start.width, '画布外滚动页面不改变缩放')
}

export async function checkMobileCanvas(browser, base) {
  const context = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 844 } })
  try {
    const page = await context.newPage()
    await useChineseUi(page)

    page.setDefaultTimeout(8000)
    await page.goto(new URL('#map', base).href)
    await checkDefaultOverview(page)
    await page.getByRole('button', { name: '收起分支' }).tap()
    const canvas = page.locator('.opmap-viewport')
    const root = page.locator('[data-op-node="bartoo"]')
    await canvas.scrollIntoViewIfNeeded()
    const before = await root.boundingBox()
    const start = await blankPoint(canvas)
    const scrollY = await page.evaluate(() => window.scrollY)
    const client = await context.newCDPSession(page)
    const touch = (type, touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
    await touch('touchStart', [{ ...start, id: 1 }])
    for (let step = 1; step <= 6; step++) {
      await touch('touchMove', [{ x: start.x + step * 9, y: start.y + step * 6, id: 1 }])
    }
    await touch('touchEnd', [])
    const after = await root.boundingBox()
    near(after.x - before.x, 54, '触屏水平拖动')
    near(after.y - before.y, 36, '触屏垂直拖动')
    near(await page.evaluate(() => window.scrollY), scrollY, '拖动画布时页面保持位置')
    assert.equal(await root.getAttribute('aria-expanded'), 'true')
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    const frame = await canvas.boundingBox()
    const midX = frame.x + frame.width / 2
    const midY = frame.y + frame.height / 2
    const fingers = radius => [
      { id: 1, x: midX - radius, y: midY },
      { id: 2, x: midX + radius, y: midY },
    ]
    await touch('touchStart', fingers(35))
    for (const radius of [42, 49, 56, 63, 70]) await touch('touchMove', fingers(radius))
    await touch('touchEnd', [])
    assert((await root.boundingBox()).width > after.width * 1.5, '双指分开应当放大导图')
    assert.equal(await root.getAttribute('aria-expanded'), 'true', '捏合结束不会误触节点')
    await page.getByRole('button', { name: /恢复 100%/ }).tap()
    await root.tap()
    assert.equal(await root.getAttribute('aria-expanded'), 'false', '拖动后仍可点按节点')
  } finally {
    await context.close()
  }
}
