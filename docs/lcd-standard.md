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
| Up / down · 上下 | Same level: next face, photo, work, lyric theme, settings group. In a list the finger drags the list itself (see Scrolling). 同级切换：表盘、照片、作品、歌词主题、设置组；列表中手指直接拖动列表（见“滚动”）。 | Vertical slide, 240 ms; lists follow the finger. 纵向滑动；列表跟手。 |
| Tap · 轻点 | Open the module's local popup over the content. 在内容上打开当前模块的局部弹窗。 | Popup rises over the content. 弹窗浮起覆盖内容。 |
| Tap outside a popup · 点弹窗外 | Close the popup. 关闭弹窗。 | Pop. 退出。 |
| Hold · 长按 (620 ms) | Go straight to the module's settings (Photos: album list). 直达模块设置（照片为相簿列表）。 | Push. 推入。 |
| Back key / right swipe · 返回键 / 右滑 | Sub pages: return one level, to the real entry point. 子页：返回上一级、回到真实入口。 | Pop, 260 ms. 退出。 |

| Module / 模块 | Tap / 轻点 | Hold / 长按 |
| --- | --- | --- |
| Clock 表盘 | Untitled face list popup, current face checked; gear at top right → face settings. 无标题表盘列表弹窗，勾选当前款，右上齿轮进入表盘设置。 | Face settings: 24-hour switch; date format and °C/°F open option lists. 表盘设置：24 小时制开关；日期格式、温度单位进入选项列表。 |
| Photos 照片 | Top overlay with four colour icons, no text: albums, album now playing, single/slideshow toggle, settings. 顶部浮层四个无文字彩色图标：相簿、当前播放相簿、单张/幻灯片切换、设置。 | Now playing album list. 当前播放相簿列表。 |
| Pixel 像素 | Three items: My works, Recommended, Pixel settings. 三项：我的创作、推荐、像素设置。 | Pixel settings: duration (play once, 3–60 s), border. 播放时长与边框。 |
| Lyrics 歌词 | Lyric theme popup; gear → playback settings. 歌词主题弹窗，右上齿轮进入播放设置。 | Fixed style or Auto mix, one page. 固定样式或自动混合，一页完成。 |
| Settings 设置 | – | – |

Popups / 弹窗: no title and no back key; a tap anywhere outside closes the popup. The face and lyric popups carry the shared settings gear, always at the top right (target 36 × 32 at x 124). Sub pages keep a centred title without an icon and a small back mark whose target stays 36 × 32. 弹窗不显示标题和返回键，点弹窗以外任意处关闭；表盘与歌词弹窗带统一的设置齿轮，固定在右上角（热区 36 × 32，x 124）。子页保留居中标题、不加图标，返回标记缩小但热区仍为 36 × 32。

Settings is a vertical carousel of seven groups, each one screen: Sound, Display, RGB lights, Connection, Time, Timers, System. Groups carry no title; icons and blocks explain them. A group with one item is one large block; other rows are rounded colour cards, vertically centred. Switches, steppers and segments apply in place. Option rows with text on both sides show no value on the right, only a chevron, and open an option list. Functions the physical controls already do (volume, mute, light on/off and brightness, source, screen on/off) are not in settings; they only show button feedback.

设置为上下轮播的七组，每组一屏：声音、显示、RGB 灯光、连接、时间、定时、系统。各组不显示组名，用图标和色块说明功能；单项组为一个大块，其余为垂直居中的圆角色块行。开关、加减、分段就地生效；左右都有文字的选项行右侧不显示当前值，只留 ›，点行进入选项列表。实体按键与旋钮能完成的功能（音量、静音、灯光开关与亮度、音源、亮屏/息屏）不列入设置，只做按键反馈。

RGB group / RGB 组: row 1 Static | Animated, row 2 five swatches (static) or Breathe / Flow + speed (animated). 第一行静态/动态，第二行五色块或预设灯效与速度。

### Scrolling / 滚动

