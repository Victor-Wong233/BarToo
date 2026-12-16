# LCD interaction and visual standard / 屏幕交互与视觉规范

Spec 1.5.0 · 160 × 128 px, 1.77 in, about 0.22 mm per pixel.
Source of truth for behavior: `public/spec/features.json`. Tokens: `src/device/lcd-theme.js`.
Self-checks: `tests/lcd-standard.test.mjs` (contrast, target size, text fit in 19 languages).
Renderer: Preact components written as htm templates in `src/device/screen.js` and `src/device/lcd/`, rendered to one SVG string at 160 × 128 (same output in the browser and in Node tests). Motion drives the page and overlay springs in `src/device/lcd-raster.js`.

规范 1.5.0 · 160 × 128 像素，1.77 英寸，每像素约 0.22 mm。
行为以 `public/spec/features.json` 为准；视觉变量在 `src/device/lcd-theme.js`；自查测试为 `tests/lcd-standard.test.mjs`（对比度、热区、19 种语言文字落位）。
渲染：`src/device/screen.js` 与 `src/device/lcd/` 中用 Preact + htm 编写的组件，输出 160 × 128 的 SVG 字符串（浏览器与 Node 测试一致）；`src/device/lcd-raster.js` 用 Motion 驱动页面与浮层的弹簧动效。

---

## Simulator and LCD / 模拟器与设备屏幕

The simulator uses src/design.css for colour, type and spacing. The live reference at /specs/#foundations reads these variables and the LCD theme directly. The desktop, phone and calibrated LCD have separate type and size rules.

模拟器界面取值见 src/design.css，规范后台「设计基础」直接展示变量和 LCD 默认主题值。手机校准区域与 LCD 原生像素独立于网页字号和间距。

| Context / 场景 | Specification / 规范 |
| --- | --- |
| Studio / 工作台 | BarToo Pixel 12 / 13 / 14 / 16 px for metadata, hints, content and headings. Numeric dial readouts use 32 px, or 26 px in a narrow panel. 4 px spacing scale. Radii 8 / 14 px. 琥珀标识操作，薄荷绿表示已连接，危险操作配红色图标或文字。 |
| Mobile / 手机 | System type by default. Optional BarToo Pixel. Controls at least 44 CSS px. 手机外壳默认系统字体，可切点阵。独立保留显示器校准值。 |
| Air / 留白 | Black screen, white type, fine rules and a warm check for the current choice. 留白为默认主题。黑底白字，行间用细线分隔，已选行用暖色底和对勾标识。 |
| nav.touch / nav.quick | Hints outside the LCD show available gestures. Horizontal and vertical motion share the same thresholds as input handling. 首屏按方向提示模块和同级切换，子页提示右滑返回，管理面板提示轻点面板外收起。照片长按的时间提示随手势取消。 |
| nav.touch · Simulator layout / 模拟器布局 | At the same viewport and scale, keep the LCD and preview frame stationary when hints wrap, menus open or controls are pressed. Use colour, rim and brightness for press feedback. 同一窗口和倍率下，底部按照片页的四项手势提示预留高度。切换模块、展开或收起工具条时保持屏幕和外框原位。按键和旋钮按下时仅改变颜色、描边或亮度。 |
| settings.rgb | Press LIGHT or tap a function dot to browse. Turn, tap an arrow or swipe to apply the adjacent colour or effect. Tap the centre to apply the displayed choice. 按拨杆或点功能点只浏览。旋转、点箭头或横滑立即应用相邻颜色或灯效，点中央应用所示项。 |
| overlay.feedback | Ordinary notices let taps through. Full-screen LIGHT, EQ and M menus capture touch and return after 3 idle seconds. 普通提示可穿透。LIGHT、EQ 和 M 全屏菜单独占触摸，空闲 3 秒回原页。 |

**VOL / LIGHT**  ·  control.volume · control.light

The desktop dials mirror the front panel. Drag, scroll, press an arrow key or use the step buttons to rotate. Each knob turns endlessly with 20 detents per turn. A detent moves the pointer 18° even when the setting reaches a limit. Reversing one detent changes the setting immediately. Switching functions keeps the pointer in place. The ring and readout show the selected setting. VOL has 16 warm white segments. LIGHT has 10 brightness segments and previews the strip colour or effect in the corresponding mode.

两组旋钮在窄栏上下排列。拖动、滚轮、方向键和加减键均模拟无限旋转，每圈 20 格。指针每格转 18°，到上下限后数值保持不变，反向一格即调。切换功能时指针保持原位，外圈和读数反映当前设置。银色 VOL 使用 16 段暖白刻度，短按键显示静音、恢复声音、播放或暂停。深色 LIGHT 调亮度时外圈有 10 段刻度，读数带百分号。切到颜色或灯效后外圈预览灯光，读数改为名称。

Regression / 回归检查　npm run verify:gestures · npm run verify:light-preview · npm run verify:controls · npm run verify:mobile

## 1. Navigation model / 导航模型

One spatial model, so every gesture has one meaning. / 一套空间模型，每个手势只有一种含义。

| Axis / 方向 | Meaning / 含义 | Motion / 动效 |
| --- | --- | --- |
| Left / right · 左右 | Level one switches modules. Control menus adjust the current value, colour, effect, preset or input. 一级页面切换模块。按键菜单内调节当前亮度、颜色、灯效、预设或音源。 | Module slide 320 ms. Swipes leave the active LIGHT function unchanged. 模块横移约 320 ms。横滑不切换 LIGHT 功能。 |
| Up / down · 上下 | Browse faces, photos, pixel works and lyric styles. Drag a long list to scroll. Settings, Bluetooth and About fit on one screen. 上下浏览表盘、照片、像素作品或歌词效果。长列表跟手滚动，设置首页、蓝牙和关于均为固定三行。 | Vertical slide about 280 ms. 纵向切换约 280 ms。 |
| Tap · 轻点 | Open the module's entry: the manage overlay (Photos, Clock, Pixel) or the lyric effect list. 打开当前模块的入口：管理浮层（照片、表盘、像素）或歌词效果列表。 | The strip fades in place. Lists slide in. 工具条原地淡入，列表推入。 |
| Tap outside an overlay · 点浮层外 | Close the overlay. 关闭浮层。 | Pop. 退出。 |
| Hold · 长按 (620 ms) | Photos: the playing album list; Clock and Pixel: the same overlay as a tap; Lyrics: the effect list. 照片为当前播放相簿列表；表盘与像素同轻点打开管理浮层；歌词为效果列表。 | Push. 推入。 |
| Back key / right swipe · 返回键 / 右滑 | Ordinary subpages return one level. LIGHT, EQ and M omit the Back target. 普通子页逐层返回。LIGHT、EQ 与 M 无屏内返回热区。 | Return after 3 idle seconds or with Esc / back. Restore the previous position. 按键菜单空闲 3 秒或执行 Esc / back 后回到原位置。 |

| Module / 模块 | Tap / 轻点 | Hold / 长按 |
| --- | --- | --- |
| Clock 表盘 | Manage overlay with four icons: face list (two stacked faces in a 24 × 24 grid, with a silver-white back visible at the upper left and a warm orange front reading 9:41 offset 4 px right and 4 px down), temperature unit (the unit alone, °C or °F; a tap switches it, default °C), hour cycle (a clock reading 24 or 12; a tap switches it and says "Now 24-hour" / "Now 12-hour" under the sheet) and Clock settings (the same gear as Photo settings). The face list checks the current face; its header's right key is delete: delete mode turns the key red and puts a trash mark on each row instead of the check. 管理浮层四个图标：表盘列表（24 × 24 点阵双层表盘，银白后层露出左上角，显示 9:41 的暖橙前层向右、向下各偏移 4 px，保留原整键热区）、温度单位（只显示单位字符 °C／°F，点按切换，默认摄氏度）、时间制（时钟内 24 或 12，点按切换并在浮层下方提示「当前为 24 小时制／12 小时制」）、表盘设置（与照片设置共用齿轮图标）。表盘列表以对勾标记当前款，顶栏右侧为删除键：进入删除模式后删除键变红，各行末尾对勾改为删除标记。 | The same overlay. 同轻点。 |
| Photos 照片 | Four unlabelled icons open albums, play the current album, cycle playback mode (single, loop, shuffle) and open photo settings. The mode icon shows its current state. 四个图标依次进入相簿、播放当前相簿、轮换播放模式（单张、循环、随机）和进入照片设置。模式图标随当前状态改变。 | Now playing album list. 当前播放相簿列表。 |
| Pixel 像素 | Open the three-key strip. The left key cycles categories in place, the clock opens play time and the frame opens borders. 打开三键管理浮层。左键原地切换分类，中间时钟键选择播放时长，右侧画框键选择播放边框。 | Open the same strip. 打开同一管理浮层。 |
| Lyrics 歌词 | Lyric effects sub page: five effects, then Mixed as the last row (a new effect on each track); no gear. 歌词效果子页：五种效果，最后一项为混合效果（每首换一种）；不设齿轮。 | The same list. 同一列表。 |
| Settings 设置 | Open Bluetooth, Language or About. 整行点按进入蓝牙、语言或关于。 | – |

