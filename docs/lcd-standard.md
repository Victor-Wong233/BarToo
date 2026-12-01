# LCD interaction and visual standard / 屏幕交互与视觉规范

Spec 0.4.0 · 160 × 128 px, 1.77 in, about 0.22 mm per pixel.
Source of truth for behavior: `public/spec/features.json`. Tokens: `src/device/lcd-theme.js`.
Self-checks: `tests/lcd-standard.test.mjs` (contrast, target size, text fit in 19 languages).
Renderer: Preact components written as htm templates in `src/device/screen.js` and `src/device/lcd/`, rendered to one SVG string at 160 × 128 (same output in the browser and in Node tests). Motion drives the page and overlay springs in `src/device/lcd-raster.js`.

规范 0.4.0 · 160 × 128 像素，1.77 英寸，每像素约 0.22 mm。
行为以 `public/spec/features.json` 为准；视觉变量在 `src/device/lcd-theme.js`；自查测试为 `tests/lcd-standard.test.mjs`（对比度、热区、19 种语言文字落位）。
渲染：`src/device/screen.js` 与 `src/device/lcd/` 中用 Preact + htm 编写的组件，输出 160 × 128 的 SVG 字符串（浏览器与 Node 测试一致）；`src/device/lcd-raster.js` 用 Motion 驱动页面与浮层的弹簧动效。

---

## 1. Navigation model / 导航模型

One spatial model, so every gesture has one meaning. / 一套空间模型，每个手势只有一种含义。

| Axis / 方向 | Meaning / 含义 | Motion / 动效 |
| --- | --- | --- |
| Left / right · 左右 | Level one only: move between the modules Clock, Photos, Pixel, Lyrics, Settings. 仅一级页面：在表盘、照片、像素、歌词、设置之间切换。 | Horizontal slide, 280 ms. 横向滑动。 |
| Up / down · 上下 | Same level: next face, photo, work, lyric style, settings group; page through a list. 同级切换：表盘、照片、作品、歌词样式、设置组；列表内翻页。 | Vertical slide, 240 ms. 纵向滑动。 |
| Tap · 轻点 | Open the module's quick sheet. 打开当前模块的快捷页。 | Sheet pushes in from the right, 300 ms. 从右侧推入。 |
| Hold · 长按 (620 ms) | Go straight to the module's settings (Photos: album list). 直达模块设置（照片为相簿列表）。 | Push. 推入。 |
| Back key / right swipe · 返回键 / 右滑 | Return one level, to the real entry point. 返回上一级、回到真实入口。 | Pop, 260 ms. 退出。 |

| Module / 模块 | Tap / 轻点 | Hold / 长按 |
| --- | --- | --- |
| Clock 表盘 | Face list with previews and names; gear at top right → face settings. 带预览与名称的表盘列表，右上齿轮进入表盘设置。 | Face settings: date format (cycles, incl. yyyy-mm-dd), 24-hour switch, °C/°F. 表盘设置：日期格式循环、24 小时制开关、温度单位。 |
| Photos 照片 | Four tiles: My photos, Now playing, Single/Slideshow, Photo settings. 四格：我的照片、当前播放、单张/幻灯片、照片设置。 | Now playing album list. 当前播放相簿列表。 |
| Pixel 像素 | Play categories; gear → pixel settings. 播放分类，右上齿轮进入设置。 | Pixel settings: duration (play once, 3–60 s), border. 播放时长与边框。 |
| Lyrics 歌词 | Lyric styles; gear → playback settings. 歌词样式，右上齿轮进入播放设置。 | Fixed style or Auto mix, one page. 固定样式或自动混合，一页完成。 |
| Settings 设置 | – | – |

Settings is a vertical carousel of seven groups, each one screen: Sound, Display, RGB lights, Connection, Time, Timers, System. Switches, steppers, segments and cycling values apply in place. Only six items open a second level: sound preset, set clock, timer details, language, device info, factory reset.

设置为上下轮播的七组，每组一屏：声音、显示、RGB 灯光、连接、时间、定时、系统。开关、加减、分段、循环值就地生效；只有声音预设、手动校时、定时详情、语言、设备信息、恢复出厂进入二级页。

RGB group / RGB 组: row 1 power + brightness (− / +), row 2 Static | Animated, row 3 five swatches (static) or Breathe / Flow + speed (animated). 第一行开关与亮度，第二行静态/动态，第三行五色块或预设灯效与速度。

### Position / 位置提示