A page that holds only list rows is one continuous strip. 只有列表项的页面是一条连续的长条。

- The list follows the finger 1:1. Past either end it stretches like a rubber band that tends to 24 px. 列表 1:1 跟手；越过两端时像橡皮筋一样拉伸，最多约 24 px。
- On release the list keeps the finger's speed (measured over the last 80 ms), glides about a third of a second further on a spring and rests on a whole row. A slow drag held before release does not glide. 松手时沿用最后 80 ms 的手指速度，用弹簧再滑行约三分之一秒，停在整行上；慢拖后停住再松手则不滑行。
- A drag never moves the focus and never selects. Touching a gliding list stops it without a tap. 拖动不移动焦点、不触发选择；触碰滑行中的列表只会让它停下。
- Only rows fully inside the viewport are touch targets; a row cut by an edge stays drawn but is inert. 只有完整显示的行才有热区，被边缘切开的行只显示、不响应。
- Keys and the encoder still move the focus one row; the list scrolls smoothly to keep it in view. 按键与旋钮仍逐行移动焦点，列表平滑滚动保持其可见。

### Position / 位置提示

Two indicators, two concepts. 两种提示，对应两种概念。

| What / 什么 | Shape / 形式 | When / 何时 |
| --- | --- | --- |
| Scroll bar · 滑动条 | 1 px line at x 157; thumb length = visible share of the list, thumb position = scroll offset; an overscroll shortens the thumb. x 157 处 1 px 细线：滑块长度为可见比例，位置为滚动量，越界时滑块缩短。 | Lists that are longer than the screen. 超过一屏的列表。 |
| Carousel dots · 轮播点 | A vertical column of 2 px dots at x 156, pitch 4; the current screen is a 2 × 5 lime bar. x 156 处竖排 2 px 小点，间距 4，当前屏为 2 × 5 青柠短条。 | Settings groups (always on); photo, work and lyric-theme screens (float in after an up/down switch, then fade). Faces show none. 设置组常驻；照片、作品、歌词主题上下切换后浮现再淡出；表盘不显示。 |
| Module · 模块 | A row of 2 px dots at the bottom (y 121); the current module is a 6 × 2 bar in its hue. No name, no glyph. 底部 y 121 一排 2 px 小点，当前模块为模块色 6 × 2 短条，不显示名称与图标。 | One feedback period after a left/right swipe. 左右切换后显示一个反馈周期。 |

Indicators stay as small as they can while still visible. Switching watch faces shows no text overlay and no dots; the face itself is the feedback. 位置提示在可见前提下尽量小。切换表盘不弹文字、不显示轮播点，表盘本身就是反馈。

## 2. Frames / 标准框

| Frame / 框 | Geometry (px) / 尺寸 | Use / 用途 |
| --- | --- | --- |
| Full screen 全屏 | 160 × 128 | Clock, photo, pixel, lyrics content. 内容页。 |
| List 列表 | Header 32; rows 32 from y 32, no gap (three rows visible); scroll bar x 157 | Selection lists, module settings. 选择列表与模块设置。 |
| Popup 弹窗 | Raised sheet from y 28 over the content, rows 32 from y 32; gear 36 × 32 at x 124 | Face, pixel and lyric-theme popups. 表盘、像素、歌词主题弹窗。 |
| Photo overlay 照片浮层 | Raised panel y 0–44; four icon keys 38 × 36 at x 4, 42, 80, 118, y 4 | Photo popup. 照片弹窗。 |
| Grid 宫格 | Cells 75 × 44 from y 32, gap 2 | Photo grid. 照片宫格。 |
| Settings panel 设置面板 | No title; rows 32 with 4 gap, vertically centred, x 4–150; one-item groups a 146 × 92 block at y 18; dots x 156 | Seven settings groups. 七个设置组。 |
| Feedback 反馈 | Text toast: capsule at bottom. Icon toast: 36 × 24 capsule at (62, 98). Knob meter: 92 × 22 capsule at (34, 100) with icon, 48 px bar and value | Overlays. 浮层。 |
| Scroll bar / dots 滑动条与轮播点 | 1 px line at x 157 / 2 px dots at x 156 | Position in a list / among screens. 列表位置 / 整屏位置。 |