**Shared header / 统一顶栏**　Ordinary subpages have Back on the left. The right key deletes faces or enables photo multi-select where available. The title ignores taps. Once photos are selected, a delete key with a count replaces the title. 普通子页左侧返回。表盘列表右侧为删除键，相簿内为多选键。标题不响应点按，选中照片后原位显示带张数的删除键。顶栏不放设置齿轮。

**Clock settings / 表盘设置**　`module.clock`, `settings.time`. The gear opens a titled list with Back and three fixed rows. Each row has an icon, a label and a chevron. Keep numeric previews off the list. Date format offers the same nine choices. Select year-month-day (default), day-month-year or month-day-year, each with dashes, dots or slashes. Tap a format to apply it and return to the list.

齿轮打开带标题和返回键的三行列表。各行只放图标、名称和进入箭头，省去数值预览。第一行「日期格式」有年/月/日、日/月/年、月/日/年三种顺序，各有短横线、点和斜杠三种分隔符。默认 yyyy-mm-dd，点选后应用并回到表盘设置。

| Page / 页面 | Left / 左列 | Right / 右列 | Separator / 分隔符 |
| --- | --- | --- | --- |
| Set time 设置时间 | Hours 小时 00–23 | Minutes 分钟 00–59 | `:` |
| Set date 设置日期 | Month 月 01–12 | Day 日 01–28/29/30/31 | `/` |

- Keep only Back at the top left. Centre the 136 × 34 px band on (80, 64). At rest the two 20 px digit pairs sit at (48, 64) and (112, 64), with the separator halfway between them. Dim the adjacent values at y = 33 and 95. Anchor the units at y = 116. 顶部只保留左上角返回。136 × 34 px 选中带以 (80, 64) 为中心。静止时两列 20 px 数字分别居中于 (48, 64)、(112, 64)，分隔符居中。相邻值在 y = 33、95 弱显示，底部单位固定在 y = 116。
- Swipe up to increase or down to decrease. Each wheel wraps independently. Tap an adjacent number to pick it. Release to snap into place. Back or a right swipe keeps the result and returns to the list. 上滑增加，下滑减少，各列独立循环。点相邻值可单步选择。松手居中吸附，点返回或右滑保留结果并回到列表，无需确认。
- Set time uses 24-hour values regardless of the display preference. Set date uses the current year. When moving from a longer month to a shorter one, clamp an invalid day to the last day of that month. 设置时间按 24 小时制编辑，保留表盘使用的时间制。设置日期沿用当前年份。换月后若日期超出当月天数，自动落在当月最后一天。

**Management / 管理浮层**　`nav.quick` uses the same rounded strip with fine dividers for Clock, Photos and Pixel. Draw each icon on the 24 × 24 pixel grid using a distinct palette, shading and highlights. At 1× the silhouette and state details must be legible without a label or permanent backing tile. Each time the strip opens, its icons light up once in sequence. Only the pressed key lights up, with a bright rim. The icon, strip, content and touch targets stay in place. On release, a valid tap takes effect immediately. For play mode, temperature unit, hour cycle or pixel category, play a short animation specific to the new icon as the notice below updates. The strip stays open. A tap that opens a subpage also gives visible feedback without delaying navigation. With reduced motion, show static icons, key highlights and state cues. Tap outside to close. Lyrics open the effect list directly.

表盘、照片、像素共用一体圆角工具条，细线分隔。管理图标在 24 × 24 网格上逐像素绘制，各功能分别配色，用主色块、暗部和高光表现层次。1× 下无文字标签和独立常驻底框也能看清轮廓与状态细节。每次打开工具条，图标依次点亮一遍。按下时只点亮当前键并描亮边，图标、工具条和底图都不下沉，触区不变。有效轻点松手即生效。原地切换照片播放模式、温度单位、时间制或像素分类时，新图标播放与功能对应的短动画，下方文字提示同步更新，工具条保持打开。点击进入子页也有可见反馈，页面立即切换。开启减少动态时直接显示静态图标、按键高亮和状态提示。轻点外部关闭。歌词直接进入效果列表。

**Strip notices / 工具条下方的提示**　On Clock, Photos and Pixel, centre the notice horizontally at y = 76 px on the 160 × 128 screen. This places its optical centre 12 px below the screen centre, leaving space for the strip. Keep this position for short and long messages. Centre both lines together if the text wraps. Leave clearance for the mute badge when the text is wide. Preserve the empty album prompt and the empty custom group name, 0/12 and “Add art in the app” without a second notice covering them. Touch targets and navigation stay unchanged.

表盘、照片、像素在工具条下方显示功能提示，水平居中。视觉中心统一为 y = 76 px，比屏幕中心低 12 px，给上方工具条留白。短文案、长文案共用同一中心，换成两行时整块居中。宽文案与静音标记需要时相互避让。保留空相簿提示，以及空自定义组的分类名、0/12 和「在 App 添加作品」，避免提示叠字。触区与跳转保持不变。

**Pixel categories / 像素分类 · `module.pixel`**　Start on Picks. Each tap on the left key advances one row in the table below and wraps after Custom 3. The icon always represents the current category. Swiping up or down browses the current group. Each group remembers its position.

默认显示推荐。每点一次左键，按下表顺序切换到下一类，自定义3之后回到推荐。图标显示当前分类。上下滑动只浏览当前分类的作品，各类独立记忆浏览位置。

| Category / 分类 | Icon / 图标 | Content / 内容 |
| --- | --- | --- |
| Picks / 推荐 | Heart / 爱心 | The app can supply popular square animations from the Divoom community. The simulator starts with four original local examples and has no live community feed. An empty feed shows “No picks yet”. App 可推送 Divoom 社区热门方形动画。模拟器默认提供四个原创本地示例，尚未连接社区实时服务。空列表提示「暂无推荐」。 |
| Music EQ / 音乐EQ | Spectrum / 频谱 | The system visualizer responds to the music spectrum during playback and settles when paused or muted. Selecting it leaves the hardware EQ sound preset unchanged. 系统提供的音乐可视化随播放频谱变化，暂停或静音时回落。切换到此分类保留实体 EQ 键所选的音效预设。 |
| Custom 1 → 2 → 3 / 自定义1 → 2 → 3 | Numbered icons / 数字 1、2、3 | Three independent groups each hold up to 12 user-selected works. They start empty. The app supplies artwork and the simulator saves it locally. Empty groups prompt the user to add art in the app. 三组独立存储，初始为空，每组最多 12 张用户自选像素图。支持 App 传入，模拟器保存在本地。空组提示「在 App 添加作品」。 |

**Pixel borders / 像素边框**　`module.pixel` keeps eight choices in order. No border leaves a plain background, black by default. The other seven designs use light tinted by the artwork, a glass checkerboard, offset neon tubes, scanlines with a fading trail, diagonal colour flow, staggered terracotta bricks and LED bars with peak markers. Draw only in columns 0–15 and 144–159. Leave the artwork in columns 16–143 untouched. Use the same pattern source for playback and previews. Draw each 50 × 40 px preview directly on its native grid with two 5 px strips and a 40 × 40 px grey placeholder.

八种边框顺序不变。无边框时左右仅保留底色，默认为黑色。氛围光取作品颜色，像素框用玻璃棋格，霓虹双线用折线灯管，扫描线带余辉，流光渐变斜向流动，像素砖块用错缝陶砖，律动光柱带峰值标记。全屏只在第 0–15 和 144–159 列绘制边框，保留第 16–143 列的完整作品。缩略图与全屏共用图案，在 50 × 40 px 原生网格上绘制。左右各占 5 px，中央为 40 × 40 px 灰色占位图。

All five categories share the selected play time (one loop or 3, 5, 10, 15, 30 or 60 seconds) and border. The picker shows a 2 × 2 grid of four unlabelled previews per page. Swipe vertically to change pages. Dots show the page and a theme-coloured outline marks the selection. The default is no border.

五类共用播放时长和边框，切换分类后保留已选配置。时长可选播放一遍或 3、5、10、15、30、60 秒。边框选择页每屏按 2 × 2 排列四个无名称预览。上下滑动整屏翻页，轮播点显示页码。选中项仅以主题色描边标记，默认无边框。

**模拟器导入与验证 / Simulator imports**

在机身下方的「像素设置」选组并点加号，可多选静态 PNG、GIF、WebP。每件上限 4 MiB、240 帧。动画需要浏览器支持 ImageDecoder。保存后刷新仍保留当前浏览器中的三组作品，取消则放弃本次增删。确认恢复出厂会清除本地三组。音乐EQ 可导入最多 20 MiB、5 分钟的本地音乐，离线提取 16 个频段供预览使用，不会播放或保存音频。原生解码支持取决于浏览器。

