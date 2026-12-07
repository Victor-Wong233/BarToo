# LCD interaction and visual standard / 屏幕交互与视觉规范

Spec 0.4.0 · round 1.0 · 160 × 128 px, 1.77 in, about 0.22 mm per pixel.
Source of truth for behavior: `public/spec/features.json`. Tokens: `src/device/lcd-theme.js`.
Self-checks: `tests/lcd-standard.test.mjs` (contrast, target size, text fit in 19 languages).
Renderer: Preact components written as htm templates in `src/device/screen.js` and `src/device/lcd/`, rendered to one SVG string at 160 × 128 (same output in the browser and in Node tests). Motion drives the page and overlay springs in `src/device/lcd-raster.js`.

规范 0.4.0 · 第 1.0 轮 · 160 × 128 像素，1.77 英寸，每像素约 0.22 mm。
行为以 `public/spec/features.json` 为准；视觉变量在 `src/device/lcd-theme.js`；自查测试为 `tests/lcd-standard.test.mjs`（对比度、热区、19 种语言文字落位）。
渲染：`src/device/screen.js` 与 `src/device/lcd/` 中用 Preact + htm 编写的组件，输出 160 × 128 的 SVG 字符串（浏览器与 Node 测试一致）；`src/device/lcd-raster.js` 用 Motion 驱动页面与浮层的弹簧动效。

---

## 1. Navigation model / 导航模型

One spatial model, so every gesture has one meaning. / 一套空间模型，每个手势只有一种含义。

| Axis / 方向 | Meaning / 含义 | Motion / 动效 |
| --- | --- | --- |
| Left / right · 左右 | Level one only: move between the modules Clock, Photos, Pixel, Lyrics, Settings. 仅一级页面：在表盘、照片、像素、歌词、设置之间切换。 | Horizontal slide, 280 ms. 横向滑动。 |
| Up / down · 上下 | Same level: next face, photo, work, lyric effect, settings group. In a list the finger drags the list itself (see Scrolling). 同级切换：表盘、照片、作品、歌词效果、设置组；列表中手指直接拖动列表（见“滚动”）。 | Vertical slide, 240 ms; lists follow the finger. 纵向滑动；列表跟手。 |
| Tap · 轻点 | Open the module's entry: the manage overlay (Photos, Clock, Pixel) or the lyric effect list. 打开当前模块的入口：管理浮层（照片、表盘、像素）或歌词效果列表。 | Overlay rises / push. 浮层浮起 / 推入。 |
| Tap outside an overlay · 点浮层外 | Close the overlay. 关闭浮层。 | Pop. 退出。 |
| Hold · 长按 (620 ms) | Photos: the playing album list; Clock and Pixel: the same overlay as a tap; Lyrics: the effect list. 照片为当前播放相簿列表；表盘与像素同轻点打开管理浮层；歌词为效果列表。 | Push. 推入。 |
| Back key / right swipe · 返回键 / 右滑 | Sub pages: return one level, to the real entry point. 子页：返回上一级、回到真实入口。 | Pop, 260 ms. 退出。 |

| Module / 模块 | Tap / 轻点 | Hold / 长按 |
| --- | --- | --- |
| Clock 表盘 | Manage overlay with four icons: face list (a rounded square screen showing a digital time), temperature unit (the unit alone, °C or °F; a tap switches it, default °C), hour cycle (a clock reading 24 or 12; a tap switches it and says "Now 24-hour" / "Now 12-hour" under the sheet) and date format (calendar → the Date format list: nine, yyyy-mm-dd by default, dd-mm-yyyy, mm-dd-yyyy and the same three orders with dots or slashes). The face list checks the current face; its header's right key is delete: delete mode turns the key red and puts a trash mark on each row instead of the check. 管理浮层四个图标：表盘列表（正方形圆角屏幕内显示数字时间）、温度单位（只显示单位字符 °C／°F，点按切换，默认摄氏度）、时间制（时钟内 24 或 12，点按切换并在浮层下方提示「当前为 24 小时制／12 小时制」）、日期格式（日历，进入「日期格式」列表：九种，默认 yyyy-mm-dd，另有 dd-mm-yyyy、mm-dd-yyyy 及以点号、斜杠分隔的同样三种顺序）。表盘列表以对勾标记当前款，顶栏右侧为删除键：进入删除模式后删除键变红，各行末尾对勾改为删除标记。 | The same overlay. 同轻点。 |
| Photos 照片 | Top overlay with four large icons in one filled style (2 px strokes, rounded corners), no text, no tiles and no selected mark: album (stacked photos), play this album (photo with a play badge), play mode (single, loop, shuffle; a tap cycles it and the icon shows the current mode), settings (gear). 顶部浮层四个同一圆角实心风格（2 px 线宽）的大号图标，无文字、无底色框、无选中标记：相簿（叠放照片）、播放当前相簿（照片加右下角播放标记）、播放模式（单张、循环、随机轮换，图标显示当前模式）、设置（齿轮）。 | Now playing album list. 当前播放相簿列表。 |
| Pixel 像素 | Manage overlay with three icons: source (a person for My creations, a heart for Recommended; a tap switches it and says which under the sheet), play time (a round clock with a play triangle at the bottom right → play time list) and play border (picture frame → border page). 管理浮层三个图标：来源（我的创作为个人头像、推荐为爱心，点按切换并在浮层下方提示）、播放时长（圆形时钟右下角带播放三角，进入时长列表）、播放边框（画框，进入边框页）。 | The same overlay. Play border: 2 × 2 screen-shaped 50 × 40 previews, eight styles, no names, whole-screen paging with dots; the middle 1:1 pixel area is a grey pixel placeholder so the border stands out; none by default, the chosen one outlined in the theme highlight (no check). 同轻点。播放边框：2 × 2 屏幕比例 50 × 40 预览，八种，无名称，整屏切换加轮播点；中间 1:1 像素区为灰度像素缺省图标以突出边框；默认无边框，选中项为主题色高亮边框（不加对勾）。 |
| Lyrics 歌词 | Lyric effects sub page: five effects, then Mixed as the last row (a new effect on each track); no gear. 歌词效果子页：五种效果，最后一项为混合效果（每首换一种）；不设齿轮。 | The same list. 同一列表。 |
| Settings 设置 | – | – |

