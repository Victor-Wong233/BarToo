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
| Up / down · 上下 | Same level: next face, photo, work, lyric style, settings group. In a list the finger drags the list itself (see Scrolling). 同级切换：表盘、照片、作品、歌词样式、设置组；列表中手指直接拖动列表（见“滚动”）。 | Vertical slide, 240 ms; lists follow the finger. 纵向滑动；列表跟手。 |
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
| Scroll bar · 滑动条 | 2 px bar at x 157; thumb length = visible share of the list, thumb position = scroll offset; an overscroll shortens the thumb. x 157 处 2 px 滑动条：滑块长度为可见比例，位置为滚动量，越界时滑块缩短。 | Lists that are longer than the screen. 超过一屏的列表。 |
| Carousel dots · 轮播点 | A vertical column of 3 px dots at the right edge; the current screen is an 8 px lime bar. 右侧竖排 3 px 圆点，当前屏为 8 px 青柠竖条。 | Pages split into whole screens: settings groups (always on), and the face, photo, work and lyric-style screens (float in after an up/down switch, hold 0.9 s, fade in 0.6 s). 按整屏划分的功能：设置组常驻；表盘、照片、作品、歌词样式上下切换后浮现 0.9 秒，再 0.6 秒淡出。 |
| Level · 层级 | Wireframe hierarchy: level one is the bare screen; a settings group is an outlined frame with its name on the top edge; list headers show a rising three-bar gradient with the levels reached lit in the module hue. 线框分级：一级为整屏；设置组是带标题的线框；列表页头显示三格递增的层级梯度，已到达的层级以模块色点亮。 | Settings groups and every list header. 设置组与所有列表页头。 |
| Module · 模块 | Capsule at the bottom: module glyph, name and five dots in the module hue. 底部胶囊：模块图标、名称与五格点，使用模块色。 | One feedback period after a left/right swipe. 左右切换后显示一个反馈周期。 |

There is no horizontal page bar: up/down is the same-level axis, so its indicators are vertical. Switching watch faces shows no text overlay; the face itself is the feedback. 不使用底部横条：上下是同级方向，提示也竖向排列。切换表盘不弹文字浮层，表盘本身就是反馈。

## 2. Frames / 标准框

| Frame / 框 | Geometry (px) / 尺寸 | Use / 用途 |
| --- | --- | --- |
| Full screen 全屏 | 160 × 128 | Clock, photo, pixel, lyrics content. 内容页。 |
| List 列表 | Header 32; rows 32 from y 32, no gap (three rows visible); scroll bar x 157 | Selection lists, module settings. 选择列表与模块设置。 |
| Grid 宫格 | Cells 75 × 44 from y 32, gap 2 | Photo tiles, photo grid. 照片四格与照片宫格。 |
| Settings panel 设置面板 | Title band 24; group frame x 2–152, y 24–127; rows 32 at y 26, 59, 92; dots x 156 | Seven settings groups. 七个设置组。 |
| Feedback 反馈 | Toast capsule 148 wide at bottom; knob meter 52 wide at right; module capsule bottom centre | Overlays. 浮层。 |
| Scroll bar / dots 滑动条与轮播点 | 2 px bar at x 157 / 3 px dots at x 156 | Position in a list / among screens. 列表位置 / 整屏位置。 |

Header / 顶栏: back key 36 × 32 at left, gear 36 × 32 at right (icon only, no disc; the target keeps its size), level bars from x 38, title from x 48. The mute badge has one fixed place (134, 2) on every page; only a gear moves it left. 返回键与齿轮各 36 × 32（只画图标、不画圆底，热区不变）；静音标记全局固定在 (134, 2)，仅有齿轮时左移。

## 3. Touch targets and safe area / 热区与安全区

- Minimum target 32 × 32 px (≈ 7 mm); list rows and settings rows 32 px; grid cells 44 px. 最小热区 32 px，列表行与设置行 32 px，宫格 44 px。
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
- Icons: 12 × 12 one-colour pixel bitmaps drawn in whole pixels inside a 16 px box, centred in their target; one style, coloured by role (text, module hue, lime, danger). Chevron = opens a page; up/down arrows = cycles in place; switch = on/off. 图标为 12 × 12 单色像素位图（整像素绘制，居中于 16 px 框和热区），统一风格，按角色着色；› 表示进入下一级，上下箭头表示就地循环，开关表示开/关。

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
- Overlays spring in from their edge (module capsule and toast from the bottom, knob meter from the right), hold for 75% of their time, then fade. 浮层从所在边缘弹入（模块胶囊与提示从底部，旋钮从右侧），停留 75% 后淡出。
- List scrolling follows the finger, then glides on a spring (stiffness 170, damping 26) that starts at the release velocity and rests on a row. 列表滚动跟手，松手后以初速度进入弹簧滑行并停在整行。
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
- [ ] Position indicators follow the concept: scroll bar for continuous lists, carousel dots for whole screens, module in the bottom capsule. 位置提示与概念一致：连续列表用滑动条，整屏用轮播点，模块用底部胶囊。
- [ ] Simulated observations are labelled separately from hardware observations. 模拟观察与样机观察分开记录。