Open Pixel settings below the device, choose a group, press + and save. Static PNG, GIF and WebP are accepted up to 4 MiB and 240 frames per work. Animation requires ImageDecoder. Groups persist in the browser until a confirmed factory reset. Music EQ accepts a local track up to 20 MiB and 5 minutes. Offline decoding provides 16 bands without playing or storing the audio.

The host page can deliver a feed via events on the mounted `[data-testid=device]` element. The simulator never polls the community. The host owns feed selection, ranking and authorisation. Use `npm run verify:pixel` to check delivery and storage.

宿主页负责获取、排序与授权。向已挂载的模拟器元素派发以下事件即可测试。推荐批次会替换当前会话的示例，传入空数组会显示暂无推荐。每帧使用同尺寸原生 PNG 的 data URL，delays 按毫秒填写。频谱从低到高传入 16 个 0 至 1 的值，传入 null 恢复本地频谱。

```js
const device = document.querySelector('[data-testid=device]')
const send = (topic, detail) => device.dispatchEvent(new CustomEvent('bartoo:pixel-' + topic, {detail}))
// frameA and frameB are 32 × 32 PNG data URLs supplied by the host.
send('recommendations', [{name:'Ocean', size:32, frames:[frameA,frameB], delays:[125,125], hue:'#308cdf'}])
send('spectrum', [1,.9,.7,.4,.2,.1,.1,.1,.2,.3,.5,.4,.3,.2,.1,0])
send('spectrum', null)
```

The equivalent model calls are `dispatch('app', {pixelRecommendations: items})`, `dispatch('app', {pixelSpectrum: levels})` and `dispatch('app', {pixelCustom: {group: 1, items}})`. Model calls only update memory. Group numbers are 1–3. The file picker saves user artwork in IndexedDB.

Slideshow themes / 幻灯片主题: the transition the full-screen photo uses to move to the next one, like the iPhone's slideshow themes but flat only (no zooming or 3D), 0.7 s at about 30 fps: Dissolve (default; the new photo fades in), Push (the new photo pushes the old one out in the swipe direction), Slide (the new photo slides in over the old one), Wipe (a white line sweeps across), Blinds (eight 16 px slats open together) and Pixelate (16 px blocks appear in a scattered order). The photo always fills the screen. 全屏照片切换到下一张的过渡动画，类似 iPhone 幻灯片主题，只做平面运动（不缩放、不做 3D），时长 0.7 秒、约 30 帧每秒：溶解（默认，新照片淡入）、推移（沿滑动方向推出旧照片）、滑入（新照片滑入盖住旧照片）、擦除（白色亮线横扫）、百叶窗（八条 16 px 叶片同时翻开）、像素化（16 px 方块打散拼出）。照片始终全屏。

Albums and photos / 相簿与照片: albums work like the iPhone's. Family and Travel hold some photos, Night and Starry sky start empty (no Favourites feature), and the last album, All photos, holds every photo on the device. Choose album (its own title) shows four whole 50 × 40 cover previews per screen, the screen's 5:4 shape, 2 × 2 at x 20 and 86 with 16 px and 12 px gaps, no names, 3 px corners and two darker cards stacked behind each so it reads as an album; up and down switch whole screens and grey carousel dots at the right show which one; an empty album shows the grey default photo icon. Inside an album the header shows the album name and a multi-select key at the right (36 × 24). Photos are a 3 × 3 grid of 44 × 30 crops with 2 px corners and 5 px and 4 px gaps across x 9–151 and y 28–126, so nine show whole; each target takes in half the gaps (49 × 34); no text; a scroll bar appears in the right margin when there are more than nine. While selecting, each photo shows a 12 px pixel rounded box at the bottom right on a solid dark backing (no transparency): grey and empty when unpicked, solid white with a 2 px check and a white frame round the photo when picked; a floating delete key (trash and count, centred on one row) replaces the title once a photo is picked. A tap on a photo opens it full screen with a top sheet (124 × 44 at x 18) holding three icons: back to the album (a return arrow), play from this photo and delete; a tap on the photo shows or hides the sheet and up and down swipes move through the album. 相簿逻辑与 iPhone 一致：家人、旅行各含部分照片，夜景、星空两个空相簿（不做收藏功能），末尾「全部照片」包含设备上所有照片。「选择相簿」页（独立标题）每屏完整显示四个 50 × 40 的 5:4 封面预览（2 × 2，位于 x 20 与 86，列距 16 px、行距 12 px，圆角 3 px，后方叠放两层较暗卡片表示相簿），不显示相簿名，上下滑整屏切换，右侧灰阶轮播点标示所在屏；空相簿显示灰度默认照片图标。进入相簿后顶栏标题为相簿名，右侧为多选键（36 × 24）。照片为 3 × 3 排布的 44 × 30 裁切缩略图，圆角 2 px，列距 5 px、行距 4 px，占 x 9–151、y 28–126，九张完整显示；触区含半个间距（49 × 34），不显示文字；超过九张时右边距显示滚动条。多选时每张右下角显示 12 px 像素圆角方框，垫实色深底、不用透明度：未选为灰色空框，选中为白色实心框内 2 px 粗对勾并给照片加白框；选中后顶栏标题处浮出删除键（垃圾桶与张数上下居中对齐）。点一张照片进入单张全屏，顶部浮层（x 18 处 124 × 44）三个图标：返回相簿（回转箭头）、从此张播放、删除；轻点照片显示或隐藏浮层，上下滑切换同相簿照片。