Header / 顶栏 (sub pages only): small back mark in a 36 × 32 target at left; title centred when it fits in 88 px, otherwise from x 36; no icon, level bars or rule. The mute badge sits at (142, 0) on every page, and at (110, 0) where the gear is shown. 仅子页有顶栏：左侧小返回标记，热区 36 × 32；标题能放进 88 px 时居中，否则从 x 36 起排；不加图标、层级梯度和分隔线。静音标记全局在 (142, 0)，有齿轮时在 (110, 0)。

## 3. Touch targets and safe area / 热区与安全区

- Minimum target 32 × 32 px (≈ 7 mm); list rows and settings rows 32 px; grid cells 44 px; photo overlay keys 38 × 36. 最小热区 32 px，列表行与设置行 32 px，宫格 44 px，照片浮层图标键 38 × 36。
- Targets never overlap; the visual card is inset 1 px inside its target so neighbours read as separate. 热区互不重叠，视觉卡片内缩 1 px。
- Edge targets run to the screen edge (Fitts): the five swatches share the full 160 px as contiguous 32 px targets. 贴边目标延伸到屏幕边缘，五个色块共用 160 px。
- Safe area gradient / 安全区梯度: outer 2 px guard (no essential ink), 4 px card inset, 6 px text inset. 外沿 2 px 不放关键内容，卡片 4 px，文字 6 px。
- Blank space never selects the focused item; a tap only counts if press and release land on the same target. 空白不选择焦点；按下与抬起须在同一目标。
- Destructive actions (factory reset) use the danger colour, a chevron to a second level and a two-step confirmation. 危险操作使用警示色并二次确认。

## 4. Type and icons / 字体与图标

