import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { deviceLabels } from '../src/device/device-labels.js'
import { localizeDevice } from '../src/device/device-words.js'
import { eqOptions, knobLabels } from '../src/device/model.js'
import { createPixelFont, createSparseStrike } from '../src/device/pixel-font.js'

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

const sparse = name => createSparseStrike(read(name))
test('sparse strikes: regional Han forms and the 10 px caption strike are pinned', () => {
  const pins = {
    'bartoo-lcd-12-zh-hant.bin': 'ed841cef729f18afcdc4c76e98946b85cc553bed746cdc21345361b737050f2e',
    'bartoo-lcd-12-ja.bin': '3546c9d2f6b377d10a7d6a75a63ddbbacc3ca2183b399714d6d8b93710bc8c81',
    'bartoo-lcd-10.bin': '618720aa303ccae5409c4e47f18bca6dc4f86d5f7e1b84ff330bf9c15bae81c7'
  }
  for (const [name, sha] of Object.entries(pins)) {
    assert.equal(createHash('sha256').update(read(name)).digest('hex'), sha, name)
    assert.equal(read(name).subarray(0, 8).toString('latin1'), 'BTLCDSP\0', name)
  }
  // Traditional Chinese uses the Taiwan form of 分 (closed top), not the mainland one.
  const hant = sparse('bartoo-lcd-12-zh-hant.bin')
  assert.ok(hant.getGlyph('分') && hant.getGlyph('設'))
  assert.notDeepEqual(rows(hant.getGlyph('分')), rows(font.getGlyph('分')))
  assert.equal(hant.getGlyph('中'), null, 'identical forms are not duplicated')
  // The caption strike: digits 7 rows tall on the shared baseline (row 12), no Han.
  const small = sparse('bartoo-lcd-10.bin')
  const zero = rows(small.getGlyph('0'))
  assert.equal(zero.findLastIndex(row => row.includes('#')), 12)
  assert.equal(zero.filter(row => row.includes('#')).length, 7)
  assert.equal(small.getGlyph('中'), null)
  for (const ch of 'AZaz09 :./%°ÄßЖж') assert.ok(small.getGlyph(ch), ch)
})

test('LIGHT and EQ captions keep native 12 px glyphs and give wide scripts extra spacing', async () => {
  const { textWidth, textGeometry, setTextLocale } = await import('../src/device/lcd-text.js')
  const { behavior } = JSON.parse(readFileSync(new URL('../public/spec/features.json', import.meta.url)))
  const labels = [...knobLabels, ...eqOptions({rules:behavior})]
  for (const {id} of behavior.locales) {
    setTextLocale(id)
    for (const key of labels) {
      const label = localizeDevice(key,id)
      const glyphs = size => textGeometry(80, 113, label, {size, anchor:'middle'}).glyphs.map(g=>g.d)
      assert.deepEqual(glyphs('title'), glyphs(), id+' '+label)
      assert.ok(textWidth(label,'title')<=146, id+' '+label)
    }
  }
  setTextLocale('zh-Hans')
  assert.equal(textWidth('灯带亮度','title'),54)
  assert.equal(textWidth('灯带亮度'),51)
  assert.equal(textWidth('HiFi','title'),textWidth('HiFi'))
})

test('text layout: captions fall back to 12 px as a whole, CJK gets one pixel of tracking', async () => {
  const { textWidth, fitsSmall, setTextLocale, textGeometry } = await import('../src/device/lcd-text.js')
  assert.ok(fitsSmall('VOL 32') && !fitsSmall('5 秒'))
  assert.ok(textWidth('08:00', 'small') < textWidth('08:00'))
  assert.equal(textWidth('5 秒', 'small'), textWidth('5 秒'))
  assert.equal(textWidth('中中'), 25)
  assert.equal(textWidth('中a'), 12 + font.getGlyph('a').advance)
  setTextLocale('zh-Hant')
  const tw = textGeometry(0, 13, '分').glyphs[0].d
  setTextLocale('zh-Hans')
  assert.notEqual(textGeometry(0, 13, '分').glyphs[0].d, tw)
})
