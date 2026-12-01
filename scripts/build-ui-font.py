"""Rebuild the two BarToo Pixel assets from a pinned GNU Unifont release.

Python 3.10+, fontTools 4.59.2 and Brotli 1.1.0 are needed only to regenerate
the checked-in assets. --source-dir reads previously downloaded inputs offline.
"""

import argparse
import gzip
import hashlib
import io
from pathlib import Path
import struct
from urllib.request import urlopen

from fontTools.ttLib import TTFont


ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "public" / "fonts"
VERSION = "17.0.05"
BASE = f"https://unifoundry.com/pub/unifont/unifont-{VERSION}/font-builds"
INPUTS = {
    f"unifont-{VERSION}.hex.gz": "2ae5311c8e123e9e85f5331cd012aa99757071df23243f1487fdbf8f3acd86be",
    f"unifont-{VERSION}.otf": "85701ab9b1e251ee16f4df00b13f22eac311d72b7dab427a7d975fe7f5064702",
}
GLYPHS = 65536
RECORD_SIZE = 33


def read_source(filename, source_dir):
    if source_dir:
        data = (source_dir / filename).read_bytes()
    else:
        with urlopen(f"{BASE}/{filename}", timeout=90) as response:
            data = response.read()
    if hashlib.sha256(data).hexdigest() != INPUTS[filename]:
        raise ValueError(f"Unexpected SHA-256 for {filename}")
    return data


def make_bitmap(compressed_hex):
    # A zero cell width denotes an absent code point. Matrices use one
    # little-endian 16-bit word per column, bit zero at the top of the LCD.
    buffer = bytearray(16 + GLYPHS * RECORD_SIZE)
    struct.pack_into("<8sII", buffer, 0, b"BTPIX16\0", GLYPHS, RECORD_SIZE)
    for line in gzip.decompress(compressed_hex).decode("ascii").splitlines():
        cp_hex, pixels_hex = line.split(":")
        cp = int(cp_hex, 16)
        if cp < 32 or cp > 0xffff or 0x7f <= cp <= 0x9f or 0xd800 <= cp <= 0xdfff:
            continue
        rows = bytes.fromhex(pixels_hex)
        if len(rows) not in (16, 32):
            raise ValueError(f"Unsupported glyph at U+{cp:04X}")
        stride = len(rows) // 16
        width = stride * 8
        offset = 16 + cp * RECORD_SIZE
        columns = [0] * 16
        for y in range(16):
            for x in range(width):
                if rows[y * stride + x // 8] & (0x80 >> (x % 8)):
                    columns[x] |= 1 << y
        struct.pack_into("<B16H", buffer, offset, width, *columns)
    return buffer


def make_webfont(otf):
    # Repackage the upstream OpenType strike to preserve its shaping tables,
    # including combining marks. Use a distinct family for this derivative.
    font = TTFont(io.BytesIO(otf), recalcTimestamp=False)
    names = {1: "BarToo Pixel", 3: f"BarTooPixel-{VERSION}", 4: "BarToo Pixel",
             6: "BarTooPixel", 13: "SIL Open Font License, Version 1.1",
             14: "https://openfontlicense.org/open-font-license-official-text/"}
    for record in font["name"].names:
        if record.nameID in names:
            record.string = names[record.nameID].encode(record.getEncoding())
    font["CFF "].cff.fontNames[0] = "BarTooPixel"
    font.flavor = "woff2"
    output = io.BytesIO()
    font.save(output)
    return output.getvalue()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path)
    args = parser.parse_args()
    pixel = make_bitmap(read_source(f"unifont-{VERSION}.hex.gz", args.source_dir))
    web = make_webfont(read_source(f"unifont-{VERSION}.otf", args.source_dir))
    for name, data in [("bartoo-pixel-16.bin", pixel), ("bartoo-pixel.woff2", web)]:
        (DEST / name).write_bytes(data)
        print(f"{hashlib.sha256(data).hexdigest()}  {name}")