- Body text: the 12 px LCD strike at 1× (Han glyphs 12 px wide on the 16-row line; scripts it lacks fall back to Unifont). Never scaled down. Integer 2×–4× only for clock numerals and the lyric line. 正文统一 1× 的 12 px 点阵字（汉字宽 12 px，缺字回退 Unifont）；仅表盘数字与歌词主句使用 2×–4×。
- Breathing room: Han, kana and Hangul get 1 px of tracking between neighbours (13 px pitch), so a line reads as separate characters rather than a block. 呼吸感：相邻的汉字、假名、谚文之间多留 1 px（字距 13 px），一行字不再挤成一块。
- Caption size: secondary values (setting values, timer times, meter numbers, counters, clock-face captions) are muted and use the 10 px Latin strike when it covers the whole string (digits 7 rows instead of 8). Any Han or other uncovered character keeps the whole string at 12 px; Han never goes below 12 px. 次要字号：设置值、定时时间、数值、计数和表盘说明文字用次要色，整段都能用 10 px 拉丁字形时才改用 10 px（数字 7 行高）；含汉字等未覆盖字符时整段保持 12 px，汉字不低于 12 px。
- Regional forms: Traditional Chinese and Japanese draw Han in their own regional shapes from sparse tables over the Simplified strike. 地区字形：繁体中文和日文从稀疏字表取各自地区写法的汉字。
- One accent per row: values never take the lime; only the cycle arrows, switches and the focused label do. 一行一个强调：数值不再用青柠色，只有循环箭头、开关和焦点标签使用。
- A label takes one line, or two lines in the same target. Longer copy pages through two-line frames every 2.4 s with frame marks. 标签一行或同一热区两行；更长时每 2.4 秒分段显示。
- Setting rows: label and value on one line when they fit; otherwise label on line 1 and value on line 2. Values never truncate. 设置行放不下时标签在上、数值在下，数值不截断。
- A break inside a Latin or Cyrillic word draws a 3 px hyphen; CJK and Thai break without one. 拉丁、西里尔单词内断行绘制连字符；中日韩与泰文不加。
- Icons: 12 × 12 colour pixel bitmaps in `src/device/lcd/icons.js`, drawn in whole pixels inside a 16 px box and centred in their target. The style is modern and slightly futuristic: a cyan/violet base with lime, amber and coral highlights from a small fixed palette. Structural marks (back, chevron, check, plus, minus) stay one colour and small. An icon is drawn one-colour grey when its function is off or waiting (for example Bluetooth not connected). Chevron = opens a page or option list; switch = on/off. 图标为 `src/device/lcd/icons.js` 中的 12 × 12 彩色像素位图，整像素绘制，居中于 16 px 框和热区；风格现代偏未来：青/紫为底色，配少量青柠、琥珀、珊瑚高光，取自固定小色板。返回、›、勾、加减等结构标记保持单色且小。功能关闭或等待中（如蓝牙未连接）时图标改为单色灰。› 表示进入下一级或选项列表，开关表示开/关。
- Prefer icons to words: feedback for the physical controls is icon-only (mute, light, source, track, Bluetooth, sync); the photo overlay has no text. 优先用图标代替文字：实体按键反馈只用图标（静音、灯光、音源、切歌、蓝牙、同步）；照片浮层不显示文字。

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
- Overlays spring in from the bottom edge (module dots, toasts and the knob meter), hold for 75% of their time, then fade. 浮层从底部弹入（模块轮播点、提示和旋钮浮层），停留 75% 后淡出。
- List scrolling follows the finger, then glides on a spring (stiffness 170, damping 26) that starts at the release velocity and rests on a row. 列表滚动跟手，松手后以初速度进入弹簧滑行并停在整行。
- Press feedback: the pressed target takes a lime tint until release or until the finger moves. 按下即显示青柠高亮，移动或抬起即消失。
- The front-panel screen only fades, because it is also a touch surface. 机身小屏只做淡入，避免热区移动。
- `prefers-reduced-motion` turns transitions and entrances off. 系统减弱动态时关闭过渡与入场动效。

## 7. Language self-check / 多语言自查

`tests/lcd-standard.test.mjs` renders every reachable list, popup and settings group in all 19 locales and walks every label frame. It fails when text is scaled, truncated or crosses the 2 px guard. When it fails, first shorten the translation in `src/device/device-labels.js`, then adjust layout.

自查测试在 19 种语言下渲染所有可达列表、弹窗和设置组并遍历每个分段，出现缩小、截断或越过 2 px 外沿即失败。失败时先在 `device-labels.js` 精简译文，再调整布局。

## 8. Review checklist (HIG-style) / 审查清单

- [ ] Each gesture keeps its meaning on every page. 每个手势在各页含义一致。
- [ ] Every target ≥ 32 px, no overlaps, blank space inert. 热区达标、不重叠、空白无动作。
- [ ] Text at 1×, no truncation, values complete in all 19 languages. 1× 字、不截断、19 语数值完整。
- [ ] Contrast: text ≥ 7:1, secondary and accent ≥ 4.5:1. 对比度达标。
- [ ] One accent per screen state; colour never the only signal (switch position, check mark, segment fill). 状态不只靠颜色。
- [ ] Second levels only where a list is unavoidable; back returns to the real entry. 二级页最少，返回回到真实入口。
- [ ] Motion explains direction (module = horizontal, same level = vertical, depth = push/pop). 动效表达方向。
- [ ] Position indicators follow the concept and stay small: scroll line for continuous lists, carousel dots for whole screens, bottom dots for modules. 位置提示与概念一致且尽量小：连续列表用细线，整屏用轮播点，模块用底部小点。
- [ ] Nothing in settings repeats a physical control. 设置中不重复实体按键已有的功能。
- [ ] Simulated observations are labelled separately from hardware observations. 模拟观察与样机观察分开记录。