| What / 什么 | Shape / 形式 | When / 何时 |
| --- | --- | --- |
| Same level · 同级 | Vertical rail at the right edge, lime thumb on a track. 屏幕右侧竖向位置条，青柠色滑块。 | Always on lists and settings; on clock, photo, pixel and lyrics pages it floats in after an up/down switch, holds 0.9 s and fades in 0.6 s. 列表与设置常驻；四个内容页上下切换后浮现 0.9 秒，再 0.6 秒淡出。 |
| Module · 模块 | Capsule at the top: module glyph, name and five dots in the module hue. 顶部胶囊：模块图标、名称与五格点，使用模块色。 | One feedback period after a left/right swipe. 左右切换后显示一个反馈周期。 |

There is no horizontal page bar: up/down is the same-level axis, so its indicator is vertical. 不再使用底部横条：上下是同级方向，提示也竖向排列。

## 2. Frames / 标准框

| Frame / 框 | Geometry (px) / 尺寸 | Use / 用途 |
| --- | --- | --- |
| Full screen 全屏 | 160 × 128 | Clock, photo, pixel, lyrics content. 内容页。 |
| List 列表 | Header 32; rows 44 at y 34 and 80; gap 2; position rail x 157 | Selection lists, module settings. 选择列表与模块设置。 |
| Grid 宫格 | Cells 75 × 44, gap 2 | Photo tiles, photo grid. 照片四格与照片宫格。 |
| Settings panel 设置面板 | Title band 24; rows 34 at y 24, 59, 94 | Seven settings groups. 七个设置组。 |
| Feedback 反馈 | Toast capsule 148 wide at bottom; knob meter 52 wide at right; module capsule top centre | Overlays. 浮层。 |
| Position rail 位置条 | 2 px wide at x 157; thumb = height ÷ items | Same-level position. 同级位置。 |

Header / 顶栏: back key 36 × 32 at left, gear 36 × 32 at right, title from x 38. The mute badge has one fixed place (134, 2) on every page; only a gear moves it left. 返回键与齿轮各 36 × 32；静音标记全局固定在 (134, 2)，仅有齿轮时左移。

## 3. Touch targets and safe area / 热区与安全区

- Minimum target 32 × 32 px (≈ 7 mm); list rows 44 px (≈ 9.6 mm); settings rows 34 px (≈ 7.4 mm). 最小热区 32 px，列表行 44 px，设置行 34 px。
- Targets never overlap; the visual card is inset 1 px inside its target so neighbours read as separate. 热区互不重叠，视觉卡片内缩 1 px。
- Edge targets run to the screen edge (Fitts): the five swatches share the full 160 px as contiguous 32 px targets. 贴边目标延伸到屏幕边缘，五个色块共用 160 px。
- Safe area gradient / 安全区梯度: outer 2 px guard (no essential ink), 4 px card inset, 6 px text inset. 外沿 2 px 不放关键内容，卡片 4 px，文字 6 px。
- Blank space never selects the focused item; a tap only counts if press and release land on the same target. 空白不选择焦点；按下与抬起须在同一目标。
- Destructive actions (factory reset) use the danger colour, a chevron to a second level and a two-step confirmation. 危险操作使用警示色并二次确认。

## 4. Type and icons / 字体与图标

- One size: BarToo Pixel at 1× (16 px cell). Never scaled down. Integer 2×–4× only for clock numerals and the lyric line. 统一 1× 点阵字；仅表盘数字与歌词主句使用 2×–4×。
- A label takes one line, or two lines in the same target. Longer copy pages through two-line frames every 2.4 s with frame marks. 标签一行或同一热区两行；更长时每 2.4 秒分段显示。
- Setting rows: label and value on one line when they fit; otherwise label on line 1 and value on line 2. Values never truncate. 设置行放不下时标签在上、数值在下，数值不截断。
- A break inside a Latin or Cyrillic word draws a 3 px hyphen; CJK and Thai break without one. 拉丁、西里尔单词内断行绘制连字符；中日韩与泰文不加。
- Icons: 16 px grid, 2 px round strokes, centred in their target. Chevron = opens a page; up/down chevron = cycles in place; switch = on/off. 图标 16 px、2 px 圆角描边；› 表示进入下一级，⇕ 表示就地循环，开关表示开/关。

## 5. Colour: Pixel Glow / 配色：像素微光

