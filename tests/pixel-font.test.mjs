import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { deviceLabels, languageColumns } from '../src/device/device-labels.js'
import { createPixelFont } from '../src/device/pixel-font.js'
import { pixelText, textWidth } from '../src/device/lcd-text.js'

const bytes = readFileSync(new URL('../public/fonts/bartoo-pixel-16.bin', import.meta.url))
const font = createPixelFont(bytes)

test('public BMP strike matches upstream glyphs row for row', () => {
  assert.equal(createHash('sha256').update(bytes).digest('hex'),
    'c1008c19642dace08d033691d2c7de42667500e74211a2d53ce8a8a043823fa0')
  for (const [character, expected] of [
    ['A', '0000000018242442427E424242420000'], ['0', '00000000182442464A52624224180000'],
    ['中', '01000100010001003FF8210821082108210821083FF821080100010001000100'],
    ['่', '04040400000000000000000000000000'], ['�', '0000007E665A5A7A76767E76767E0000']
  ]) {
    const {advance, columns} = font.getGlyph(character)
    const rows = []
    for (let y = 0; y < 16; y++) {
      let row = 0
      for (let x = 0; x < advance; x++) row = row * 2 + ((columns[x] >> y) & 1)
      rows.push(row.toString(16).padStart(advance / 4, '0'))
    }
    assert.equal(rows.join('').toUpperCase(), expected, character)
  }
})

test('Thai marks overlay the consonant and Vietnamese accents normalize', () => {
  assert.equal(textWidth('ที่'), textWidth('ท'))
  assert.equal(textWidth('น้ำ'), textWidth('นา'))
  const paths = pixelText(0, 14, 'ก่', '#fff').match(/<path[^>]+>/gu)
  assert.equal(paths.at(-1), '<path transform="translate(0 0)" d="M5 0h1v1h-1zM5 1h1v1h-1zM5 2h1v1h-1z"/>')
  const drawing = text => pixelText(0, 14, text, '#fff').replace(/<desc>.*?<\/desc>/u, '')
  assert.equal(drawing('Việt'.normalize('NFD')), drawing('Việt'))
})

test('every translated device label fits within font coverage', () => {
  assert.equal(languageColumns.length, 19)
  for (const row of Object.values(deviceLabels)) {
    for (const label of row) {
      for (const ch of label.normalize('NFC')) assert.ok(font.getGlyph(ch), 'Missing glyph: ' + ch)
    }
  }
})

test('blank cells, missing code points and offset views remain distinguishable', () => {
  for (const [ch, width] of [[' ', 8], ['\u00a0', 8], ['\u3000', 16]]) {
    const glyph = font.getGlyph(ch)
    assert.equal(glyph.advance, width)
    assert(glyph.columns.every(column => column === 0))
  }
  for (const ch of ['', 'AB', '\n', '\ue000', '\uf8ff', '\ud800', '🎵']) assert.equal(font.getGlyph(ch), null)
  for (const ch of ['✓', '♫', '□', '�']) assert(font.getGlyph(ch).columns.some(Boolean))
  const padded = Buffer.alloc(bytes.length + 2)
  bytes.copy(padded, 1)
  const slice = padded.subarray(1, bytes.length + 1)
  assert.deepEqual(createPixelFont(slice).getGlyph('日'), font.getGlyph('日'))
  assert.throws(() => createPixelFont(slice.subarray(1)), /header or length/)
  for (const offset of [0, 9, 12]) {
    slice[offset] ^= 1
    assert.throws(() => createPixelFont(slice), /header or length/)
    slice[offset] ^= 1
  }
  slice[16 + 65 * 33] = 9
  assert.throws(() => createPixelFont(slice).getGlyph('A'), /cell width/)
})
