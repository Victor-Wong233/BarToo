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

### Regional forms and the caption strike

The same run writes three sparse tables with the signature `BTLCDSP\0`, a 32-bit count and 35-byte records (a 16-bit code point, then one BIN record). The LCD layers them over the main table.

| Asset | Contents | SHA-256 |
| --- | --- | --- |
| `public/fonts/bartoo-lcd-12-zh-hant.bin` | 5,857 glyphs of the 12 px Traditional Chinese build that differ from the Simplified one (Taiwan forms such as 分, 設 and 時, and centred punctuation). Used when the device language is Traditional Chinese. | `ed841cef729f18afcdc4c76e98946b85cc553bed746cdc21345361b737050f2e` |
| `public/fonts/bartoo-lcd-12-ja.bin` | 4,576 glyphs of the 12 px Japanese build that differ from the Simplified one. Used when the device language is Japanese. | `3546c9d2f6b377d10a7d6a75a63ddbbacc3ca2183b399714d6d8b93710bc8c81` |
| `public/fonts/bartoo-lcd-10.bin` | 593 Latin, Greek and Cyrillic glyphs of the 10 px Latin build on the same baseline (digits 7 rows tall instead of 8). Used for secondary values and captions. | `618720aa303ccae5409c4e47f18bca6dc4f86d5f7e1b84ff330bf9c15bae81c7` |

Han unification means one code point can have different regional shapes. Every Traditional Chinese label is covered by the 12 px strike (no Unifont fallback), but 74 of its 248 Han characters were drawn in the mainland form before the regional table was added. A label drawn with `size="small"` uses the 10 px strike only when it covers every character; otherwise the whole label keeps the 12 px strike, so Han text never drops below 12 px and one label never mixes sizes. Thai and precomposed Vietnamese still fall back to Unifont, because the package has no glyphs for them.

The generator checks the package SHA-256 (`c2885fce7dc43614fdf3d7b0987acaec7109a6316520d0005fda9a3097e84741`) before it rasterizes the WOFF2 outlines at pixel centres. The derived table is a Modified Version under the SIL Open Font License 1.1 and is not distributed under the name Fusion Pixel. [public/fonts/OFL-lcd-12.txt](../public/fonts/OFL-lcd-12.txt) carries the notices and licenses of every contributing font.

## Full-screen LIGHT and EQ titles

The four LIGHT functions and five EQ presets share the LCD's native 12 px main font and its regional glyphs. Adjacent full-width characters have 2 px of tracking in these titles. Other LCD text retains the usual 1 px spacing. Latin text retains its proportional advances. The title ink is centred at y = 111. All 19 locales use the existing font files.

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

LIGHT 四个功能名和 EQ 五个预设名统一使用原生 12 px 主字库，沿用繁体中文与日文字形。标题中相邻全角字符的字距为 2 px，正文仍为 1 px。拉丁字母保持比例宽度。标题按字形实际范围在 y = 111 居中。19 种语言共用现有资源。

LCD 使用 12 px 点阵字（`bartoo-lcd-12.bin`）：字形来自 Fusion Pixel Font 12 px 简体中文比例宽度版（融合 Ark Pixel、Cubic 11 与 Galmuri），汉字宽 12 px，比原先 16 px 的 Unifont 更小；泰文、越南文等缺字沿用 Unifont 字形，行高与基线不变。重新生成见上方 `build-lcd-font.py` 命令，脚本会核对 npm 包摘要。同一次生成还会写出三份稀疏字表（签名 `BTLCDSP\0`）：`bartoo-lcd-12-zh-hant.bin` 与 `bartoo-lcd-12-ja.bin` 只收繁体中文、日文 12 px 版中与简体字形不同的字（如台湾写法的“分、設、時”），设备语言为繁体中文或日文时叠加在主字表上；`bartoo-lcd-10.bin` 是同一基线的 10 px 拉丁、希腊、西里尔字形，用于次要数值和说明文字。繁体中文标签在 12 px 字库中没有缺字，但此前 248 个汉字里有 74 个显示为大陆字形。标为 `size="small"` 的文字只有在每个字符都被 10 px 字表覆盖时才整体改用 10 px，否则整段保持 12 px，所以汉字永远不小于 12 px，同一标签也不会混用两种字号。泰文和越南文组合字母仍回退到 Unifont，因为上游包没有这些字形。该字表按 SIL OFL 1.1 作为修改版本分发，不使用 Fusion Pixel 名称，各上游许可证见 `public/fonts/OFL-lcd-12.txt`。手机按钮和说明默认使用系统字体，显示设置中可以切换到点阵字。调整设备语言后会沿用这套公开字库。重新生成字体时，上面的命令会先核对官方输入文件的摘要。