| Token | Hex | Role / 用途 |
| --- | --- | --- |
| bg | `#0b0c10` | Near-black glass, screen base L0. 近黑玻璃底。 |
| surface | `#15171c` | Tiles, segment tracks L1. 宫格、分段轨道。 |
| raised | `#20232a` | Buttons, capsules, overlays L2. 按钮、胶囊、浮层。 |
| line | `#2c3039` | Hairlines between rows. 行间细线。 |
| track | `#3d424d` | Switch off, rails. 关闭态与轨道。 |
| text | `#f6f2ea` | Warm white text (≥ 7:1). 暖白正文。 |
| muted | `#a9a498` | Secondary text (≥ 4.5:1). 次要文字。 |
| selection | `#232c10` | Focus pill tint. 焦点胶囊底色。 |
| accent | `#c6f432` | Electric lime: values, active fills, rails. 电光青柠强调色。 |
| ink | `#141a05` | Text on lime fills (≥ 7:1). 青柠底上的文字。 |
| danger | `#ff7b6b` | Destructive actions, mute badge. 危险操作、静音标记。 |
| dim | `#15171c` | Unlit dot-matrix cells. 未点亮的点阵格。 |

Highlight ladder / 高亮色阶: idle rows sit on the glass with hairlines → focus (lime-tinted pill, 2 px lime bar, lime text) → selected (lime disc with check) → active (solid lime fill with ink text). 常态行直接在玻璃底上、以细线分隔 → 焦点胶囊 → 已选圆形勾 → 激活实心青柠。

Module hues / 模块色: Clock amber `#ffb547`, Photos coral `#ff8a70`, Pixel violet `#a78bfa`, Lyrics pink `#ff6fb1`, Settings cyan `#4fd9e8`. Used for the module capsule, module glyphs and small markers, never for body text. 用于模块胶囊、模块图标与小标记，不用于正文。

Clock numerals are a 5 × 7 dot matrix in lime over unlit `dim` cells; the colon blinks with the seconds. There are no gradients or blurs: every pixel is a solid colour, so the panel shows two-colour glyphs. 表盘大数字为 5 × 7 圆点阵，未点亮格为暗色，冒号随秒闪烁。不使用渐变和模糊，每个像素都是实色。

`behavior.appearance` can retune accent, text, muted and selection; the rest stay fixed so contrast holds. 规范后台可调四个角色色，其余保持固定以保证对比度。

## 6. Motion / 动效

- Page changes are springs (Motion) sampled on the native grid in whole pixels, so they stay crisp like a real LCD. 页面切换为弹簧动效（Motion），按整像素采样到原生网格。
- Module slides 0.32 s, bounce 0.14; same-level slides 0.28 s, bounce 0.12; push 0.34 s, pop 0.28 s; a page change without direction fades in 0.16 s. 模块横滑 0.32 秒，同级纵滑 0.28 秒，推入 0.34 秒，退出 0.28 秒，无方向的换页淡入 0.16 秒。
- Overlays spring in from their edge (capsule from the top, knob meter from the right, toast from the bottom), hold for 75% of their time, then fade. 浮层从所在边缘弹入，停留 75% 后淡出。
- Press feedback: the pressed target takes a lime tint until release or until the finger moves. 按下即显示青柠高亮，移动或抬起即消失。
- The front-panel screen only fades, because it is also a touch surface. 机身小屏只做淡入，避免热区移动。
- `prefers-reduced-motion` turns transitions and entrances off. 系统减弱动态时关闭过渡与入场动效。

## 7. Language self-check / 多语言自查

`tests/lcd-standard.test.mjs` renders every reachable list, sheet and settings group in all 19 locales and walks every label frame. It fails when text is scaled, truncated or crosses the 2 px guard. When it fails, first shorten the translation in `src/device/device-labels.js`, then adjust layout.

自查测试在 19 种语言下渲染所有可达列表、快捷页和设置组并遍历每个分段，出现缩小、截断或越过 2 px 外沿即失败。失败时先在 `device-labels.js` 精简译文，再调整布局。

## 8. Review checklist (HIG-style) / 审查清单

- [ ] Each gesture keeps its meaning on every page. 每个手势在各页含义一致。
- [ ] Every target ≥ 32 px, no overlaps, blank space inert. 热区达标、不重叠、空白无动作。
- [ ] Text at 1×, no truncation, values complete in all 19 languages. 1× 字、不截断、19 语数值完整。
- [ ] Contrast: text ≥ 7:1, secondary and accent ≥ 4.5:1. 对比度达标。
- [ ] One accent per screen state; colour never the only signal (switch position, check mark, segment fill). 状态不只靠颜色。
- [ ] Second levels only where a list is unavoidable; back returns to the real entry. 二级页最少，返回回到真实入口。
- [ ] Motion explains direction (module = horizontal, same level = vertical, depth = push/pop). 动效表达方向。
- [ ] Position indicators follow the axis: same level on the vertical rail, module in the top capsule. 位置提示与方向一致：同级用竖向位置条，模块用顶部胶囊。
- [ ] Simulated observations are labelled separately from hardware observations. 模拟观察与样机观察分开记录。
