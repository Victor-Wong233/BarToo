# BarToo Pixel

BarToo Pixel supplies the 160 × 128 LCD strike and the optional pixel font for the simulator controls. Both files derive from GNU Unifont 17.0.05. The LCD and the browser interface use independent rendering paths. On mobile, system typography is the default for labels and instructions.

| Asset | How it is rendered | SHA-256 |
| --- | --- | --- |
| `public/fonts/bartoo-pixel-16.bin` | Native 8 × 16 or 16 × 16 cells, rendered at an integer pixel scale in pixel preview mode | `c1008c19642dace08d033691d2c7de42667500e74211a2d53ce8a8a043823fa0` |
| `public/fonts/bartoo-pixel.woff2` | Repackaged OpenType outlines with upstream shaping tables, under the family name BarToo Pixel | `993ab9b95877c4af236b4f3078134814ec3460ed59f296439075b1f809f56166` |

The BIN starts with the eight-byte signature `BTPIX16\0`, then two little-endian 32-bit integers for the code-point count (65,536) and record size (33 bytes). Each record starts with a one-byte cell width, followed by sixteen little-endian, 16-bit columns. Bit zero is the top row. Width zero indicates a missing code point. The LCD uses U+FFFD for missing characters, normalizes text to NFC and positions combining marks on the base character. The font tests cover all translated device labels in the project's 19 languages, Thai tone marks and Vietnamese accents.

## Rebuild

The checked-in assets work offline. To regenerate them, use Python 3.10 or later and the pinned tools below.

```console
python -m pip install "fonttools[woff]==4.59.2" "Brotli==1.1.0"
python scripts/build-ui-font.py
node --test tests/pixel-font.test.mjs
```

The generator downloads the two upstream files and verifies their SHA-256 values. To rebuild offline, supply their directory with `--source-dir /path/to/inputs`. Keep the filenames in the following table.

| Upstream input | SHA-256 |
| --- | --- |
| [unifont-17.0.05.hex.gz](https://unifoundry.com/pub/unifont/unifont-17.0.05/font-builds/unifont-17.0.05.hex.gz) | `2ae5311c8e123e9e85f5331cd012aa99757071df23243f1487fdbf8f3acd86be` |
| [unifont-17.0.05.otf](https://unifoundry.com/pub/unifont/unifont-17.0.05/font-builds/unifont-17.0.05.otf) | `85701ab9b1e251ee16f4df00b13f22eac311d72b7dab427a7d975fe7f5064702` |

## Third-party license

BarToo distributes both font assets under the SIL Open Font License 1.1 as permitted by the upstream release. The copyright notice and license accompany both files at [public/fonts/OFL.txt](../public/fonts/OFL.txt). Upstream includes its licensing statement in `COPYING` and the license in `OFL-1.1.txt`. [GNU Unifont 17.0.05 source archive](https://unifoundry.com/pub/unifont/unifont-17.0.05/unifont-17.0.05.tar.gz)

## 简体中文

LCD 始终使用 16 像素高的点阵字模。手机按钮和说明默认使用系统字体，显示设置中可以切换到点阵字。调整设备语言后会沿用这套公开字库。重新生成字体时，上面的命令会先核对官方输入文件的摘要。
