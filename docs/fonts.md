# BarToo Pixel

BarToo Pixel supplies the 160 × 128 LCD strike and the optional pixel font for the simulator controls. Both files derive from GNU Unifont 17.0.05. The LCD and the browser interface use independent rendering paths. On mobile, system typography is the default for labels and instructions.

| Asset | How it is rendered | SHA-256 |
| --- | --- | --- |
| `public/fonts/bartoo-pixel-16.bin` | Native 8 × 16 or 16 × 16 cells, rendered at an integer pixel scale in pixel preview mode | `c1008c19642dace08d033691d2c7de42667500e74211a2d53ce8a8a043823fa0` |
| `public/fonts/bartoo-pixel.woff2` | Repackaged OpenType outlines with upstream shaping tables, under the family name BarToo Pixel | `993ab9b95877c4af236b4f3078134814ec3460ed59f296439075b1f809f56166` |

The BIN starts with the eight-byte signature `BTPIX16\0`, then two little-endian 32-bit integers for the code-point count (65,536) and record size (33 bytes). Each record starts with a one-byte cell width, followed by sixteen little-endian, 16-bit columns. Bit zero is the top row. Width zero indicates a missing code point. The LCD uses U+FFFD for missing characters, normalizes text to NFC and positions combining marks on the base character. The font tests cover all translated device labels in the project's 19 languages, Thai tone marks and Vietnamese accents.

## LCD 12 px strike

The LCD draws its text from `public/fonts/bartoo-lcd-12.bin` (SHA-256 `d1c6f896d636c0ada3512c9b386d13ba28f2e72a33b8c2bc4b41651f4a646551`). It keeps the BIN layout above with the signature `BTLCD12\0` and proportional advances of 1 to 16 pixels. Its glyphs come from the 12 px proportional Simplified Chinese strike of Fusion Pixel Font (upstream release 2026.08.11), which itself merges Ark Pixel, Cubic 11 and Galmuri. Han characters are 12 px wide instead of Unifont's 16, so labels are smaller and more fit on a line. Rows share the Unifont grid and baseline, so layout code is unchanged. Code points the strike lacks, such as Thai and precomposed Vietnamese, keep the Unifont glyphs from `bartoo-pixel-16.bin`.

```console
npm pack @vp-tw/cjk-web-fonts-fusion-pixel-font@0.0.1
python -m pip install "fonttools[woff]==4.59.2" "Brotli==1.1.0"
python scripts/build-lcd-font.py vp-tw-cjk-web-fonts-fusion-pixel-font-0.0.1.tgz
node --test tests/lcd-font.test.mjs
```

The generator checks the package SHA-256 (`c2885fce7dc43614fdf3d7b0987acaec7109a6316520d0005fda9a3097e84741`) before it rasterizes the WOFF2 outlines at pixel centres. The derived table is a Modified Version under the SIL Open Font License 1.1 and is not distributed under the name Fusion Pixel. [public/fonts/OFL-lcd-12.txt](../public/fonts/OFL-lcd-12.txt) carries the notices and licenses of every contributing font.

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

LCD 使用 12 px 点阵字（`bartoo-lcd-12.bin`）：字形来自 Fusion Pixel Font 12 px 简体中文比例宽度版（融合 Ark Pixel、Cubic 11 与 Galmuri），汉字宽 12 px，比原先 16 px 的 Unifont 更小；泰文、越南文等缺字沿用 Unifont 字形，行高与基线不变。重新生成见上方 `build-lcd-font.py` 命令，脚本会核对 npm 包摘要。该字表按 SIL OFL 1.1 作为修改版本分发，不使用 Fusion Pixel 名称，各上游许可证见 `public/fonts/OFL-lcd-12.txt`。手机按钮和说明默认使用系统字体，显示设置中可以切换到点阵字。调整设备语言后会沿用这套公开字库。重新生成字体时，上面的命令会先核对官方输入文件的摘要。
