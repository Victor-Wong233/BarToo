import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { deviceLabels } from '../src/device/device-labels.js'
import { createPixelFont } from '../src/device/pixel-font.js'

const read = name => readFileSync(new URL('../public/fonts/' + name, import.meta.url))
const lcd = read('bartoo-lcd-12.bin')
const font = createPixelFont(lcd)
const unifont = createPixelFont(read('bartoo-pixel-16.bin'))
const rows = ({advance, columns}) => Array.from({length: 16}, (_, y) =>
  Array.from({length: advance}, (_, x) => (columns[x] >> y) & 1 ? '#' : '.').join(''))

test('LCD strike is the pinned 12 px build with a proportional header', () => {
  assert.equal(createHash('sha256').update(lcd).digest('hex'),
    'd1c6f896d636c0ada3512c9b386d13ba28f2e72a33b8c2bc4b41651f4a646551')
  assert.equal(lcd.subarray(0, 8).toString('latin1'), 'BTLCD12\0')
  const han = font.getGlyph('中')
  assert.equal(han.advance, 12)
  assert.deepEqual(rows(han).slice(3, 14), [
    '.....#......', '.....#......', '###########.', '#....#....#.', '#....#....#.', '#....#....#.',
    '###########.', '.....#......', '.....#......', '.....#......', '.....#......'])
  // Narrower than the Unifont cell; the strike leaves the top three rows free.
  assert.equal(unifont.getGlyph('中').advance, 16)
})

test('code points outside the 12 px strike keep the Unifont glyphs', () => {
  for (const ch of ['ท', '่', 'ệ', '́']) assert.deepEqual(font.getGlyph(ch), unifont.getGlyph(ch), ch)
})

test('every translated device label is covered by the LCD strike', () => {
  for (const row of Object.values(deviceLabels))
    for (const label of row)
      for (const ch of label.normalize('NFC')) assert.ok(font.getGlyph(ch), 'Missing glyph: ' + ch)
})

test('the derived strike ships with its upstream licenses', () => {
  const notice = read('OFL-lcd-12.txt').toString('utf8')
  for (const part of ['Fusion Pixel Font', 'Ark Pixel Font', 'Cubic 11', 'Lee Minseo', 'SIL OPEN FONT LICENSE Version 1.1'])
    assert.ok(notice.includes(part), part)
})
