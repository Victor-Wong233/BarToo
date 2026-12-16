import { html } from './html.js'

// Integer keylines shared by the menu artwork and 24 px shortcut masks.
export function painter(width, height, offset = 0) {
  const pixels = Array(width * height).fill(null)
  function rect(x, y, w, h, fill) {
    x = Math.round(x) + offset
    y = Math.round(y) + offset
    const left = Math.max(0, x), right = Math.min(width, x + Math.round(w))
    if (left >= right) return
    const bottom = Math.min(height, y + Math.round(h))
    for (let row = Math.max(0, y); row < bottom; row++) {
      pixels.fill(fill, row * width + left, row * width + right)
    }
  }
  function line(x, y, endX, endY, fill, weight = 1) {
    const dx = endX - x, dy = endY - y, steps = Math.max(Math.abs(dx), Math.abs(dy), 1)
    for (let i = 0; i <= steps; i++) rect(x + dx * i / steps, y + dy * i / steps, weight, weight, fill)
  }
  function box(x, y, w, h, r, fill) {
    for (let i = 0; i < h; i++) {
      const edge = Math.min(i, h - 1 - i)
      const inset = edge >= r ? 0 : Math.round(r - Math.sqrt(r * r - (r - edge - .5) ** 2))
      rect(x + inset, y + i, w - inset * 2, 1, fill)
    }
  }
  function disk(x, y, r, fill) {
    for (let i = -r; i <= r; i++) {
      const dx = Math.floor(Math.sqrt((r + .3) ** 2 - i * i))
      rect(x - dx, y + i, dx * 2 + 1, 1, fill)
    }
  }
  function ellipse(x, y, rx, ry, fill) {
    for (let i = -ry; i <= ry; i++) {
      const dx = Math.round(rx * Math.sqrt(1 - i * i / (ry + .18) ** 2))
      rect(x - dx, y + i, dx * 2 + 1, 1, fill)
    }
  }
  function mask(x, y, pattern, ...colors) {
    const rows = pattern.split('/'), top = y - Math.floor(rows.length / 2)
    rows.forEach((row, j) => {
      const left = x - Math.floor(row.length / 2)
      for (let i = 0; i < row.length; i++) {
        if (row[i] !== '.') rect(left + i, top + j, 1, 1, colors[Number(row[i]) - 1])
      }
    })
  }
  function spark(x, y, r, fill) {
    rect(x - r, y, 2 * r + 1, 1, fill)
    rect(x, y - r, 1, 2 * r + 1, fill)
    if (r >= 3) rect(x - 1, y - 1, 3, 3, fill)
  }
  function jewel(x, y, r, fill, highlight = '#fffcde') {
    for (let i = -r; i <= r; i++) {
      const dx = Math.round(r * (1 - (Math.abs(i) / r) ** .52) ** 1.85)
      rect(x - dx, y + i, dx * 2 + 1, 1, fill)
    }
    spark(x, y, Math.floor(r * .45), highlight)
  }
  function paths() {
    const runs = new Map()
    for (let row = 0; row < height; row++) {
      let x = 0
      while (x < width) {
        const start = x, color = pixels[row * width + x++]
        while (x < width && pixels[row * width + x] === color) x++
        if (!color) continue
        const w = x - start
        const strip = 'M' + (start - offset) + ' ' + (row - offset) + 'h' + w + 'v1h-' + w + 'z'
        runs.set(color, (runs.get(color) || '') + strip)
      }
    }
    return Array.from(runs, ([fill, d]) => html`<path fill=${fill} d=${d}/>`)
  }
  function rows() {
    return Array.from({length:height}, (_,y) =>
      pixels.slice(y*width,(y+1)*width).map(c=>c??'.').join(''))
  }
  return { rect, line, box, disk, ellipse, mask, spark, jewel, paths, rows }
}