Shared header / 统一顶栏: every sub page, including the face list and lyric effects, has the same top bar: a 24 px band with a thin one-pixel back chevron in a 36 × 24 target at the left, a centred title, and a right key in a 36 × 24 target at x 124 only where the page needs one (delete on the face list, multi-select inside an album), mirrored about the centre; back and the right key share the 12 px box. No page has a settings gear any more. The title band between them is blank: a tap there does nothing. 所有子页（含表盘列表、歌词效果）使用同一顶栏：顶栏高 24 px；左侧为 1 px 细线返回标记，热区 36 × 24；标题居中；只有需要时右侧 x 124 处放一个按键（表盘列表的删除、相簿内的多选），热区 36 × 24，与返回左右对称，同在 12 px 框内。所有页面不再设设置齿轮。两者之间的标题区为空白，点按不响应。

Manage overlay / 管理浮层: Photos, Clock and Pixel share the photo overlay (sheet at (7, 6), 146 × 44, large 24 px icons, centred in 36 px keys). The icons share keylines so they read the same size: circles 20 px across, squares 18 px, landscape shapes 20 × 16 and glyphs 16 px tall, all at a 2 px weight. Keys that switch in place (photo play mode, temperature unit, hour cycle, pixel source) show the new state as the icon, keep the sheet open and say it in a text toast under the sheet; a tap outside the sheet closes it. With the sound muted the mute badge moves to (142, 52), just below the sheet's right end. Lyrics have one thing to manage, so they skip the overlay. 照片、表盘、像素共用照片浮层（(7, 6) 处 146 × 44 面板，24 px 大图标居中于 36 px 键）。图标按统一的视觉尺寸绘制：圆形直径 20 px、方形 18 px、横向图形 20 × 16、字符高 16 px，线宽一律 2 px。原地切换的按键（照片播放模式、温度单位、时间制、像素来源）切换后图标显示新状态，浮层保持打开，并在浮层下方以文字提示；点浮层以外关闭。静音时静音标记移到浮层右下方 (142, 52)。歌词只有一个管理项，不使用浮层。

Slideshow themes / 幻灯片主题: the transition the full-screen photo uses to move to the next one, like the iPhone's slideshow themes but flat only (no zooming or 3D), 0.7 s at about 30 fps: Dissolve (default; the new photo fades in), Push (the new photo pushes the old one out in the swipe direction), Slide (the new photo slides in over the old one), Wipe (a white line sweeps across), Blinds (eight 16 px slats open together) and Pixelate (16 px blocks appear in a scattered order). The photo always fills the screen. 全屏照片切换到下一张的过渡动画，类似 iPhone 幻灯片主题，只做平面运动（不缩放、不做 3D），时长 0.7 秒、约 30 帧每秒：溶解（默认，新照片淡入）、推移（沿滑动方向推出旧照片）、滑入（新照片滑入盖住旧照片）、擦除（白色亮线横扫）、百叶窗（八条 16 px 叶片同时翻开）、像素化（16 px 方块打散拼出）。照片始终全屏。

Albums and photos / 相簿与照片: albums work like the iPhone's. Family and Travel hold some photos, Night and Starry sky start empty (no Favourites feature), and the last album, All photos, holds every photo on the device. Choose album (its own title) shows four whole 50 × 40 cover previews per screen, the screen's 5:4 shape, 2 × 2 at x 20 and 86 with 16 px and 12 px gaps, no names, 3 px corners and two darker cards stacked behind each so it reads as an album; up and down switch whole screens and grey carousel dots at the right show which one; an empty album shows the grey default photo icon. Inside an album the header shows the album name and a multi-select key at the right (36 × 24, like the gear). Photos are a 3 × 3 grid of 44 × 30 crops with 2 px corners and 5 px and 4 px gaps across x 9–151 and y 26–124, so nine show whole; each target takes in half the gaps (49 × 34); no text; a scroll bar appears in the right margin when there are more than nine. While selecting, each photo shows a 12 px pixel rounded box at the bottom right on a solid dark backing (no transparency): grey and empty when unpicked, solid white with a 2 px check and a white frame round the photo when picked; a floating delete key (trash and count, centred on one row) replaces the title once a photo is picked. A tap on a photo opens it full screen with a top sheet (124 × 44 at x 18) holding three icons: back to the album (a return arrow), play from this photo and delete; a tap on the photo shows or hides the sheet and up and down swipes move through the album. 相簿逻辑与 iPhone 一致：家人、旅行各含部分照片，夜景、星空两个空相簿（不做收藏功能），末尾「全部照片」包含设备上所有照片。「选择相簿」页（独立标题）每屏完整显示四个 50 × 40 的 5:4 封面预览（2 × 2，位于 x 20 与 86，列距 16 px、行距 12 px，圆角 3 px，后方叠放两层较暗卡片表示相簿），不显示相簿名，上下滑整屏切换，右侧灰阶轮播点标示所在屏；空相簿显示灰度默认照片图标。进入相簿后顶栏标题为相簿名，右侧为多选键（36 × 24，与齿轮同位）。照片为 3 × 3 排布的 44 × 30 裁切缩略图，圆角 2 px，列距 5 px、行距 4 px，占 x 9–151、y 26–124，九张完整显示；触区含半个间距（49 × 34），不显示文字；超过九张时右边距显示滚动条。多选时每张右下角显示 12 px 像素圆角方框，垫实色深底、不用透明度：未选为灰色空框，选中为白色实心框内 2 px 粗对勾并给照片加白框；选中后顶栏标题处浮出删除键（垃圾桶与张数上下居中对齐）。点一张照片进入单张全屏，顶部浮层（x 18 处 124 × 44）三个图标：返回相簿（回转箭头）、从此张播放、删除；轻点照片显示或隐藏浮层，上下滑切换同相簿照片。