Boot animation / 开机动画: in standby, holding power for about 1 s starts the device with an 8 s boot animation (the hardware's cold-start time; 250 frames of 32 ms), drawn in code on the 160 × 128 grid as a 40 × 32 LED dot matrix in magenta, violet and cyan on deep navy. It cannot be skipped: touch and keys do nothing until it ends, except that turning VOL scales the pulses, the sweep and the equaliser and sets the boot sound's volume, and mute silences the sound. It shows a smart speaker starting up: the centre dot powers on and a scan line lights the rows (0–0.8 s); the matrix draws the device outline and checks the two knobs, the four buttons and the screen one by one, cyan while checking and magenta when done (0.8–1.9 s); two driver rings pulse around a sweep wave rising from low to high frequency (1.9–2.9 s); outer nodes send data pulses into a central core (2.8–3.7 s); the core bursts into an aurora that gathers into one line (3.5–4.4 s), which opens into the Divoom wordmark at 2×, a 64 × 30 bitmap without the ® mark (4.0–4.6 s); a glint sweeps it twice over a dot equaliser (4.6–7.0 s); the dots switch off from the edges in to one pixel that blooms and goes out (7.0–8.0 s). A row of progress dots along the top fills over the first 7 s. The boot sound follows the same timeline: an 8 s WAV file (`src/device/audio/boot-sound.wav`, rendered from the code-synthesised sound by `scripts/render-boot-sound.mjs`) that loads when the power button is pressed, because browsers only start audio from a gesture, and plays with the animation; if it cannot load, the same sound is synthesised live. Power button: while running, a short press turns the screen off and another turns it on (music and the strip carry on); holding about 1 s goes to standby. In standby a short press does nothing; only a hold starts the device, always through the boot animation. First setup opens the language list, then the App QR code. Skip continues to the clock. Later boots return directly to the clock. 待机时按住电源约 1 秒开机，先播 8 秒开机动画（对应硬件冷启动时间，250 帧 × 32 ms），在 160 × 128 网格上由代码绘制为 40 × 32 LED 点阵，配色为深海军蓝底上的品红、紫、青。不可跳过：播放期间触控与按键无效，但旋转 VOL 会实时改变脉动、扫频与均衡器幅度和开机音效音量，静音键可静音。内容表现智能音箱的启动：中心像素上电、扫描线逐行点亮（0–0.8 秒）；点阵画出设备线框，逐个自检两个旋钮、四个按键与屏幕，检查中为青色、完成为品红（0.8–1.9 秒）；两只扬声器单元脉动，中间扫频波由低到高（1.9–2.9 秒）；外围节点向中心核心发送数据光点（2.8–3.7 秒）；核心迸发极光并汇聚成一条光束（3.5–4.4 秒），光束绽开为 2 倍 Divoom 标识（64 × 30 位图，不含 ® 标，4.0–4.6 秒）；高光两次扫过，下方点阵均衡器律动（4.6–7.0 秒）；点阵由外向内熄灭成一颗像素，绽放后熄灭（7.0–8.0 秒）。顶部一排进度点在前 7 秒内走满。开机音效按同一时间线播放：8 秒 WAV 文件（`src/device/audio/boot-sound.wav`，由 `scripts/render-boot-sound.mjs` 从代码合成音效渲染），因浏览器只允许在用户操作时开始播放声音，按下电源键时即预载，并与开机动画同步播放；文件无法加载时改用实时合成的同一音效。电源键：运行中短按熄屏，再短按亮屏（音乐与灯带不变）；按住约 1 秒进入待机。待机时短按无效，只有长按才开机，且每次开机都先播开机动画。首次设置先选语言，再显示 App 二维码，点「跳过」进入表盘。此后开机直接进入表盘。

**Confirmation / 确认弹窗**　Disconnect and Unpair each ask once from Bluetooth settings. Photo and face deletion and both Factory reset steps use the same 140 × 84 sheet at (10, 22). Cancel is left, action right. Tapping outside cancels. Blank space inside is inert. Holding M disconnects directly.

蓝牙设置中的断开连接与取消配对各确认一次。删除照片、删除表盘与恢复出厂的两步确认共用相同的 140 × 84 面板，左上角位于 (10, 22)。取消在左，操作在右。点面板外取消，面板内空白不响应。长按 M 直接断开。

Delete faces / 删除表盘: the delete key at the top right of the face list turns delete mode on (the key turns red) and off; in delete mode each row ends with a red trash mark instead of the check, and a tap on a row asks for confirmation ("You can download it again in the App"); after a delete the list stays in delete mode. Back first leaves delete mode, then the list. At least one face stays: with one left, a tap shows a light notice in the middle, "Keep at least one face". 表盘列表右上角的删除键开关删除模式（开启时变红）；删除模式下各行末尾的对勾改为红色删除标记，点行弹出确认（删除后可通过 App 下载使用），删除后仍停留在删除模式。返回先退出删除模式，再离开列表。至少保留一个表盘：只剩一个时点按，屏幕中央弱提示「至少保留一个表盘」。

**Settings / 设置**　`module.settings` fits Bluetooth, Language and About on one screen. Each full-row target keeps its leading icon and a single arrow at the right edge. The Bluetooth row has no connection dot in any state. Open Bluetooth for connection details. Only Language scrolls through the 19 choices. In About, read firmware version and free space above the red reset button. The two reset confirmations and the first-run language flow remain in place.

设置首页固定三行，蓝牙、语言、关于。保留整行触区、左侧图标和右侧进入箭头。蓝牙行在各连接状态下均不显示状态圆点，进入蓝牙页查看连接状态。仅语言列表需要上下滚动，保留十九种语言。关于页上方两行依次为固件版本与剩余空间，底部为红色恢复出厂按钮。沿用两步确认，完成后回到首启语言选择。

**Photo settings / 照片设置**　`module.photos` uses the same centred title and top-left Back key as Bluetooth. All five rows share the 23 × 23 px colour pixel icon tiles, trailing arrows for links and indented dividers from Settings. Keep the existing touch targets and scroll vertically with three rows visible. Long translations adapt the font size or wrap within the label column. Keep the icon visible in every language and leave space for the trailing control.

照片设置沿用蓝牙页的居中标题和左上角返回键。五行图标统一为 23 × 23 px，像素图标的彩色底和缩进分隔线与设置首页一致。前两行右侧使用与设置首页一致的进入箭头。保留每屏三行、上下滚动和原有触区。长译文在文字列内自动调整字号或分行，各语言始终保留图标，文字不遮挡右侧控件。

| Row / 设置项 | Icon / 图标 | Right edge / 右侧 |
| --- | --- | --- |
| Playback speed 播放速度 | Speedometer 速度表 | Arrow 进入箭头 |
| Slideshow theme 幻灯片主题 | Landscape 风景 | Arrow 进入箭头 |
| Reverse order 倒转顺序 | Opposing arrows 反向双箭头 | Switch 开关 32 × 18 px |
| Show clock 显示时钟 | Clock face 表盘 | Switch 开关 32 × 18 px |
| Show weather 显示天气 | Sun behind a cloud 晴间多云 | Switch 开关 32 × 18 px |

**Bluetooth / 蓝牙**　`settings.connection` keeps Auto-connect in row 1, on by default. Row 2 and row 3 follow the current link and pairing. Available actions use blue (`#2094FA`) text and icons. Muted status rows ignore taps. 蓝牙页首行固定为自动连接，默认开启。后两行随连接和配对状态更新。可操作项的文字和图标均为蓝色 `#2094FA`，弱色状态行不响应点按。

| State / 状态 | Row 2 / 第二行 | Row 3 / 第三行 |
| --- | --- | --- |
| Connected 已连接 | Disconnect · 断开设备 | Unpair · 取消配对 |
| Paired, disconnected 已配对但断开 | Muted Disconnected with a slashed device icon · 弱色「已断开」与带斜线的设备图标 | Unpair · 取消配对 |
| Unpaired 未配对 | Muted Not Connected with a slashed device icon · 弱色「未连接」与带斜线的设备图标 | Muted Not paired with a slashed pairing icon · 弱色「未配对」与带斜线的配对图标 |

Ask once for confirmation for either action. Recheck the link and pairing before applying it. If the action has become unavailable, do nothing. Disconnect keeps the pairing and Auto-connect preference and suppresses retries for the current power session. At next power-on, try a saved phone only if Auto-connect is on. Unpair drops the link and removes the pairing.

两项操作均先确认一次。确认时重新核对连接和配对状态，操作失效则不执行。主动断开保留配对和自动连接开关，本次开机不主动回连。下次开机仅在开关开启且已配对时尝试回连。取消配对会断开并清除配对记录。

**Control menus / 按键菜单**　`overlay.feedback` opens LIGHT, EQ and M across all 160 × 128 pixels. The first press shows the current selection. Switching keys replaces the menu. Omit the header, Back target, outlines and side previews. After 3 idle seconds or Esc / back, restore the original view, scroll position and default strip control. LIGHT、EQ 和 M 首按全屏预览当前项，换键时替换当前菜单。屏内无顶栏、返回热区、卡片边框或相邻预览。空闲 3 秒或执行 Esc / back 后恢复原页面、滚动位置与灯带亮度调节。

**Simulator defaults / 模拟器初始值**　`prototype.fixtures` sets volume to 16, strip and display brightness to 100% and the strip colour to amber orange. Reloading, resetting or changing scenarios restores the starting values. 模拟器默认音量 16，灯带和屏幕亮度均为 100%，静态灯色为琥珀橙。刷新、重置或切换场景后恢复初始值。

**LIGHT**　`control.light` adjusts strip brightness on a direct turn. Press once to view it. Further presses slide the whole page through screen brightness, static light, effects and back to the strip. Tap one of four dots below the artwork to jump to a function. Keep only the function name at the bottom. 直转即调灯带亮度。首按查看当前灯带亮度，续按整页横移，依次切到屏幕亮度、静态灯光、动态灯效，再回灯带亮度。轻触主图下方四个位置点之一，直达对应功能。底部仅保留一行功能名。

**Light choices / 灯光选择**　`settings.rgb` recalls colour and effect separately. Browsing functions preserves the current output. A turn, arrow tap or horizontal swipe applies the adjacent choice immediately and wraps at either end. Tap the centre to apply the displayed choice without advancing. Applying from zero restores one brightness step. 静态与动态互斥，各自记住上次选择。切换功能保留原灯光。灯带为橙色时，切到上次的呼吸预览仍亮橙色。转一格、点右箭头或向左滑立即应用渐变，直接点中央则应用呼吸。两端循环，重复点中央不前进，灯灭时应用一次恢复一个亮度步长。

- **Static / 静态**　Ten colours return to the starting choice in half a turn. 半圈十格，依次为珊瑚红 `#FF3838`、琥珀橙 `#FF851B`、柠檬黄 `#FFD93D`、翡翠绿 `#20E878`、冰川青 `#00E5E0`、深海蓝 `#2080FF`、霓虹紫 `#9855FF`、樱花粉 `#FF559C`、暖白 `#FFCE91`、自然白 `#FFFFFF`。
- **Effects / 动态**　Breathing, Gradient, Flow, Wave, Rainbow, Starlight, Chase and Rhythm repeat every eight detents. 八格循环依次为呼吸、渐变、流光、波浪、彩虹、星光、跑马、律动。实际灯带显色和音乐响应需样机验证。

### Scrolling / 滚动

Scroll lists only when they extend past the screen. 仅超过一屏的列表跟随手指滚动。

- The list follows the finger 1:1. Past either end it stretches like a rubber band that tends to 24 px. 列表 1:1 跟手；越过两端时像橡皮筋一样拉伸，最多约 24 px。
- On release the list keeps the finger's speed (measured over the last 80 ms), glides about a third of a second further on a spring and rests on a whole row. A slow drag held before release does not glide. 松手时沿用最后 80 ms 的手指速度，用弹簧再滑行约三分之一秒，停在整行上；慢拖后停住再松手则不滑行。
- A drag never moves the focus and never selects. Touching a gliding list stops it without a tap. 拖动不移动焦点、不触发选择；触碰滑行中的列表只会让它停下。
- Only rows fully inside the viewport are touch targets; a row cut by an edge stays drawn but is inert. 只有完整显示的行才有热区，被边缘切开的行只显示、不响应。
- Keys and the encoder still move the focus one row; the list scrolls smoothly to keep it in view. 按键与旋钮仍逐行移动焦点，列表平滑滚动保持其可见。

### Position / 位置提示

Module and list position marks are neutral. The right rail uses `#c4bfb5` for the current position, `#504d47` for other positions and `#36342f` for the track. LIGHT dots select functions and EQ dots select presets. 模块与列表使用灰阶位置标记。LIGHT 的点选择功能，EQ 的点选择预设。

| What / 什么 | Shape / 形式 | When / 何时 |
| --- | --- | --- |
| Scroll bar · 滑动条 | The 1 px thumb at x 157 reflects the visible share and offset. It shortens during overscroll. x 157 处 1 px 宽，长度反映可见比例，位置随滚动量变化，越界时缩短。 | Lists longer than the screen. 超过一屏的列表。 |
| Carousel dots · 轮播点 | Vertical 1 × 2 px marks at x 157 on a 4 px pitch. The current screen uses a 1 × 5 bar. x 157 处竖排 1 × 2 px 点，节距 4 px，当前屏为 1 × 5 短条。 | Paged grids and brief feedback for pixel works. No Settings paging. 多页宫格常驻，像素作品切换时短暂显示，设置无翻页点。 |
| Control dots · 按键菜单位置点 | Use dim grey 3 × 3 px dots and a subdued 7 × 3 px dash for the active position. Space centres 12 px apart. 未选中用 3 × 3 px 暗灰点，选中用 7 × 3 px 低亮度短线，中心间距 12 px。 | Four on every LIGHT page and five for EQ. No separate colour, effect or source dots. LIGHT 各页均为四点，EQ 五点。颜色、灯效与音源不另设位置点。 |
| Module · 模块 | A row of 2 px dots at the bottom (y 121); the current module is a 6 × 2 white bar, the others one dark grey. 底部 y 121 一排 2 px 小点，当前模块为 6 × 2 白色短条，其余为同一深灰。 | One feedback period after a left/right swipe. 左右切换后显示一个反馈周期。 |

Switching faces or photos shows the content directly, without text or position marks. The simulator uses six 160 × 128 bitmaps to populate a 15-photo library. 切换表盘与照片直接显示内容，无文字或位置点。模拟器用六张 160 × 128 位图及镜像、裁切版本组成 15 张照片的图库。

## 2. Frames / 标准框

| Frame / 框 | Geometry (px) / 尺寸 | Use / 用途 |
| --- | --- | --- |
| Full screen 全屏 | 160 × 128 | Clock, photo, lyrics content. Photos play with no caption. 内容页，照片播放时不显示文字。 |
| Pixel canvas 像素画布 | Centre the 128 × 128 canvas at (16, 0). Map 128, 64, 32 and 16 px squares at 1×, 2×, 4× and 8× with integer pixel replication. The selected border fills both 16 px side strips (none, ambient light, pixel frame, neon lines, scanlines, colour flow, pixel bricks or EQ bars). | 128 × 128 画布从 (16, 0) 开始。边长 128、64、32、16 px 的方形作品依次按 1、2、4、8 倍整像素复制，完整居中。左右各 16 px 填充所选边框。 |
| List 列表 | Header 24 px. Three 146 × 32 rows at x 7 and y 26, 60, 94. The rail stays at x 157. 顶栏高 24 px，三行之间间隔 2 px，两侧各留 7 px。 | Face, lyric, choice, language and photo settings lists. 表盘、歌词效果、选项、语言及照片设置列表。 |
| First setup 首次设置 | No header. Four 32 px rows. Air and Ultra use 146 × 24 faces with 6 px gaps. Air adds an arrow when room permits. 无顶栏，四行热区各高 32 px。留白与 Ultra 的可见行高 24 px，间隔 6 px，留白在宽度足够时加箭头。 | Language → App QR code → Skip. 选择语言 → App 二维码 → 跳过。 |
| Management 管理浮层 | Clock strip at y 6, height 36. Other strips at y 8, height 40. Radius 10, outline 1, dividers 16 px high. Four keys span 146 px at x 7. Three span 124 px at x 18. 表盘工具条从 y 6 开始，高 36 px，其他工具条从 y 8 开始，高 40 px。四键宽 146 px，三键宽 124 px。圆角 10 px，描边 1 px，分隔线高 16 px。 | Clock and Photos use four keys. Pixel and single-photo view use three. 表盘和照片四键，像素和单张照片三键。 |
| Strip targets 工具条热区 | All start at y 6 and are 44 px tall. Air uses 38 px keys from x 4 or 23. Other themes use 36 px from x 8 or 26. Single-photo tools always use 36 px from x 26. 四键与三键起点依次为留白 x 4、23，其他主题 x 8、26。单张照片固定从 x 26 开始。 | Only the 30 × 32 face lights on press. 按下高亮范围为 30 × 32，保留整键热区。 |
| Grid 宫格 | Albums and borders use 2 × 2 previews of 50 × 40. Photos use 3 × 3 crops of 44 × 30 in 49 × 34 targets. | 相簿与边框每屏四张 50 × 40 预览，照片每屏九张 44 × 30 缩略图，触区为 49 × 34。 |
| LIGHT / EQ | Centre static light, animated effects and EQ artwork optically at (80, 48). Place the selector at y 89 and the light grey 12 px label at y 111. LIGHT dot centres are x 62, 74, 86 and 98. EQ centres are x 56, 68, 80, 92 and 104. | 静态灯光、动态灯效和 EQ 主视觉中心为 (80, 48)。选择条居中，点中心 y 89，LIGHT 四点中心 x 为 62、74、86、98，EQ 五点为 56、68、80、92、104。底部单行功能名或预设名使用 12 px 浅灰字，中心在 y 111。 |
| Side icons 侧键图标 | Both brightness pages, static light, effects and EQ share a 12 × 12 px grid. Centre the side icons at (15, 64) and (145, 64), aligned with the slider. Only the pressed icon brightens and moves to y 65. Reduced motion keeps only the highlight. | 灯带亮度、屏幕亮度、静态灯光、动态灯效与 EQ 共用 12 × 12 px 图标网格。减号或左箭头中心为 (15, 64)，加号或右箭头为 (145, 64)，与亮度滑条同高。按下时仅命中一侧提亮并移至 y 65，减少动态时仅提亮。 |
| Position selector 位置选择条 | One touch target covers y 74–107 and extends 22 px beyond each outer dot centre. LIGHT uses 80 × 34 px and EQ uses 92 × 34 px. A tap selects the nearest dot horizontally. | 整条共用一个触区，覆盖 y 74–107，两端各从最外点中心向外延伸 22 px。LIGHT 触区为 80 × 34 px，EQ 为 92 × 34 px。轻触条内任意位置，选中横向最近的点。 |
| Static / Dynamic 静态与动态 | Use a shaded pixel lamp for static light and distinct artwork for each effect. Arrow targets span x 0–35 and 124–159 at y 0–73, then narrow to x 0–31 and 128–159 at y 74–85. The centre applies the displayed choice. | 静态用彩色灯珠，动态用各自图案。左右箭头与横滑切换颜色或灯效，中央 88 × 74 px 应用所示项。两侧 36 px 宽的箭头触区在 y 74–85 收窄为 32 px，避开位置选择条。切换后保留功能点与底部功能名。 |
| Settings 设置 | Root targets span 160 × 42 at y 1, 43, 85. Bluetooth and About use a 24 px header and rows of height 34 at y 26, 60, 94. | 首页三行整行可点。蓝牙开关和操作使用整行热区。关于前两行只读，底部红色按钮恢复出厂。 |
| Readout 反馈面板 | Mute and unmute share one opaque 148 × 30 panel at (6, 3), radius 9. Keep the 22 × 22 tile at (12, 7) and the text centre fixed. Move both states down 66 px when the tool strip is open. Turning VOL uses a standalone speaker. | 一级页「已静音」和「已恢复声音」共用 (6, 3) 处的 148 × 30 不透明面板，圆角 9 px。22 × 22 图标底块固定在 (12, 7)，文字中心不动。管理工具条展开时两态均下移 66 px。转动 VOL 时使用独立扬声器图标。 |
| Header readout 顶栏反馈 | Use the same 148 × 22 panel at (6, 1) for mute and unmute on subpages with a header. Where present, the icon tile measures 18 × 18. | 顶栏子页静音和恢复共用 (6, 1) 处的 148 × 22 面板，图标底块为 18 × 18，保留首行文字和缩略图。全屏按键菜单单独展示。 |
| VOL 音量 | `control.volume` shows a dark top panel with a fine outline and no text or digits. On the left, a pixel speaker has no backing tile. Its waves vary with volume. On the right, a thin, continuous 100 px horizontal track has a warm orange fill and a bright round thumb. Both follow levels 0–16 in one-level steps. Taps pass through. | 转动 VOL 时，顶部深色反馈条带细描边，无文字和数字。左侧像素扬声器无浅色底块，声波随音量变化。右侧 100 px 连续细横条用暖橙色填充，亮色圆形滑钮随音量同步移动。每格调 1 级，0 无声，16 满量。静音保留原档位。触摸穿透，原有触区不变。 |
| Brightness readout 亮度读数 | Centre the 21 × 13 px strip icon or 19 × 15 px display icon at (80, 14). Confine the brief glint to the icon and skip it with reduced motion. Use the primary text colour for the 22 px tall digits at y 29–50, centred near y 40. Centre the full readout at x 80 using the visible width of the digits and percent sign together. | 顶部灯带图标为 21 × 13 px，屏幕图标为 19 × 15 px，中心均为 (80, 14)。闪光限定在图标内，短暂闪亮一次后静止，减少动态时省略闪光。下方数字用主文字色，高 22 px，覆盖 y 29–50，中心约在 y 40。按数字与百分号的实际字形总宽，将完整读数居中于 x 80。 |
| LIGHT 亮度 | Use warm orange for the strip (0–100%) and ice blue for the screen (10–100%). Each detent adjusts the selected brightness by 10 percentage points. Draw a high-contrast 90 × 6 px track from x 35, centred on y 64. The thumb centre travels 80 px from x 40 to 120. | 灯带亮度用暖橙色，范围 0–100%。屏幕亮度用冰蓝色，范围 10–100%。独立记忆，每格调 10 个百分点。高对比滑条左缘 x 35，宽 90 px，高 6 px，滑块中心沿 y 64 在 x 40–120 间移动，行程 80 px。 |
| Brightness touch 亮度热区 | At y 0–41, the left and right halves step down and up. At x 0–31 and 128–159, the two keys extend through y 85. The slider accepts touches at x 32–127 from y 42 to 73. Swipe right to brighten or left to dim. | 上方 y 0–41 左半屏减一档、右半屏加一档。边缘 x 0–31 和 128–159 的按键触区向下延伸至 y 85。滑条触区为 x 32–127、y 42–73。可点按、拖动滑条、右滑增亮或左滑调暗。 |
| Source 音源 | `control.source` uses two equal 80 × 128 px targets. USB audio stays on the left and Bluetooth on the right. Use short labels, a moving underline for selection and a separate disconnected state. | 首按 M 只预览。点另一项、再按或横滑才切换，暂停并重置进度。未连接仍可选。重复点当前项保持播放。长按约 1 秒断开蓝牙。 |
| Keys 按键 | Holding VOL shows power progress. Mute, play, pause and strip power pair an icon with a short message. Each key press gives one response. Previous and Next use a top capsule for the action or an unavailable warning. Subsequent input replaces it. | 按住 VOL 显示待机进度。静音、播放、暂停和灯带开关配简短文字。一次按键只反馈一次。上一首和下一首只在顶部提示动作或会话不可用。后续按键直接替换提示，不追加曲名弹窗。 |
| EQ 均衡器 | `settings.sound` centres the animated spectrum. The first press shows the preset. Press again or tap the centre to advance. Use arrows, horizontal swipes or LIGHT to step in either direction. Tap any dot to jump. Keep playback and Pixel category unchanged. | 中央为动态分段频谱，原声白、高保真蓝青、户外绿、复古琥珀、游戏紫粉。箭头触区与静态、动态相同。轻触任一位置点直达，立即生效，底部显示预设名。 |
| Text 文字提示 | Without a strip, use a 24 px capsule at y 54 or a 148 × 44 two-line panel at (6, 44) for text wider than 136 px. With a management strip open, centre either text block optically at y = 76 px. Allow clearance for the mute badge. | 普通单行提示用 24 px 胶囊，文字超过 136 px 时改双行。管理工具条打开时，单行或双行提示均以屏幕 y = 76 px 为视觉中线，宽文案与静音标记相互避让。 |

**Header and feedback / 顶栏与反馈**　On ordinary subpages the 24 px header masks scrolling up to y 26. Back and optional action use 36 × 24 targets at x 0 and 124. Air and Ultra use a 22 × 20 rounded back key and a 20 px circular action key. Centre the title at 12 px or 10 px. Longer titles start at x 30 (Air and Ultra) or x 36, paging when necessary.

普通子页顶栏高 24 px，遮住滚到 y 26 以上的内容。左右热区均为 36 × 24。留白和 Ultra 用 22 × 20 圆角返回键及 20 px 圆形操作键。标题优先用 12 px 或 10 px 居中，放不下时从返回键后起排，必要时分页。

The mute mark is an 11 × 9 px red speaker with a cross (`#ff514f`) and a 1 px dark outline. Centre it at (149, 8) in the normal view, including Settings. Use (149, 12) on headers, (116, 12) beside a header action and (149, 58) below the tool strip. On the horizontal digital face with its strip open, use (149, 119) below the ticks. The mark accepts no input. Hide it while a notice occupies its corner or a LIGHT, EQ or M menu is open. Show it again only if still muted. Unmuting or turning VOL clears the mark.

静音标记为 11 × 9 px 红色喇叭带叉（`#ff514f`），外沿为 1 px 深色轮廓。含设置在内的一级页右上角中心为 (149, 8)。顶栏中为 (149, 12)，顶栏有右键时移到 (116, 12)。管理工具条展开时移到下方 (149, 58)，横排数字表盘展开时改放在秒刻度下方 (149, 119)。标记不接收触摸。右上角被反馈占用或打开 LIGHT、EQ、M 全屏菜单时暂隐，退出后按当前静音状态恢复。恢复声音或转动 VOL 时移除标记。

## 3. Touch targets and safe area / 热区与安全区

- Use 32 px (about 7 mm) as the standard row height. System rows are 36 px high and management keys 44 px high. Top-edge actions use 36 × 24 targets. 常规行高 32 px（约 7 mm），系统行高 36 px，管理键高 44 px，贴顶操作键触区为 36 × 24。
- Keep neighbouring targets separate. Inset artwork and press faces within the full target. 相邻热区不重叠，图形与按下高亮可内缩，保留完整热区。
- Edge targets run to the screen edge (Fitts): the header keys start at y 0. 贴边目标延伸到屏幕边缘：顶栏键从 y 0 起。
- Safe area gradient / 安全区梯度: outer 2 px guard (no essential ink), 4 px card inset, 6 px text inset. 外沿 2 px 不放关键内容，卡片 4 px，文字 6 px。
- Blank space never selects the focused item; a tap only counts if press and release land on the same target. 空白不选择焦点；按下与抬起须在同一目标。
- Tap versus swipe / 轻点与滑动判定: thresholds are measured in screen pixels so a finger counts the same on the desktop device, the phone simulator and small previews. A tap must start and end within 16 CSS px of the press (7–16 LCD px); anything that moves further is never a tap. A swipe needs 32 CSS px (12–32 LCD px) and its main direction must be at least 1.4 times the other, so a slanted flick does not trigger both. Sliders follow the finger only after a sideways move; a vertical drag that starts on a slider scrolls the list, and a tap on the track jumps the thumb there. 判定阈值按屏幕像素计算，桌面设备、手机模拟器与小预览手感一致。轻点要求按下到抬起的位移不超过 16 CSS px（折合 7–16 LCD px），移动更远即不算轻点；滑动需达到 32 CSS px（12–32 LCD px），且主方向位移至少为另一方向的 1.4 倍，斜向划动不会同时触发两种方向。滑块只在横向移动后才跟手，从滑块上开始的竖向拖动照常滚动列表，点按滑轨则滑块跳到该处。
- Destructive actions (factory reset) use the danger colour, a chevron to a second level and a two-step confirmation. 危险操作使用警示色并二次确认。

## 4. Type and icons / 字体与图标

- Use the native 12 px LCD strike on a 16-row line, with Unifont fallback. Keep whole pixels. Enlarge the current lyric to 2× when it fits in 156 px. 正文用原生 12 px 点阵，行高 16 px，缺字回退 Unifont。当前歌词放得进 156 px 时用 2 倍字形。
- In 12 px body text, leave 1 px between neighbouring Han, kana and Hangul glyphs (13 px pitch). 12 px 正文中相邻汉字、假名、谚文之间留 1 px（字距 13 px）。
- On all four LIGHT pages and EQ, centre the function or preset name on a single line at (80, 111). Use the existing native 12 px strike in light grey, dimmer than the main readout. Leave 2 px between neighbouring Han characters. No separate title font is required. Keep source labels and list typography unchanged. LIGHT 四个功能名和 EQ 当前预设名均在 (80, 111) 单行居中。共用已有的原生 12 px 字库，相邻汉字间留 2 px，使用比主读数更暗的浅灰色。无需加载单独的标题字库。音源双选项与列表字号保持不变。
- Use the 10 px strike for compact labels and captions only when it covers the full string. Otherwise retain 12 px, including Han. 紧凑标签与次要说明仅在整段字形齐备时用 10 px。含汉字等未覆盖字符时整段保留 12 px。
- Regional forms: Traditional Chinese and Japanese draw Han in their own regional shapes from sparse tables over the Simplified strike. 地区字形：繁体中文和日文从稀疏字表取各自地区写法的汉字。
- In Air, idle rows sit directly on black with 1 px inset rules. The current row has a warm 30 px face and check. Keyboard focus may move while the check stays in place. 留白的普通行用黑底和缩进细线。已选行底色高 30 px，带对勾。按键焦点移到其他行时，原选项的对勾保留。
- A label takes one line, or two lines in the same target. Longer copy pages through two-line frames every 2.4 s with frame marks. 标签一行或同一热区两行；更长时每 2.4 秒分段显示。
- All LCD switches share one component. Bluetooth Auto-connect (`settings.connection`) and Reverse order, Show clock and Show weather (`module.photos`) use the same 32 × 18 px switch with a 14 px diameter thumb, fine outline and pixel highlights. The thumb changes position and the track is green (`#04DE71`) when on and muted grey when off. Align every edge to whole pixels at 1× and keep the existing row targets. 所有屏内开关共用同一组件。蓝牙自动连接与照片设置中的倒转顺序、显示时钟、显示天气统一使用 32 × 18 px 开关，滑钮直径 14 px，配细描边和像素高光。开启时轨道为绿色 `#04DE71`，关闭时为弱灰色，滑钮位置同步变化。1× 下边缘对齐整数像素，保留各行原有触区。
- An arrow opens a page or list. Read-only values align right in muted ink. Keep the icon and label columns aligned while scrolling Photo settings, including when text wraps. 箭头进入下级，只读值右对齐并用次要色。照片设置滚动时图标列与文字列保持对齐，分行后也不移位。
- A break inside a Latin or Cyrillic word draws a 3 px hyphen; CJK and Thai break without one. 拉丁、西里尔单词内断行绘制连字符；中日韩与泰文不加。
- Draw icons on the native pixel grid. Small icons in `src/device/lcd/icons.js` use 12 × 12 cells inside a 16 px box. Management icons use 24 × 24 cells aligned by visible ink. Distinguish functions by silhouette and colour. Use darker pixels to define depth and highlights to pick out key details. Deletion retains a red accent. 图标以 1 px 为单位，小图标 12 × 12 置于 16 px 框，管理图标 24 × 24，按实际笔画居中。管理图标按轮廓与配色区分功能，暗部表现层次，高光点出关键细节，删除保留红色提示。
- Pair shape and position with colour. VOL shows speaker waves and a round thumb. Brightness uses a percentage and slider. Static light and effects use artwork with the function name below. 管理工具条无文字。音量用扬声器声波和圆形滑钮，亮度用百分比与滑条，颜色和灯效用主图表达，下方显示功能名。
- Icon and text alignment / 图标与文字对齐: an icon beside words sits on the middle of the words' ink (descenders clipped one row under the baseline), computed per string, so it stays centred in every script; the ink centres differ by half a pixel at most. `tests/lcd-icon-text-align.test.mjs` checks connection toasts and settings titles in 19 languages. 图标与旁边文字按墨迹上下居中（下伸部分在基线下一行截断），按每段文字计算，各语言都居中；两者墨迹中心最多相差半像素。`tests/lcd-icon-text-align.test.mjs` 检查 19 种语言的连接提示与设置标题。
- Connection toasts / 连接提示: when Bluetooth or USB audio (UAC) connects or disconnects, the centred notice (overlay.feedback) reserves 112 px for text. Use a 26 px capsule with 12 px or 10 px text. If the whole line still does not fit, use two 12 px lines in a 42 px panel and align the icon to the combined ink. Bluetooth uses blue (#3d8eff) and USB audio uses purple (#b86bff). A disconnect crosses the icon corner to corner with a red slash (#ff453a) and cuts the icon back one pixel all round the slash, diagonals included, so the slash never touches it. A new connection takes the speaker over; losing the source in use pauses and falls back to the other if it is connected. The source key's icon toast uses the same icons, slashed whenever the chosen source is not connected. 蓝牙或 USB 音频（UAC）连接、断开时，屏幕中央提示（overlay.feedback）给文字留 112 px。26 px 高的单行胶囊优先使用 12 px 字号，放不下时改用 10 px。仍放不下时，用 42 px 高的双行面板以 12 px 完整显示，图标与两行文字整体居中。蓝牙用蓝牙蓝（#3d8eff），USB 音频用高亮紫（#b86bff）；断开时一道红色斜杠（#ff453a）从左上贯穿到右下，图标在斜杠四周（含对角）让出 1 像素间隙，斜杠不与图标粘连。新连接接管音箱；正在使用的音源断开时暂停，另一音源仍连接则切回。音源键的图标提示使用同一套图标，所选音源未连接时显示带斜杠的版本。

## 5. Colour / 色彩

The table gives the base Lime palette. Theme overrides and shared LCD colours follow. 下表为青柠绿基础色，其他主题覆盖色和共用屏内色见表后。

| Token | Hex | Role / 用途 |
| --- | --- | --- |
| bg | `#0b0c10` | Near-black glass, screen base L0. 近黑玻璃底。 |
| surface | `#15171c` | Tiles, segment tracks L1. 宫格、分段轨道。 |
| raised | `#20232a` | Buttons, capsules, overlays L2. 按钮、胶囊、浮层。 |
| line | `#2c3039` | Hairlines between rows. 行间细线。 |
| track | `#3d424d` | Rails. 滑条轨道。 |
| text | `#f6f2ea` | Warm white text (≥ 7:1). 暖白正文。 |
| muted | `#a9a498` | Secondary text (≥ 4.5:1). 次要文字。 |
| selection | `#232c10` | Focus pill tint. 焦点胶囊底色。 |
| accent | `#c6f432` | Electric lime: active fills, selected tiles, focus (the simulator opens in Air from 1.5). 电光青柠：激活填充、选中色块、焦点（1.5 起模拟器默认「留白」）。 |
| ink | `#141a05` | Text on lime fills (≥ 7:1). 青柠底上的文字。 |
| danger | `#ff7b6b` | Deletion and reset. 删除与恢复出厂。 |
| dim | `#15171c` | Unlit dot-matrix cells. 未点亮的点阵格。 |

**Air / 留白**　Default. Black `#000000`, surface `#191d22`, raised `#272d35`, outline `#414852`, text `#ffffff`, secondary `#b3bac2`, focus `#3a414a`, clock accent `#ff7424`. 默认黑底，区分面板、按键与焦点。表盘分钟用橙色，列表选中用暖色底。按下覆盖 20% 白色并加 62% 白色边线。 Press feedback uses 20% white fill and a 62% white rim.

**Shared LCD colours / 屏内共用色**　See `panelInk` in `src/device/lcd-theme.js` and the readouts in `screen.js`. The strip is opaque on Clock and 97% opaque over photos and pixels. 表盘工具条为实底，照片及像素工具条底色不透明度为 97%。

| Role / 用途 | Colours / 色值 |
| --- | --- |
| Readout and Air strip, edge, rule / 反馈面板与留白工具条、描边、分隔线 | `#181c21` · `#424851` · `#2a2f35` |
| Ivory, amber, cyan / 象牙白、琥珀、青色 | `#fff3dc` · `#ffae64` · `#86d7e5` |
| Air selection / 留白选中行 | `#382719` |
| Language, info, reset tiles / 语言、信息、重置图标底 | `#472e1b` · `#173842` · `#422428` |
| Meter unlit and lit / 量表未亮与点亮 | `#555c65` · `#f4f1ea` |

**Other themes / 其他主题**　Ultra uses black, white text, secondary `#a1a1a6`, orange `#ff7424` and glass highlights. Lime, Orange and Night use `#c6f432`, `#ff8a2a` and `#ffd66b`. All themes retain the same gestures. Ultra 采用黑底白字、灰色次要文字、橙色表盘与玻璃高光。青柠绿、活力橙、夜间暖黄分别使用对应强调色。各主题手势一致。

**Module hues / 模块色**　`moduleHue` reserves `#ffb547`, `#ff8a70`, `#a78bfa`, `#ff6fb1`, `#4fd9e8` for Clock, Photos, Pixel, Lyrics and Settings. 依次为表盘、照片、像素、歌词、设置的预留色。导航位置标记仍用灰阶。

**Clock faces / 表盘**　`module.clock` follows the existing names, IDs and order in `behavior.watchfaces`. Redraw all six thumbnails on a 34 × 28 px grid. Preserve each design’s colours and identifying shapes. When faces are deleted, resolve the selection, thumbnail, full-screen artwork, strip and mute badge clearance by the installed face ID. Test removal of an earlier face and the current one.

沿用六款表盘的名称、ID 和顺序。六张列表缩略图在 34 × 28 px 原生网格上绘制，保留各自的主色与识别特征。分别删除当前款之前的一款和当前款，检查列表选中项、缩略图、全屏画面、管理工具条和静音标记的避让均以当前已安装表盘 ID 为准。

| ID | Face / 名称 | Identifying features / 造型特征 |
| --- | --- | --- |
| `digital` | Wide digits 大字横排 | Classic dot matrix and grouped second ticks · 经典点阵与分组秒刻度 |
| `stacked` | Stacked digits 上下分列 | Hours and minutes over a mountain lake at sunset · 山湖落日与分行时分 |
| `analog` | Analog 模拟指针 | Metal bezel and luminous hands · 金属表圈与夜光指针 |
| `calendar` | Calendar 日期日历 | Tear-off calendar page · 撕页日历 |
| `seconds` | Seconds 秒进度 | A ring tracks the seconds · 环形秒进度 |
| `status` | Time and status 时间与状态 | Audio meter showing device state · 音响仪表显示设备状态 |

The default face (`module.clock`) uses 7 × 12 digits, 3 px lamps on a 4 px pitch. Warm white hours and theme-coloured minutes span 142 × 47 px. The colon blinks each second. The 60 ticks are grouped in fives. Opening and closing the strip keeps the digits at y 44 and the tick origin at y 109, even when muted. 默认横排表盘时间区为 142 × 47 px，小时暖白、分钟跟随主题。上方为日期、星期和上下午标识，下方为每五格一组的秒刻度。开合工具条时数字固定在 y 44，秒刻度原点固定在 y 109，静音时字距也保持不变。

`behavior.appearance` can retune accent, text, muted and selection; the rest stay fixed so contrast holds. 规范后台可调四个角色色，其余保持固定以保证对比度。

## 6. Motion / 动效

- Page changes are springs (Motion) sampled on the native grid in whole pixels, so they stay crisp like a real LCD. 页面切换为弹簧动效（Motion），按整像素采样到原生网格。
- Module slides 0.32 s, bounce 0.14; same-level slides 0.28 s, bounce 0.12; push 0.34 s, pop 0.28 s; a page change without direction fades in 0.16 s. 模块横滑 0.32 秒，同级纵滑 0.28 秒，推入 0.34 秒，退出 0.28 秒，无方向的换页淡入 0.16 秒。
- Feedback enters from its edge and fades over the last 25% of its duration. Management strips and confirmation dialogs fade in place over 180 ms and fade out over 140 ms. 反馈从对应边缘进入，最后四分之一时长淡出。管理工具条和确认框原地淡入 180 ms，淡出 140 ms，图标与触区保持对齐。
- `nav.quick` lights the icons once in sequence when the strip opens. A press highlights only the target and its rim. The new icon animates briefly on an in-place change. Keep the strip, dividers, artwork and touch targets fixed. With reduced motion, skip both animations and retain static feedback. 管理工具条展开时图标依次点亮一遍。按下时仅命中键提亮并描亮边，原地切换时新图标播放专属短动画。工具条、分隔线、底图与触区均保持原位。开启减少动态后跳过两种动画，保留静态反馈。
- Lyric effects animate continuously: karaoke fill (default), bouncing characters, fade and scroll up, typewriter, neon pulse. Each line holds 3.6 s and every effect opens with a 480 ms line change: the sung line rises and dims into the previous slot while the next line rises into the centre and grows to 2×. 歌词效果持续动画：卡拉OK填充（默认）、逐字弹跳、渐隐上滚、打字机、霓虹呼吸。每句停留 3.6 秒，每种效果都以 480 ms 的换句开场：唱完的一句上移变暗退到上一句位置，下一句升到中央并放大到 2×。
- List scrolling follows the finger, then glides on a spring (stiffness 170, damping 26) that starts at the release velocity and rests on a row. 列表滚动跟手，松手后以初速度进入弹簧滑行并停在整行。
- For keys with a visible face, a light rim and a white wash follow the face. Dragging, cancellation and release clear both. 有可见键面的按键沿边提亮，移动、取消或抬起后恢复。
- On the four LIGHT pages and EQ, only the pressed side icon brightens and moves down one native pixel. It returns on release. A drag or cancellation clears the press immediately. Keep the hit area, main artwork and LCD stationary. Reduced motion retains the highlight alone. LIGHT 四页与 EQ 仅按中的加减号或箭头提亮并下移 1 个原生像素，松手复位。滑动或取消时立即清除按压态。触区、主图和屏幕保持原位。开启减少动态时只提亮。
- Pressing `control.light` slides the whole page on the native pixel grid. Match the artwork, value, slider, dots and bottom title. Check consecutive presses and reversals at 1×. Light effects and `settings.sound` keep animating while idle. Reduced motion shows the final state directly. 按拨杆切换功能时整页横移，主图、数值、滑条、功能点和底部标题同步。按 1× 检查连续快按与反向切换，无残影或 LCD 移位。等待返回时仅动态灯效与 EQ 持续律动，减少动态时直接显示结果。
- `prefers-reduced-motion` turns transitions and entrances off. 系统减弱动态时关闭过渡与入场动效。

## 7. Language self-check / 多语言自查

Check all 19 locales at native size. Inspect the three fixed settings rows, Bluetooth and About, all full-screen menus, popups, list labels and scrolling text frames. Measure captions with the actual font. Keep text inside the 2 px guard and preserve hit areas across label changes.

在十九语下逐一核对三行设置、蓝牙、关于、按键菜单、弹窗、列表和长文各段。使用实际字形测量，预留 2 px 安全区。文字切换时热区不动。

## 8. Review checklist (HIG-style) / 审查清单

- [ ] Each gesture keeps its meaning on every page. 每个手势在各页含义一致。
- [ ] Check target sizes against §2, including header exceptions. Keep targets separate and blank space inert. 按第 2 节核对热区尺寸与顶栏例外，热区不重叠，空白不触发选择。
- [ ] Text at 1×, no truncation, values complete in all 19 languages. 1× 字、不截断、19 语数值完整。
- [ ] Contrast: text ≥ 7:1, secondary and accent ≥ 4.5:1. 对比度达标。
- [ ] Verify each state by shape, position or text as well as colour. 状态同时以形状、位置或文字表达。
- [ ] Second levels only where a list is unavoidable; back returns to the real entry. 二级页最少，返回回到真实入口。
- [ ] Motion explains direction (module = horizontal, same level = vertical, depth = push/pop). 动效表达方向。
- [ ] Position indicators follow the concept, stay small and stay grey: scroll line for continuous lists, carousel dots for whole screens, bottom dots for modules. 位置提示与概念一致、尽量小且为灰阶：连续列表用细线，整屏用轮播点，模块用底部小点。
- [ ] Settings opens Bluetooth, Language and About. LIGHT, EQ and input choices stay on their keys. 设置只有蓝牙、语言、关于。灯光、音效与音源均从对应实体控件进入。
- [ ] At 1× inspect 0% on the strip and 10%, 50% and 100% on both brightness pages. Each readout stays centred below its icon. 在 1× 下检查灯带 0% 和两页的 10%、50%、100%，确认百分号随数字整体居中，图标、滑条、位置点与标题保持原位。
- [ ] Simulated observations are labelled separately from hardware observations. 模拟观察与样机观察分开记录。

## 9. Apple Human Interface Guidelines review / Apple HIG 走查

Review points for the simulator. Physical touch and legibility still need a device check. 以下为模拟器复核项，手指触控与可读性仍需实机验收。

| HIG topic / 主题 | Review / 检查内容 | Expected / 预期 |
| --- | --- | --- |
| Deference · 内容优先 | Keep captions off photos and pixel art. 照片与像素画面不加常驻说明。 | Tools appear on demand. 工具条按需出现。 |
| Clarity · 清晰 | Share headers on lists and strips on Clock, Photos and Pixel. 列表共用顶栏，表盘、照片、像素共用工具条。 | Lyrics open their list directly. 歌词直接进入效果列表。 |
| Hit targets · 点击区域 | Check 32 px rows, 36 × 24 header targets and 44 px high strip keys. 核对列表、顶栏、工具条热区。 | Recheck with fingers on hardware. 样机复核手指操作。 |
| Feedback · 反馈 | Press highlights clear on release. In-place switches keep tools open. 按下高亮，松开清除，原地切换保留工具条。 | Verify notices clear the tools and mute badge. 检查提示避让工具条与静音标记。 |
| Icons · 图标 | Inspect 12 px symbols and 24 px management icons at native size. 按原生尺寸看小图标与管理图标。 | Check the mute symbol and zero-level pointer. 检查静音符号和灯带零位指针。 |
| Colour · 颜色 | Check all five themes. Position marks stay neutral. 核对五种主题和灰阶位置提示。 | Check selection separately from focus. 区分选中与操作焦点。 |
| Simplicity · 简洁 | Keep Settings on one screen. 设置首页一次呈现三行。 | The first press shows the current item. 首按预览，重复选择当前音源不中断播放。 |
| Accessibility · 无障碍 | Check reduced motion and every label frame. 核对减少动态与长文本各帧。 | Verify the light state remains clear without animation. 关闭动效后仍能分辨生效状态。 |
| Consistency · 一致性 | Swipe across modules or vertically within a level. 左右切模块，上下切同级。 | Back returns to the entry. 返回真实入口。 |

