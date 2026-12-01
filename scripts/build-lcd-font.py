#!/usr/bin/env python3
"""Build public/fonts/bartoo-lcd-12.bin, the LCD strike.

Glyphs come from Fusion Pixel Font 12px proportional (Simplified Chinese
build, OFL-1.1) as packaged in @vp-tw/cjk-web-fonts-fusion-pixel-font. Code
points that font lacks (Thai, precomposed Vietnamese, ...) are copied from
the Unifont strike public/fonts/bartoo-pixel-16.bin, so every locale renders.

Output keeps the BarToo BIN layout: a 16-byte header, then 65,536 records of
one width byte and sixteen little-endian 16-bit columns (bit 0 = top row).
Rows share Unifont's grid: row 12 is the last row above the baseline, so the
12 px glyphs sit on the same baseline with 3 rows of descender space.

    npm pack @vp-tw/cjk-web-fonts-fusion-pixel-font@0.0.1
    python -m pip install "fonttools[woff]==4.59.2" "Brotli==1.1.0"
    python scripts/build-lcd-font.py vp-tw-cjk-web-fonts-fusion-pixel-font-0.0.1.tgz
"""
import argparse, hashlib, io, struct, sys, tarfile
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen

PACKAGE_SHA256 = 'c2885fce7dc43614fdf3d7b0987acaec7109a6316520d0005fda9a3097e84741'
ROOT = Path(__file__).resolve().parent.parent
FALLBACK = ROOT / 'public/fonts/bartoo-pixel-16.bin'
OUTPUT = ROOT / 'public/fonts/bartoo-lcd-12.bin'
HEADER, RECORD, CODEPOINTS = 16, 33, 65536
UNIT, TOP = 100, 1300  # 1200 units per em = 12 px; row 0 starts at 13 px above the baseline


def contours(glyph_set, name):
    pen = DecomposingRecordingPen(glyph_set)
    glyph_set[name].draw(pen)
    shapes, current = [], []
    for op, args in pen.value:
        if op == 'moveTo':
            current = [args[0]]
        elif op in ('lineTo', 'qCurveTo', 'curveTo'):
            current.extend(args)  # pixel outlines are straight; keep on-curve ends
        elif op in ('closePath', 'endPath'):
            if current: shapes.append(current)
            current = []
    return shapes


def winding(shapes, x, y):
    total = 0
    for pts in shapes:
        for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
            if y0 <= y < y1 and (x1 - x0) * (y - y0) - (x - x0) * (y1 - y0) > 0: total += 1
            elif y1 <= y < y0 and (x1 - x0) * (y - y0) - (x - x0) * (y1 - y0) < 0: total -= 1
    return total


def rasterize(glyph_set, name, advance):
    width = round(advance / UNIT)
    if not 1 <= width <= 16: return None
    shapes = contours(glyph_set, name)
    columns = [0] * 16
    for row in range(16):
        y = TOP - (row + 0.5) * UNIT
        for col in range(width):
            if winding(shapes, (col + 0.5) * UNIT, y): columns[col] |= 1 << row
    return width, columns


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('package', help='npm tarball of @vp-tw/cjk-web-fonts-fusion-pixel-font@0.0.1')
    args = parser.parse_args()
    data = Path(args.package).read_bytes()
    digest = hashlib.sha256(data).hexdigest()
    if digest != PACKAGE_SHA256:
        sys.exit('unexpected package sha256 ' + digest + ', expected ' + PACKAGE_SHA256)
    fallback = FALLBACK.read_bytes()
    out = bytearray(fallback)  # start from Unifont: every code point it has stays available
    out[:8] = b'BTLCD12\0'
    taken = 0
    with tarfile.open(fileobj=io.BytesIO(data)) as tar:
        members = sorted(m for m in tar.getnames() if '/dist/12px/proportional/zh_hans/' in m and m.endswith('.woff2'))
        for member in members:
            font = TTFont(io.BytesIO(tar.extractfile(member).read()))
            glyph_set, hmtx = font.getGlyphSet(), font['hmtx']
            for cp, name in font.getBestCmap().items():
                if cp >= CODEPOINTS: continue
                cell = rasterize(glyph_set, name, hmtx[name][0])
                if not cell: continue
                width, columns = cell
                offset = HEADER + cp * RECORD
                out[offset] = width
                struct.pack_into('<16H', out, offset + 1, *columns)
                taken += 1
    OUTPUT.write_bytes(bytes(out))
    print('wrote', OUTPUT.relative_to(ROOT), 'fusion glyphs', taken, 'sha256', hashlib.sha256(out).hexdigest())


if __name__ == '__main__':
    sys.exit(main())