Boot animation / 开机动画: in standby, holding power for about 1 s starts the device with an 8 s boot animation (the hardware's cold-start time; 250 frames of 32 ms), drawn in code on the 160 × 128 grid as a 40 × 32 LED dot matrix in magenta, violet and cyan on deep navy. It cannot be skipped: touch and keys do nothing until it ends on the clock, except that turning VOL scales the pulses, the sweep and the equaliser and sets the boot sound's volume, and mute silences the sound. It shows a smart speaker starting up: the centre dot powers on and a scan line lights the rows (0–0.8 s); the matrix draws the device outline and checks the two knobs, the four buttons and the screen one by one, cyan while checking and magenta when done (0.8–1.9 s); two driver rings pulse around a sweep wave rising from low to high frequency (1.9–2.9 s); outer nodes send data pulses into a central core (2.8–3.7 s); the core bursts into an aurora that gathers into one line (3.5–4.4 s), which opens into the Divoom wordmark at 2×, a 64 × 30 bitmap without the ® mark (4.0–4.6 s); a glint sweeps it twice over a dot equaliser (4.6–7.0 s); the dots switch off from the edges in to one pixel that blooms and goes out (7.0–8.0 s). A row of progress dots along the top fills over the first 7 s. The boot sound follows the same timeline: an 8 s WAV file (`src/device/audio/boot-sound.wav`, rendered from the code-synthesised sound by `scripts/render-boot-sound.mjs`) that loads when the power button is pressed, because browsers only start audio from a gesture, and plays with the animation; if it cannot load, the same sound is synthesised live. Power button: while running, a short press turns the screen off and another turns it on (music and the strip carry on); holding about 1 s goes to standby. In standby a short press does nothing; only a hold starts the device, always through the boot animation. 待机时按住电源约 1 秒开机，先播 8 秒开机动画（对应硬件冷启动时间，250 帧 × 32 ms），在 160 × 128 网格上由代码绘制为 40 × 32 LED 点阵，配色为深海军蓝底上的品红、紫、青。不可跳过：播放期间触控与按键无效，结束后进入表盘；但旋转 VOL 会实时改变脉动、扫频与均衡器幅度和开机音效音量，静音键可静音。内容表现智能音箱的启动：中心像素上电、扫描线逐行点亮（0–0.8 秒）；点阵画出设备线框，逐个自检两个旋钮、四个按键与屏幕，检查中为青色、完成为品红（0.8–1.9 秒）；两只扬声器单元脉动，中间扫频波由低到高（1.9–2.9 秒）；外围节点向中心核心发送数据光点（2.8–3.7 秒）；核心迸发极光并汇聚成一条光束（3.5–4.4 秒），光束绽开为 2 倍 Divoom 标识（64 × 30 位图，不含 ® 标，4.0–4.6 秒）；高光两次扫过，下方点阵均衡器律动（4.6–7.0 秒）；点阵由外向内熄灭成一颗像素，绽放后熄灭（7.0–8.0 秒）。顶部一排进度点在前 7 秒内走满。开机音效按同一时间线播放：8 秒 WAV 文件（`src/device/audio/boot-sound.wav`，由 `scripts/render-boot-sound.mjs` 从代码合成音效渲染），因浏览器只允许在用户操作时开始播放声音，按下电源键时即预载，并与开机动画同步播放；文件无法加载时改用实时合成的同一音效。电源键：运行中短按熄屏，再短按亮屏（音乐与灯带不变）；按住约 1 秒进入待机。待机时短按无效，只有长按才开机，且每次开机都先播开机动画。

Confirmation popup / 确认弹窗: one popup for every confirmation (deleting photos, deleting a face, factory reset). The page dims behind a 140 × 84 rounded sheet at (10, 22); the message sits centred on top in one or two lines, and two 61 × 32 buttons sit side by side under it, Cancel on the left and the action on the right (red text when it deletes). A tap outside the sheet cancels; blank space on the sheet does nothing. It drops in and fades out like the photo overlay. 所有确认（删除照片、删除表盘、恢复出厂）使用同一种弹窗：页面变暗，(10, 22) 处 140 × 84 圆角面板，上方居中显示一到两行说明，下方两个 61 × 32 按钮左右排布，左为取消、右为操作（删除为红字）。点面板以外取消，点面板内空白不响应；开合动画与照片浮层一致。

Delete faces / 删除表盘: the delete key at the top right of the face list turns delete mode on (the key turns red) and off; in delete mode each row ends with a red trash mark instead of the check, and a tap on a row asks for confirmation ("You can download it again in the App"); after a delete the list stays in delete mode. Back first leaves delete mode, then the list. At least one face stays: with one left, a tap shows a light notice in the middle, "Keep at least one face". 表盘列表右上角的删除键开关删除模式（开启时变红）；删除模式下各行末尾的对勾改为红色删除标记，点行弹出确认（删除后可通过 App 下载使用），删除后仍停留在删除模式。返回先退出删除模式，再离开列表。至少保留一个表盘：只剩一个时点按，屏幕中央弱提示「至少保留一个表盘」。

Settings is a vertical carousel of three groups, each one screen: Sound effects, RGB lighting, System. Each group has a left-aligned, folder-style path in a 24 px title band, such as "Settings > RGB lighting": the parent in grey, a fine chevron and the group name in white, so the screen says where it is at a glance; a path too long for the band tries the 10 px strike, then shows the parent as the gear icon. Controls start at y 26. Sound effects is five preset tiles in two columns (Original, Hi-Fi, Outdoor, Retro, Gaming); the selected tile is a solid accent fill with ink text. System is a plain list (Language, Device info, Factory reset) with no row icons. Device info shows only free space (MB, at most 128 MB) and a six-digit firmware version. Functions the physical controls already do (volume, mute, light on/off and brightness, source) are not in settings. Screen brightness, auto screen-off, time settings, timers and one-off standby are App-only and never on the device screen.

设置为上下轮播的三组，每组一屏：音效、RGB 灯光、系统，首尾循环（系统再上滑回到音效）。每组顶部 24 px 标题带为左对齐的文件夹式路径，如「设置 > RGB 灯光」：上级为灰色，中间细箭头，组名为白色，第一眼即可认出所在位置；路径放不下时先换 10 px 字号，仍放不下则上级以齿轮图标代替。控件从 y 26 开始。音效为两列五个预设色块（原声、高保真、户外、复古、游戏），选中项为主题色实底反白。系统为普通列表（语言、设备信息、恢复出厂），列表项左侧不加图标；设备信息只显示可用空间（MB，最大 128 MB）与 6 位固件版本号。实体按键与旋钮能完成的功能（音量、静音、灯光开关与亮度、音源）不列入设置；屏幕亮度、自动息屏、时间设置、定时开关机与单次待机仅为 App 设置项，设备屏幕不显示。

RGB group / RGB 组: title "RGB lighting", then Static | Dynamic. Static shows eight colour chips in the same two rows of four as the effects: red, orange, yellow, green, cyan, blue and violet as the strip really shows them (#ff0000, #ff8000, #ffff00, #00ff00, #00ffff, #0000ff, #8000ff), then pure white. Each chip is 16 × 14 with 3 px corners, centred in its 36 × 32 cell; the current one has the effects' short accent bar under it; default red, no text. There are no sliders: they fought the left / right module swipe. Brightness is the LIGHT knob. Dynamic shows eight effect icon keys in two rows of four (breathe, flow, flash, rainbow, wave, sparkle, chase, beat), no tiles; the current effect is a white icon with a short accent bar. 标题「RGB 灯光」，下方静态/动态。静态显示八个颜色色块，与灯效同为两行四列：按灯带实际显色的红、橙、黄、绿、青、蓝、紫（#ff0000、#ff8000、#ffff00、#00ff00、#00ffff、#0000ff、#8000ff），最后为纯白。色块 16 × 14、圆角 3 px，居中于 36 × 32 格内；当前颜色下方加与灯效相同的主题色短线；默认红色，不显示文字。不再使用滑动条，以免与左右滑切换模块冲突；亮度由 LIGHT 旋钮调节。动态显示两行共八个灯效图标键（呼吸、流光、闪烁、彩虹、波浪、星光、跑马、律动），无底色块，当前灯效为白色图标加主题色短线。

### Scrolling / 滚动

A page that holds only list rows is one continuous strip. 只有列表项的页面是一条连续的长条。

- The list follows the finger 1:1. Past either end it stretches like a rubber band that tends to 24 px. 列表 1:1 跟手；越过两端时像橡皮筋一样拉伸，最多约 24 px。
- On release the list keeps the finger's speed (measured over the last 80 ms), glides about a third of a second further on a spring and rests on a whole row. A slow drag held before release does not glide. 松手时沿用最后 80 ms 的手指速度，用弹簧再滑行约三分之一秒，停在整行上；慢拖后停住再松手则不滑行。
- A drag never moves the focus and never selects. Touching a gliding list stops it without a tap. 拖动不移动焦点、不触发选择；触碰滑行中的列表只会让它停下。
- Only rows fully inside the viewport are touch targets; a row cut by an edge stays drawn but is inert. 只有完整显示的行才有热区，被边缘切开的行只显示、不响应。
- Keys and the encoder still move the focus one row; the list scrolls smoothly to keep it in view. 按键与旋钮仍逐行移动焦点，列表平滑滚动保持其可见。

### Position / 位置提示

Two indicators, two concepts, two greys. Position marks never use the theme colour. The right-hand rail matches the back chevron: one pixel wide, the current position in its light grey (`#c4bfb5`) and every other position one step down (`#504d47`) on a darker track (`#36342f`). The bottom module dots keep a white current mark (`#f4f1ea`). 两种提示，对应两种概念，只用两种灰。位置提示不使用主题色。右侧导航与返回图标一致：1 px 宽，当前位置为返回图标同一浅灰，其余位置低一级深灰；底部模块点当前仍为白色。

| What / 什么 | Shape / 形式 | When / 何时 |
| --- | --- | --- |
| Scroll bar · 滑动条 | 1 px line at x 157 on a dark track; one light grey thumb (the back chevron's grey); thumb length = visible share, position = scroll offset; an overscroll shortens it. x 157 处 1 px 细线，暗色轨道，滑块为返回图标同一浅灰；长度为可见比例，位置为滚动量，越界时缩短。 | Lists longer than the screen. 超过一屏的列表。 |
| Carousel dots · 轮播点 | A vertical column of 1 × 2 px marks at x 157, pitch 4; the current screen is a 1 × 5 bar in the back chevron's light grey, the others one dark grey. x 157 处竖排 1 × 2 px 细点，当前屏为 1 × 5 浅灰短条（与返回图标同色），其余为同一深灰。 | Settings groups (always on); work screens (float in after an up/down switch, then fade). Faces and photos show none. 设置组常驻；作品上下切换后浮现再淡出；表盘与照片不显示。 |
| Module · 模块 | A row of 2 px dots at the bottom (y 121); the current module is a 6 × 2 white bar, the others one dark grey. 底部 y 121 一排 2 px 小点，当前模块为 6 × 2 白色短条，其余为同一深灰。 | One feedback period after a left/right swipe. 左右切换后显示一个反馈周期。 |

Switching watch faces or photos shows no text overlay and no dots; the content itself is the feedback. The four sample photos are Landscape, Documentary, Starry sky and Portrait, painted with soft gradients; the simulator has five albums (All photos, Family, Travel, Night, Favourites). 切换表盘或照片不弹文字、不显示轮播点，内容本身就是反馈。四张示例照片为风景、纪实、星空、人像，以柔和渐变绘制；模拟器有五个相簿（全部照片、家人、旅行、夜景、收藏）。

## 2. Frames / 标准框

| Frame / 框 | Geometry (px) / 尺寸 | Use / 用途 |
| --- | --- | --- |
| Full screen 全屏 | 160 × 128 | Clock, photo, lyrics content. Photos play with no caption. 内容页，照片播放时不显示文字。 |
| Pixel canvas 像素画布 | 128 × 128 at x 16, centred: a 64 × 64 colour animation at 2× (16 frames × 125 ms); side strips 16 px drawn by one of eight borders (none, ambient light, pixel frame, neon lines, scanlines, colour flow, pixel bricks, EQ bars) | Pixel playback. 像素播放：64 × 64 彩色动画放大 2 倍。 |
| List 列表 | Header 24; rows 32 from y 26 with a 2 px gap (three full rows, 2 px above and below); rows x 7–153, the same 7 px margin on both sides with or without a scroll bar; scroll bar x 157 | Face list, lyric effects, selection lists, photo settings. 表盘列表、歌词效果、选择列表与照片设置。 |
| Photo overlay 照片浮层 | Floating sheet (7, 6) 146 × 44, radius 10, raised fill at 80 % opacity with a faint outline; four keys 36 × 44 at x 8, 44, 80, 116; 24 px icons with no tiles and no selected mark. Opens by dropping 6 px and growing from 94 % while fading in (spring, about 240 ms); closes by fading out (140 ms). 悬浮面板 (7, 6) 146 × 44，圆角 10，80 % 不透明底与淡描边；打开时下落 6 px、由 94 % 放大并淡入，关闭时淡出。 | Manage overlay for Photos, Clock (four keys) and Pixel (three keys, centred). 照片、表盘（四键）与像素（三键居中）的管理浮层。 |
| Grid 宫格 | Cells 75 × 44 from y 32, gap 2 | Photo grid. 照片宫格。 |
| Settings panel 设置面板 | Title band 24 px with the left-aligned path (Settings > group); controls from y 26, x 7–153 (7 px margins both sides); preset tiles 72 × 32 in two columns, gap 2; rows 32 with 2 gap; RGB colour and effect keys share one grid of four 36–37 × 32 keys in two rows; dots x 156 | Three settings groups. 三个设置组。 |
| Feedback 反馈 | Knob or power hold: top slider, 112 × 24 capsule at (24, 4), icon at (28, 8), 80 px track. Icon toast: 36 × 24 capsule at (62, 4). Text toast: capsule centred at y 54 | Overlays. 浮层。 |

Header / 顶栏: 24 px tall; back mark in a 36 × 24 target at left; title centred when it fits in 88 px, otherwise from x 36; the right key (delete or multi-select) in a 36 × 24 target at x 124 where a page has one. The band masks rows down to y 26. The mute badge sits at (142, 0) on content pages, (142, 52) under a manage overlay, (142, 4) on header pages and (108, 4) where a right key is shown. 高 24 px；左侧返回标记，热区 36 × 24；标题能放进 88 px 时居中，否则从 x 36 起排；有右侧按键（删除或多选）的页面在 x 124 处，热区 36 × 24；顶栏底色遮住滑到 y 26 以上的行。静音标记在内容页为 (142, 0)，管理浮层下为 (142, 52)，顶栏页为 (142, 4)，有右侧按键时为 (108, 4)。

## 3. Touch targets and safe area / 热区与安全区

- Minimum target 32 × 32 px (≈ 7 mm); list rows and settings rows 32 px; grid cells 44 px; photo overlay keys 36 × 44. Header keys against the top edge are 36 × 24 (≈ 5.3 mm): the bezel stops the finger, so the edge supplies the missing depth. 最小热区 32 px，列表行与设置行 32 px，宫格 44 px，照片浮层图标键 36 × 44。贴屏幕顶边的顶栏键为 36 × 24（约 5.3 mm）：边框挡住手指，顶边补足了深度。
- Targets never overlap; the visual card is inset 1 px inside its target so neighbours read as separate. 热区互不重叠，视觉卡片内缩 1 px。
- Edge targets run to the screen edge (Fitts): the header keys start at y 0. 贴边目标延伸到屏幕边缘：顶栏键从 y 0 起。
- Safe area gradient / 安全区梯度: outer 2 px guard (no essential ink), 4 px card inset, 6 px text inset. 外沿 2 px 不放关键内容，卡片 4 px，文字 6 px。
- Blank space never selects the focused item; a tap only counts if press and release land on the same target. 空白不选择焦点；按下与抬起须在同一目标。
- Tap versus swipe / 轻点与滑动判定: thresholds are measured in screen pixels so a finger counts the same on the desktop device, the phone simulator and small previews. A tap must start and end within 16 CSS px of the press (7–16 LCD px); anything that moves further is never a tap. A swipe needs 32 CSS px (12–32 LCD px) and its main direction must be at least 1.4 times the other, so a slanted flick does not trigger both. Sliders follow the finger only after a sideways move; a vertical drag that starts on a slider scrolls the list, and a tap on the track jumps the thumb there. 判定阈值按屏幕像素计算，桌面设备、手机模拟器与小预览手感一致。轻点要求按下到抬起的位移不超过 16 CSS px（折合 7–16 LCD px），移动更远即不算轻点；滑动需达到 32 CSS px（12–32 LCD px），且主方向位移至少为另一方向的 1.4 倍，斜向划动不会同时触发两种方向。滑块只在横向移动后才跟手，从滑块上开始的竖向拖动照常滚动列表，点按滑轨则滑块跳到该处。
- Destructive actions (factory reset) use the danger colour, a chevron to a second level and a two-step confirmation. 危险操作使用警示色并二次确认。

## 4. Type and icons / 字体与图标

- Body text: the 12 px LCD strike at 1× (Han glyphs 12 px wide on the 16-row line; scripts it lacks fall back to Unifont). Never scaled down. Integer 2×–4× only for clock numerals and the current lyric line (2× when it fits in 156 px). 正文统一 1× 的 12 px 点阵字（汉字宽 12 px，缺字回退 Unifont）；仅表盘数字与当前歌词主句使用 2×–4×（主句放得进 156 px 时用 2×）。
- Breathing room: Han, kana and Hangul get 1 px of tracking between neighbours (13 px pitch), so a line reads as separate characters rather than a block. 呼吸感：相邻的汉字、假名、谚文之间多留 1 px（字距 13 px），一行字不再挤成一块。
- Caption size: secondary values (setting values, timer times, meter numbers, counters, clock-face captions) are muted and use the 10 px Latin strike when it covers the whole string (digits 7 rows instead of 8). Any Han or other uncovered character keeps the whole string at 12 px; Han never goes below 12 px. 次要字号：设置值、定时时间、数值、计数和表盘说明文字用次要色，整段都能用 10 px 拉丁字形时才改用 10 px（数字 7 行高）；含汉字等未覆盖字符时整段保持 12 px，汉字不低于 12 px。
- Regional forms: Traditional Chinese and Japanese draw Han in their own regional shapes from sparse tables over the Simplified strike. 地区字形：繁体中文和日文从稀疏字表取各自地区写法的汉字。
- One accent per row: values never take the lime; only the cycle arrows, switches and the focused label do. 一行一个强调：数值不再用青柠色，只有循环箭头、开关和焦点标签使用。
- A label takes one line, or two lines in the same target. Longer copy pages through two-line frames every 2.4 s with frame marks. 标签一行或同一热区两行；更长时每 2.4 秒分段显示。
- Setting rows: label and value on one line when they fit; otherwise label on line 1 and value on line 2. Values never truncate. 设置行放不下时标签在上、数值在下，数值不截断。
- A break inside a Latin or Cyrillic word draws a 3 px hyphen; CJK and Thai break without one. 拉丁、西里尔单词内断行绘制连字符；中日韩与泰文不加。
- Icons: monochrome pixel icons in `src/device/lcd/icons.js`, drawn in single LCD pixels. Small icons are 12 × 12 px (the same footprint as the earlier 2 × 2 cell drawings) inside a 16 px box; the photo overlay uses 24 × 24 px. One-pixel cells allow thin strokes and finer detail (outlined speaker, thin chevrons, framed photo art). Each icon is one flat grey: on a 0.22 mm pixel a per-cell bevel reads as noise. The grey follows the function ladder: L1 `#f4f1ea` current or active (knob and key feedback, the selected check, the focused photo key, the active light effect); L2 `#c4bfb5` available action (photo keys, header back and gear, idle effects); L3 `#87837a` structure (chevron, plus, minus, empty-state art; the header back mark uses L2 like the gear); L4 `#504d47` off or waiting (light off, Bluetooth not connected, no media session). The selected mark is the check icon alone, with no round backing. Chevron = opens a page or option list; switch = on/off. 图标为 `src/device/lcd/icons.js` 中的单色像素图标，以 1 × 1 px 为基础像素单位绘制：小图标 12 × 12 px（与之前 2 × 2 格版本同尺寸），居中于 16 px 框；照片浮层用 24 × 24 px。单像素格可画细线与更多细节（描边喇叭、细箭头、方框照片线稿）。每个图标只用一种灰：0.22 mm 的像素上逐格高光阴影会显得杂乱。灰阶按功能梯度分配：L1 `#f4f1ea` 当前或激活（旋钮与按键反馈、选中对勾、照片浮层当前键、当前灯效）；L2 `#c4bfb5` 可操作（照片浮层其余键、顶栏返回与齿轮、未选灯效）；L3 `#87837a` 结构标记（›、加减、空态插图；顶栏返回与齿轮同用 L2）；L4 `#504d47` 关闭或等待（熄灯、蓝牙未连接、无媒体会话）。选中标记只用对勾图标，去掉圆形底色。› 表示进入下一级或选项列表，开关表示开/关。
- Prefer icons to words: feedback for the physical controls is icon and slider only, never text (volume, light, mute, source, track, power); the photo overlay has no text, and toggle notices show in the middle of the screen. 优先用图标代替文字：实体按键反馈只用图标与滑条，不显示文字（音量、灯光、静音、音源、切歌、电源）；照片浮层不显示文字，切换提示显示在屏幕中央。
- Icon and text alignment / 图标与文字对齐: an icon beside words sits on the middle of the words' ink (descenders clipped one row under the baseline), computed per string, so it stays centred in every script; the ink centres differ by half a pixel at most. `tests/lcd-icon-text-align.test.mjs` checks connection toasts and settings titles in 19 languages. 图标与旁边文字按墨迹上下居中（下伸部分在基线下一行截断），按每段文字计算，各语言都居中；两者墨迹中心最多相差半像素。`tests/lcd-icon-text-align.test.mjs` 检查 19 种语言的连接提示与设置标题。
- Connection toasts / 连接提示: when Bluetooth or USB audio (UAC) connects or disconnects, a 26 px capsule in the middle shows the connection's icon and a short line ("Bluetooth connected", "USB audio disconnected"…). Link icons are the one exception to the grey ladder: Bluetooth in its blue (#3d8eff), USB audio in bright purple (#b86bff); a disconnect crosses the icon corner to corner with a red slash (#ff453a) and cuts the icon back one pixel all round the slash, diagonals included, so the slash never touches it. A new connection takes the speaker over; losing the source in use pauses and falls back to the other if it is connected. The source key's icon toast uses the same icons, slashed whenever the chosen source is not connected. The LIGHT icon is a sun (a ring with eight rays), matching the panel's LIGHT mark. 蓝牙或 USB 音频（UAC）连接、断开时，屏幕中央 26 px 胶囊显示该连接的图标与短句（「蓝牙已连接」「USB 音频已断开」等）。连接图标是灰阶规则的唯一例外：蓝牙用蓝牙蓝（#3d8eff），USB 音频用高亮紫（#b86bff）；断开时一道红色斜杠（#ff453a）从左上贯穿到右下，图标在斜杠四周（含对角）让出 1 像素间隙，斜杠不与图标粘连。新连接接管音箱；正在使用的音源断开时暂停，另一音源仍连接则切回。音源键的图标提示使用同一套图标，所选音源未连接时显示带斜杠的版本。LIGHT 图标为太阳形（圆环加八道光芒），与面板 LIGHT 标记一致。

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
| accent | `#c6f432` | Electric lime (default theme): active fills, selected tiles, focus. 电光青柠（默认主题）：激活填充、选中色块、焦点。 |
| ink | `#141a05` | Text on lime fills (≥ 7:1). 青柠底上的文字。 |
| danger | `#ff7b6b` | Destructive actions, mute badge. 危险操作、静音标记。 |
| dim | `#15171c` | Unlit dot-matrix cells. 未点亮的点阵格。 |

Highlight ladder / 高亮色阶: idle rows sit on the glass with hairlines → focus (accent-tinted pill and accent text, no bar at the left edge) → selected (grey check icon, no disc) → active (solid accent fill with ink text). 常态行直接在玻璃底上、以细线分隔 → 焦点（主题色淡底与主题色文字，行左侧不加竖条） → 已选对勾（无圆底） → 激活实心主题色。

Simulator themes / 模拟器主题色: the test bench switches the accent and its focus tint between lime `#c6f432` (default), vibrant orange `#ff8a2a` and a soft night yellow `#ffd66b` (like a phone's warm night mode), plus Ultra glass, which lays the screen out like a watch (same pages, targets and gestures; only the drawing changes): true black base, white text and grey `#a1a1a6` secondary text; international orange `#ff7424` appears only on the watch faces. Content sits on flat dark platters (`#1c1c1e`, 10 px corners) drawn 1 px inside each target so neighbours stand 4 px apart. Glass is kept for the few keys that need to stand out: the round back key and header key (20 px circles, top corners) with the page title beside the back key, left-aligned in white; the chosen preset, segment and the keyed focus row (neutral glass, a step brighter than the platters, with white text; a watch shows no resting focus, the chosen item carries a white check; switches are white when on); the manage keys, which float as separate 32 px glass circles with no panel; the active light effect (a 24 px glass circle); toasts and sliders; and the action key of a confirmation, which takes the whole black screen with Cancel as a flat capsule. Colour chips are round with a white ring on the chosen one. Each glass pane is a vertical gradient (lit at the top, darkest just above the middle, lifting again at the bottom) with a one-pixel inner rim that is bright along the top edge (the specular highlight), almost gone down the sides and catches a little light at the bottom; the focus pill is a brighter neutral pane. The gradients live in the LCD SVG's `<defs>`, surfaces reach them through CSS variables (`--lcd-surface`, `--lcd-raised`, `--lcd-selection`, `--lcd-rim`), and the rasterizer copies the defs into every layer. All four themes keep ink on accent ≥ 7:1; Ultra glass is checked against every opaque gradient stop. Position marks, icons and sliders stay grey in every theme. 测试台可在青柠绿（默认）、活力橙、夜间暖黄之间切换强调色与焦点底色，另有「Ultra 玻璃」：按手表的方式排布屏幕（页面、触区与手势不变，只改绘制）：纯黑底、白色正文与灰色 `#a1a1a6` 次要文字，国际橙 `#ff7424` 只出现在表盘上。内容放在扁平深灰卡片上（`#1c1c1e`，圆角 10 px），卡片画在触区内缩 1 px 处，相邻卡片之间留 4 px 空隙。玻璃只用于需要突出的少数按键：左上圆形返回键与右上顶栏键（20 px 圆），标题紧随返回键靠左、白色；选中的音效、分段选项与按键操作时的焦点行（中性玻璃，比卡片亮一级，白字；手表没有常驻焦点，已选项以白色对勾表示；开关打开为白色）；管理键为一排独立的 32 px 玻璃圆键，不再有底板；当前灯效为 24 px 玻璃圆；提示胶囊与滑条；确认弹窗占满黑屏，操作键为玻璃，取消为扁平胶囊。颜色块为圆形，选中加白色细环。每块玻璃是竖向渐变（顶部受光、中部偏上最暗、底部略回亮），内侧 1 像素描边在顶边最亮（高光），两侧几乎消失，底边略微反光；焦点条是更亮一级的中性玻璃。渐变写在 LCD SVG 的 `<defs>` 中，表面通过 CSS 变量引用，光栅化时每一层都会带上这些定义。四套主题在强调色上的墨色文字对比度均 ≥ 7:1，Ultra 玻璃按每个不透明渐变色标逐一检查；位置提示、图标与滑条在各主题下保持灰阶。

Module hues / 模块色: Clock amber `#ffb547`, Photos coral `#ff8a70`, Pixel violet `#a78bfa`, Lyrics pink `#ff6fb1`, Settings cyan `#4fd9e8`. Used only for the ambient glow of a module and empty-state art, never for icons, position marks or body text. 仅用于模块氛围光与空态插图，不用于图标、位置提示与正文。

Clock numerals are a 5 × 7 dot matrix in lime over unlit `dim` cells; the colon blinks with the seconds. There are no gradients or blurs: every pixel is a solid colour, so the panel shows two-colour glyphs. 表盘大数字为 5 × 7 圆点阵，未点亮格为暗色，冒号随秒闪烁。不使用渐变和模糊，每个像素都是实色。

`behavior.appearance` can retune accent, text, muted and selection; the rest stay fixed so contrast holds. 规范后台可调四个角色色，其余保持固定以保证对比度。

## 6. Motion / 动效

- Page changes are springs (Motion) sampled on the native grid in whole pixels, so they stay crisp like a real LCD. 页面切换为弹簧动效（Motion），按整像素采样到原生网格。
- Module slides 0.32 s, bounce 0.14; same-level slides 0.28 s, bounce 0.12; push 0.34 s, pop 0.28 s; a page change without direction fades in 0.16 s. 模块横滑 0.32 秒，同级纵滑 0.28 秒，推入 0.34 秒，退出 0.28 秒，无方向的换页淡入 0.16 秒。
- Overlays spring in from their edge (module dots from the bottom; the top slider and icon toasts from the top), hold for 75% of their time, then fade. 浮层从所在边缘弹入（模块轮播点从底部，顶部滑条与图标提示从顶部），停留 75% 后淡出。
- Lyric effects animate continuously: karaoke fill (default), bouncing characters, fade and scroll up, typewriter, neon pulse. Each line holds 3.6 s and every effect opens with a 480 ms line change: the sung line rises and dims into the previous slot while the next line rises into the centre and grows to 2×. 歌词效果持续动画：卡拉OK填充（默认）、逐字弹跳、渐隐上滚、打字机、霓虹呼吸。每句停留 3.6 秒，每种效果都以 480 ms 的换句开场：唱完的一句上移变暗退到上一句位置，下一句升到中央并放大到 2×。
- List scrolling follows the finger, then glides on a spring (stiffness 170, damping 26) that starts at the release velocity and rests on a row. 列表滚动跟手，松手后以初速度进入弹簧滑行并停在整行。
- Press feedback: the pressed target takes an accent tint until release or until the finger moves. 按下即显示主题色高亮，移动或抬起即消失。
- The front-panel screen only fades, because it is also a touch surface. 机身小屏只做淡入，避免热区移动。
- `prefers-reduced-motion` turns transitions and entrances off. 系统减弱动态时关闭过渡与入场动效。

## 7. Language self-check / 多语言自查

`tests/lcd-standard.test.mjs` renders every reachable list, popup and settings group (including device info and the preset tiles) in all 19 locales and walks every label frame. It measures 10 px captions with the strike they actually use, and fails when text is scaled, truncated or crosses the 2 px guard. When it fails, first shorten the translation in `src/device/device-labels.js`, then adjust layout.

自查测试在 19 种语言下渲染所有可达列表、弹窗和设置组（含设备信息与音效色块）并遍历每个分段，10 px 次要字按实际字形测量，出现缩小、截断或越过 2 px 外沿即失败。失败时先在 `device-labels.js` 精简译文，再调整布局。

## 8. Review checklist (HIG-style) / 审查清单

- [ ] Each gesture keeps its meaning on every page. 每个手势在各页含义一致。
- [ ] Every target ≥ 32 px, no overlaps, blank space inert. 热区达标、不重叠、空白无动作。
- [ ] Text at 1×, no truncation, values complete in all 19 languages. 1× 字、不截断、19 语数值完整。
- [ ] Contrast: text ≥ 7:1, secondary and accent ≥ 4.5:1. 对比度达标。
- [ ] One accent per screen state; colour never the only signal (switch position, check mark, segment fill). 状态不只靠颜色。
- [ ] Second levels only where a list is unavoidable; back returns to the real entry. 二级页最少，返回回到真实入口。
- [ ] Motion explains direction (module = horizontal, same level = vertical, depth = push/pop). 动效表达方向。
- [ ] Position indicators follow the concept, stay small and stay grey: scroll line for continuous lists, carousel dots for whole screens, bottom dots for modules. 位置提示与概念一致、尽量小且为灰阶：连续列表用细线，整屏用轮播点，模块用底部小点。
- [ ] Nothing in settings repeats a physical control. 设置中不重复实体按键已有的功能。
- [ ] Simulated observations are labelled separately from hardware observations. 模拟观察与样机观察分开记录。

## 9. Apple Human Interface Guidelines review / Apple HIG 走查

A pass over the LCD against the principles of Apple's Human Interface Guidelines (clarity, deference, depth; layout, touch targets, feedback, icons, colour, accessibility). Round 0.9, simulator observations only. 依照 Apple《人机界面指南》的原则（清晰、顺从内容、层次；布局、点击区域、反馈、图标、颜色、无障碍）对 LCD 逐项走查。第 0.9 轮，仅为模拟器观察。

| HIG topic / 主题 | What we checked / 检查内容 | Result / 结论 |
| --- | --- | --- |
| Deference · 顺从内容 | Photos and pixel art play with no caption; lyrics have no effect name; knob feedback has no text. 照片与像素播放不显示文字，歌词不显示效果名，旋钮反馈无文字。 | Pass. Content fills the glass; chrome only appears on a touch. 通过，内容占满屏幕，控件只在触摸时出现。 |
| Clarity · 清晰 | One header layout for every sub page (back · title · optional right key); every module manages through the same overlay; the title band is inert. 所有子页同一顶栏（返回·标题·可选右侧键），各模块用同一种管理浮层，标题区不响应。 | Pass. Removes the earlier mix of gears, settings pages and overlays. 通过，消除了之前齿轮、设置页与浮层混用的不一致。 |
| Hit targets · 点击区域 | HIG asks for 44 pt on phones; at 0.22 mm/px our 32 px floor is about 7 mm, close to 44 pt (about 7.7 mm on iPhone). Photo keys are 40 × 44 px. 手机上 HIG 要求 44 pt；本屏 32 px 下限约 7 mm，接近 iPhone 44 pt（约 7.7 mm），照片键为 40 × 44 px。 | Pass with note: rows stay at 32 px because three rows must fit; recheck with fingers on the prototype. 通过，备注：为容纳三行保持 32 px，样机上需手指复核。 |
| Feedback · 反馈 | Every press tints the target; toggles keep the overlay open and answer in the middle of the screen; destructive reset has two confirmations. 按下即高亮；切换保持浮层并在屏幕中央反馈；恢复出厂两次确认。 | Pass. 通过。 |
| Icons · 图标 | One visual family: monochrome one-pixel cells on 12 px and 24 px grids; one grey per icon, chosen by a four-step function ladder; meaning does not depend on the grey. 同一家族：1 × 1 像素格单色图标，统一 12 / 24 px 网格；每个图标一种灰，按四级功能梯度选择，含义不依赖灰度。 | Pass. Off states take the bottom step and a different glyph where possible (mute vs volume). 通过，关闭态取最低一级，能换形的换形（静音与音量）。 |
| Colour · 颜色 | Accent only for the active state; position marks grey; four themes keep ink on accent ≥ 7:1 and text on glass ≥ 7:1. 强调色只表示激活；位置提示为灰阶；四套主题墨色对比 ≥ 7:1，正文对比 ≥ 7:1。 | Pass. Night yellow avoids blue light for dark rooms. 通过，夜间暖黄在暗处更柔和。 |
| Simplicity · 简洁 | Settings cut from seven groups to three; app-only items removed from the device; system rows without icons. 设置从七组精简为三组，App 项移出设备，系统行去掉图标。 | Pass. 通过。 |
| Accessibility · 无障碍 | Reduced motion turns off transitions and entrances; lyric effects keep the text legible at every frame; preset tiles and sliders carry accessible labels in the simulator. 减弱动态关闭过渡与入场；歌词效果每一帧都可读；模拟器中音效色块与滑动条带无障碍标签。 | Pass with note: continuous lyric animation should pause under reduced motion on hardware. 通过，备注：样机上减弱动态时歌词动画应静止。 |
| Consistency · 一致性 | Left/right only between modules, up/down within a level, back always on the left. 左右只切模块、上下只切同级、返回总在左侧。 | Pass. 通过。 |

