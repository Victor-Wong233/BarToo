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
| settings.rgb | Release the centre to apply once. Only a live effect moves. Reduced motion suppresses animation and the 240 ms corner glints. 松开中央预览只应用一次。仅生效的动态灯效律动，减少动态时关闭律动与 240 ms 四角闪光。 |
| overlay.feedback | Feedback leaves the management strip usable, including the single-photo tools. 提示层不接收点击。管理与单张照片工具条打开时，旋钮反馈移到下方并避开静音标记。 |

**VOL / LIGHT**  ·  control.volume · control.light

The desktop dials mirror the front panel. The silver cap uses a warm white scale and the dark grip uses amber. Drag, scroll or use the arrow keys. Both views follow the same device state. The VOL key shows its next action. Desktop keys keep their existing long presses.

两组旋钮在窄栏上下排列。银色 VOL 的短按键会随状态显示静音、恢复声音、播放或暂停。深色 LIGHT 切换时，图标、名称、刻度和读数一起变化。灯效显示名称，三秒未操作回到灯带。高亮和指针只反映模拟器状态。

Regression / 回归检查　npm run verify:gestures · npm run verify:light-preview · npm run verify:controls · npm run verify:mobile

## 1. Navigation model / 导航模型

One spatial model, so every gesture has one meaning. / 一套空间模型，每个手势只有一种含义。

| Axis / 方向 | Meaning / 含义 | Motion / 动效 |
| --- | --- | --- |
| Left / right · 左右 | Level one only: move between the modules Clock, Photos, Pixel, Lyrics, Settings. 仅一级页面：在表盘、照片、像素、歌词、设置之间切换。 | Horizontal slide, 320 ms. 横向滑动。 |
| Up / down · 上下 | Same level: next face, photo, work, lyric effect, settings group. In a list the finger drags the list itself (see Scrolling). 同级切换：表盘、照片、作品、歌词效果、设置组；列表中手指直接拖动列表（见“滚动”）。 | Vertical slide, 280 ms; lists follow the finger. 纵向滑动；列表跟手。 |
| Tap · 轻点 | Open the module's entry: the manage overlay (Photos, Clock, Pixel) or the lyric effect list. 打开当前模块的入口：管理浮层（照片、表盘、像素）或歌词效果列表。 | Overlay rises / push. 浮层浮起 / 推入。 |
| Tap outside an overlay · 点浮层外 | Close the overlay. 关闭浮层。 | Pop. 退出。 |
| Hold · 长按 (620 ms) | Photos: the playing album list; Clock and Pixel: the same overlay as a tap; Lyrics: the effect list. 照片为当前播放相簿列表；表盘与像素同轻点打开管理浮层；歌词为效果列表。 | Push. 推入。 |
| Back key / right swipe · 返回键 / 右滑 | Sub pages: return one level, to the real entry point. 子页：返回上一级、回到真实入口。 | Pop, 280 ms. 退出。 |

| Module / 模块 | Tap / 轻点 | Hold / 长按 |
| --- | --- | --- |
| Clock 表盘 | Manage overlay with four icons: face list (a rounded square screen showing a digital time), temperature unit (the unit alone, °C or °F; a tap switches it, default °C), hour cycle (a clock reading 24 or 12; a tap switches it and says "Now 24-hour" / "Now 12-hour" under the sheet) and date format (calendar → the Date format list: nine, yyyy-mm-dd by default, dd-mm-yyyy, mm-dd-yyyy and the same three orders with dots or slashes). The face list checks the current face; its header's right key is delete: delete mode turns the key red and puts a trash mark on each row instead of the check. 管理浮层四个图标：表盘列表（正方形圆角屏幕内显示数字时间）、温度单位（只显示单位字符 °C／°F，点按切换，默认摄氏度）、时间制（时钟内 24 或 12，点按切换并在浮层下方提示「当前为 24 小时制／12 小时制」）、日期格式（日历，进入「日期格式」列表：九种，默认 yyyy-mm-dd，另有 dd-mm-yyyy、mm-dd-yyyy 及以点号、斜杠分隔的同样三种顺序）。表盘列表以对勾标记当前款，顶栏右侧为删除键：进入删除模式后删除键变红，各行末尾对勾改为删除标记。 | The same overlay. 同轻点。 |
| Photos 照片 | Four unlabelled icons open albums, play the current album, cycle playback mode (single, loop, shuffle) and open photo settings. The mode icon shows its current state. 四个图标依次进入相簿、播放当前相簿、轮换播放模式（单张、循环、随机）和进入照片设置。模式图标随当前状态改变。 | Now playing album list. 当前播放相簿列表。 |
| Pixel 像素 | Open the three-key strip. The left key cycles categories in place, the clock opens play time and the frame opens borders. 打开三键管理浮层。左键原地切换分类，中间时钟键选择播放时长，右侧画框键选择播放边框。 | Open the same strip. 打开同一管理浮层。 |
| Lyrics 歌词 | Lyric effects sub page: five effects, then Mixed as the last row (a new effect on each track); no gear. 歌词效果子页：五种效果，最后一项为混合效果（每首换一种）；不设齿轮。 | The same list. 同一列表。 |
| Settings 设置 | Step or apply the light preview, or open a system row. 步进或应用灯光预览，点系统行进入对应页面。 | – |

**Shared header / 统一顶栏**　Back is on the left. The right key deletes faces or enables photo multi-select where available. The title ignores taps. Once photos are selected, a delete key with a count replaces the title. 子页左侧返回。表盘列表右侧为删除键，相簿内为多选键。标题不响应点按，选中照片后原位显示带张数的删除键。顶栏不放设置齿轮。

**Management / 管理浮层**　Clock, Photos and Pixel share one rounded strip with fine dividers. Each action uses a two-tone icon. Only the pressed key lights up. A tap on play mode, temperature unit, hour cycle or pixel category updates the icon and shows a notice below without dismissing the strip. Tap outside to close. Lyrics open the effect list directly.

表盘、照片、像素共用一体圆角工具条，细线分隔，双色图标常态不显示选中底，按下时仅亮起对应键。切换照片播放模式、温度单位、时间制或像素分类时，原位更新图标，下方显示文字提示，工具条保持打开。轻点外部关闭。歌词直接进入效果列表。

**Pixel categories / 像素分类 · `module.pixel`**　Start on Picks. Each tap on the left key advances one row in the table below and wraps after Custom 3. The icon always represents the current category. Swiping up or down browses the current group. Each group remembers its position.

默认显示推荐。每点一次左键，按下表顺序切换到下一类，自定义3之后回到推荐。图标显示当前分类。上下滑动只浏览当前分类的作品，各类独立记忆浏览位置。

| Category / 分类 | Icon / 图标 | Content / 内容 |
| --- | --- | --- |
| Picks / 推荐 | Heart / 爱心 | The app can supply popular square animations from the Divoom community. The simulator starts with four original local examples and has no live community feed. An empty feed shows “No picks yet”. App 可推送 Divoom 社区热门方形动画。模拟器默认提供四个原创本地示例，尚未连接社区实时服务。空列表提示「暂无推荐」。 |
| Music EQ / 音乐EQ | Spectrum / 频谱 | The system visualizer responds to the music spectrum during playback and settles when paused or muted. Selecting it leaves the hardware EQ sound preset unchanged. 系统提供的音乐可视化随播放频谱变化，暂停或静音时回落。切换到此分类保留实体 EQ 键所选的音效预设。 |
| Custom 1 → 2 → 3 / 自定义1 → 2 → 3 | Numbered icons / 数字 1、2、3 | Three independent groups each hold up to 12 user-selected works. They start empty. The app supplies artwork and the simulator saves it locally. Empty groups prompt the user to add art in the app. 三组独立存储，初始为空，每组最多 12 张用户自选像素图。支持 App 传入，模拟器保存在本地。空组提示「在 App 添加作品」。 |

All five categories share the selected play time (one loop or 3, 5, 10, 15, 30 or 60 seconds) and border. The border picker displays four unnamed 50 × 40 previews per page in a 2 × 2 grid. The eight styles use a grey square placeholder to show off the side strips. Swipe vertically to change pages. Dots show the page and a theme-coloured outline marks the selection. The default is no border.

五类共用播放时长和边框，切换分类后保留已选配置。时长可选播放一遍或 3、5、10、15、30、60 秒。八种边框每屏按 2 × 2 排列四个 50 × 40 预览，中央使用灰色方形占位图突出两侧边框，省略名称。上下滑动整屏翻页，轮播点显示页码。选中项仅以主题色描边标记，默认无边框。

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

**Confirmation / 确认弹窗**　Photo or face deletion and both reset steps share a 140 × 84 sheet at (10, 22). Air and Ultra use black behind it. Other themes dim the page. A one- or two-line message sits above two 61 × 32 keys. Cancel is left and the red action is right. Outside cancels, blank space inside is inert. Motion follows the management strip.

删除照片、删除表盘及恢复出厂的两步确认共用 (10, 22) 处 140 × 84 面板。留白与 Ultra 用黑底，其余主题压暗原页面。一至两行说明下方为两个 61 × 32 按键，左侧取消，右侧红色操作。点面板外取消，面板内空白不响应。开合动效同管理浮层。

Delete faces / 删除表盘: the delete key at the top right of the face list turns delete mode on (the key turns red) and off; in delete mode each row ends with a red trash mark instead of the check, and a tap on a row asks for confirmation ("You can download it again in the App"); after a delete the list stays in delete mode. Back first leaves delete mode, then the list. At least one face stays: with one left, a tap shows a light notice in the middle, "Keep at least one face". 表盘列表右上角的删除键开关删除模式（开启时变红）；删除模式下各行末尾的对勾改为红色删除标记，点行弹出确认（删除后可通过 App 下载使用），删除后仍停留在删除模式。返回先退出删除模式，再离开列表。至少保留一个表盘：只剩一个时点按，屏幕中央弱提示「至少保留一个表盘」。

**Settings / 设置**　Swipe vertically through Static light, Light effects and System in a loop. Swipe horizontally to change modules. A tap acts within the current page. The two light pages share a centred title, previous and next keys, a preview, eight position marks and a name. The system page has three rows without a title. The globe shows the current language in its own script and opens the language list, the information symbol opens device details, and the red bin starts the two-step reset.

上下滑动在静态灯光、动态灯效、系统三屏间循环，左右滑切模块，轻点操作本屏。两张灯光页共用居中标题、左右步进键、中央预览、八个位置点及名称。系统页无标题。地球图标旁用当前语言自称，点按打开语言列表。信息图标进入设备信息，红色删除图标进入恢复出厂的两步确认。

**settings.rgb**　Press anywhere in the central target, including transparent pixels. Release there to apply the shown item once, even after a slow press. Repeating keeps it. Swiping navigates without applying. Static and dynamic modes are mutually exclusive and remember their last choices. In the other mode, the first side tap activates the preview. Further side taps step and wrap. Applying at zero strip brightness restores one step.

中央热区含图标的透明部分。按下高亮，在原位松手即应用所示单色或灯效，慢按也只生效一次。重复点按保持当前项，起滑只切屏。静态与动态互斥，各自记住上次选择。切到另一类别后，第一次点侧键启用预览，再点循环步进。灯带亮度为零时，应用预览恢复一个亮度步长。

EQ, LIGHT, VOL and source stay on the physical controls. Auto screen-off, time settings, scheduled power and one-off standby stay in the App. 音效、灯带与屏幕亮度、灯效快捷切换、音量、播放、电源及音源保留实体操作。自动息屏、时间设置、定时开关机和单次待机仅在 App 设置。

Simulator defaults (prototype.fixtures) · Volume and strip brightness start at the configured maximum (100 by default). Screen brightness starts at 100%. Reloading, resetting or changing scenario restores these starting values. / 模拟器默认音量、灯带亮度均为旋钮上限（默认 100），屏幕亮度为 100%。调低后，刷新、重置或切换场景会恢复这三个初始值。

**control.light**　Turn LIGHT to adjust strip brightness by default. Press to cycle strip brightness → screen brightness → effect. The label, value and feedback follow the target. Three idle seconds restore strip control. 直接旋转 LIGHT 默认调灯带亮度。按下依次轮换灯带亮度、屏幕亮度、灯效。模拟器标签、数值和屏内反馈同步切换，空闲 3 秒后恢复调灯带。

The effect shortcut cycles static light and all eight effects. The two light pages keep separate choices. 拨钮的灯效快捷项轮换静态灯光与八种动态灯效，两张灯光页分别保留选择。

### Scrolling / 滚动

A page that holds only list rows is one continuous strip. 只有列表项的页面是一条连续的长条。

- The list follows the finger 1:1. Past either end it stretches like a rubber band that tends to 24 px. 列表 1:1 跟手；越过两端时像橡皮筋一样拉伸，最多约 24 px。
- On release the list keeps the finger's speed (measured over the last 80 ms), glides about a third of a second further on a spring and rests on a whole row. A slow drag held before release does not glide. 松手时沿用最后 80 ms 的手指速度，用弹簧再滑行约三分之一秒，停在整行上；慢拖后停住再松手则不滑行。
- A drag never moves the focus and never selects. Touching a gliding list stops it without a tap. 拖动不移动焦点、不触发选择；触碰滑行中的列表只会让它停下。
- Only rows fully inside the viewport are touch targets; a row cut by an edge stays drawn but is inert. 只有完整显示的行才有热区，被边缘切开的行只显示、不响应。
- Keys and the encoder still move the focus one row; the list scrolls smoothly to keep it in view. 按键与旋钮仍逐行移动焦点，列表平滑滚动保持其可见。

### Position / 位置提示

Position marks remain neutral across themes. The right rail uses `#c4bfb5` for the current position, `#504d47` for other positions and `#36342f` for the track. The current module uses `#f4f1ea`. 五种主题的位置标记均用灰阶。右侧栏用浅灰标当前位置、深灰标其余位置、最暗色作轨道，底部当前模块用暖白短条。

| What / 什么 | Shape / 形式 | When / 何时 |
| --- | --- | --- |
| Scroll bar · 滑动条 | The 1 px thumb at x 157 reflects the visible share and offset. It shortens during overscroll. x 157 处 1 px 宽，长度反映可见比例，位置随滚动量变化，越界时缩短。 | Lists longer than the screen. 超过一屏的列表。 |
| Carousel dots · 轮播点 | Vertical 1 × 2 px marks at x 157 on a 4 px pitch. The current screen uses a 1 × 5 bar. x 157 处竖排 1 × 2 px 点，节距 4 px，当前屏为 1 × 5 短条。 | Always visible on Settings and paged grids. Briefly visible when switching pixel works. 设置及多页宫格常驻，切换像素作品时短暂显示。 |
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
| Light pages 灯光页 | Title 24 px. Previous, apply and next targets at x 7, 50, 117 and y 31. Widths 36, 60, 36, all 56 px tall. 两侧深底描边箭头键，中央预览整区可点。 | Eight marks at y 91, current 6 × 2, others 2 × 2. Name baseline y 115. 八个位置点，当前项为长条。生效时名称及当前点提亮。 |
| Static / Dynamic 静态与动态 | A 60 × 44 swatch at (50, 37) keeps its true centre colour, highlighted rim and dark lower edge. A native 44 × 44 effect at (58, 37) animates its own colour channels. | 静态色块保留中心原色、亮边和下沿暗边。动态灯效在深色底上沿图案分通道变化。熄灯或类别未启用时图案静止，不透明度降至 40%。 Inactive previews stop moving and dim to 40% opacity. |
| System 系统 | Three 146 × 36 rows at (7, 6), (7, 46), (7, 86), radius 8. Each has a 24 × 24 icon tile, an 89 px label and a muted arrow. | 三行圆角 8 px，间隔 4 px。图标底色按语言、信息、重置分组。名称先用 12 px，再用 10 px，仍放不下时用短名。 Labels fall back to 10 px and then a short name. |
| Readout 反馈面板 | Opaque 148 × 30 panel at (6, 3), radius 9. A 22 × 22 icon tile starts at (12, 7). With a top-right mute badge, use 136 × 30 at (3, 3) and shift contents left 7 px. | 不透明面板高 30 px，左侧色块中为深色图标。右上有静音标记时压缩左右留白，量程宽度不变。 |
| Header readout 顶栏反馈 | On subpages with a header, use a 22 px panel at y 1 and an 18 px tile. Move contents up 6 px, with LIGHT marks at y 19. | 有顶栏的子页把反馈收进 24 px 顶栏，面板高 22 px，图标底 18 px。刻度和图标整体上移 6 px，保留首行文字和缩略图。 |
| VOL 音量 | Ivory speaker tile. A 100 px scale contains 20 ascending bars, 4 px wide on a 5 px pitch, 5–9 px tall. Fill follows the actual level, including partial bars. | 象牙白扬声器底，20 格由低到高，每四格增高 1 px。按实际音量比例点亮，允许部分填充。格数不改变调节步长。 |
| LIGHT 亮度 | Continuous 100 × 6 track, 4 × 12 pointer. The sun tile changes from amber to grey at zero. The screen tile is cyan. Screen range 10–100%. | 灯带调到零时熄灭，太阳图标底色从琥珀变灰。屏幕图标用青色底，最低 10%。两者均用连续滑轨与指针。 |
| LIGHT 灯效 | Violet tile `#c7b4ff` with the current icon and name. All three LIGHT targets use three marks at y 25, current 8 × 2, others 2 × 2. | 灯效用淡紫色图标底与名称。三种调节对象共用底部三点，长条依次表示灯带、屏幕和灯效。 |
| Keys 按键 | Power hold uses a progress track without a pointer. Mute, play, pause and strip power pair the icon with a short message. Track and source use a centred 64–148 × 24 capsule at y 4. | 按住电源显示无指针进度条。静音、播放、暂停、灯带开关用图标加文字。曲目和音源用顶部胶囊，12 px 放不下先用 10 px，音源仍过长时保留名称，图标表示连接状态。 |
| EQ 音效 | 128 × 52 at (16, 4), icon and preset name centred above 18 bars. Each 4 px bar uses 2 px segments on a 3 px pitch, with a 1 px curve tick above. | 18 根频谱柱随预设低、中、高频曲线律动，顶部短线标出曲线。原声白、高保真蓝青、户外绿、复古琥珀、游戏紫粉，见 `eqColours`。 |
| Text 文字提示 | Centre one line at y 54 in a 24 px capsule. Use two lines in a 148 × 44 panel at (6, 44) when wider than 136 px. | 单行提示用 24 px 胶囊，文字超过 136 px 时改双行。工具条打开时文字提示下移 24 px。 |

**Header and feedback / 顶栏与反馈**　The 24 px header masks scrolling up to y 26. Back and optional action use 36 × 24 targets at x 0 and 124. Air and Ultra use a 22 × 20 rounded back key and a 20 px circular action key. Centre the title at 12 px or 10 px. Longer titles start at x 30 (Air and Ultra) or x 36, paging when necessary.

顶栏高 24 px，遮住滚到 y 26 以上的内容。左右热区均为 36 × 24。留白和 Ultra 用 22 × 20 圆角返回键及 20 px 圆形操作键。标题优先用 12 px 或 10 px 居中，放不下时从返回键后起排，必要时分页。

The mute badge sits at (142, 0) on content, (142, 4) on headers, (108, 4) beside a header action and (142, 52) below a strip. The horizontal digital face uses (144, 112) below the ticks when the strip is open. A readout reserves the right margin for mute. With a strip open, move the readout and EQ down 54 px, or 66 px when muted. 静音标记在内容页右上角，顶栏有右键时左移，显示面板时回到预留的右侧。工具条打开时静音标记移到工具条下方，横排数字表盘则移到秒刻度右下方。反馈面板和 EQ 下移 54 px，静音时下移 66 px。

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
- Breathing room: Han, kana and Hangul get 1 px of tracking between neighbours (13 px pitch), so a line reads as separate characters rather than a block. 呼吸感：相邻的汉字、假名、谚文之间多留 1 px（字距 13 px），一行字不再挤成一块。
- Use the 10 px strike for compact labels and captions only when it covers the full string. Otherwise retain 12 px, including Han. 紧凑标签与次要说明仅在整段字形齐备时用 10 px。含汉字等未覆盖字符时整段保留 12 px。
- Regional forms: Traditional Chinese and Japanese draw Han in their own regional shapes from sparse tables over the Simplified strike. 地区字形：繁体中文和日文从稀疏字表取各自地区写法的汉字。
- In Air, idle rows sit directly on black with 1 px inset rules. The current row has a warm 30 px face and check. Keyboard focus may move while the check stays in place. 留白的普通行用黑底和缩进细线。已选行底色高 30 px，带对勾。按键焦点移到其他行时，原选项的对勾保留。
- A label takes one line, or two lines in the same target. Longer copy pages through two-line frames every 2.4 s with frame marks. 标签一行或同一热区两行；更长时每 2.4 秒分段显示。
- An arrow opens a page or list. Switches show their state by position. Read-only values align right in muted ink. Air shows amber icons in photo settings only if every label fits, keeping the text column fixed while scrolling. 箭头进入下级，开关用位置表示状态，只读值右对齐并用次要色。留白的照片设置仅在所有名称均放得下时显示整列琥珀色图标，滚动时文字列保持对齐。
- A break inside a Latin or Cyrillic word draws a 3 px hyphen; CJK and Thai break without one. 拉丁、西里尔单词内断行绘制连字符；中日韩与泰文不加。
- Draw on the native pixel grid in `src/device/lcd/icons.js`. Small icons use 12 × 12 cells inside a 16 px box. Management icons use 24 × 24 cells aligned by visible ink. Air and Ultra pair ivory with amber details. Classic themes use text and accent colours. Deletion uses a red detail. 图标以 1 px 为单位，小图标 12 × 12 置于 16 px 框，管理图标 24 × 24，按实际笔画居中。留白和 Ultra 用象牙白配琥珀色细节，其余主题使用正文色与主题色，删除用红色细节。
- Use shape and position alongside colour. VOL uses bars, brightness a pointer and effects an icon with a name. Physical keys pair icons with short labels. 管理工具条无文字。音量用格数，亮度用指针，灯效用图标和名称。实体按键反馈配简短文字，避免仅靠颜色区分状态。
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
| track | `#3d424d` | Switch off, rails. 关闭态与轨道。 |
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

The default face (`module.clock`) uses 7 × 12 digits, 3 px lamps on a 4 px pitch. Warm white hours and theme-coloured minutes span 142 × 47 px. The colon blinks each second. The 60 ticks are grouped in fives. Opening and closing the strip keeps the digits at y 44 and the tick origin at y 109, even when muted. The list thumbnail uses compact 5 × 7 digits. 默认横排表盘时间区为 142 × 47 px，小时暖白、分钟跟随主题。上方为日期、星期和上下午标识，下方为每五格一组的秒刻度。开合工具条时数字固定在 y 44，秒刻度原点固定在 y 109，静音时字距也保持不变。列表缩略图使用 5 × 7 数字。

`behavior.appearance` can retune accent, text, muted and selection; the rest stay fixed so contrast holds. 规范后台可调四个角色色，其余保持固定以保证对比度。

## 6. Motion / 动效

- Page changes are springs (Motion) sampled on the native grid in whole pixels, so they stay crisp like a real LCD. 页面切换为弹簧动效（Motion），按整像素采样到原生网格。
- Module slides 0.32 s, bounce 0.14; same-level slides 0.28 s, bounce 0.12; push 0.34 s, pop 0.28 s; a page change without direction fades in 0.16 s. 模块横滑 0.32 秒，同级纵滑 0.28 秒，推入 0.34 秒，退出 0.28 秒，无方向的换页淡入 0.16 秒。
- Feedback enters from its edge and fades over the last 25% of its duration. Management strips and confirmation dialogs fade in place over 180 ms and fade out over 140 ms. 反馈从对应边缘进入，最后四分之一时长淡出。管理工具条和确认框原地淡入 180 ms，淡出 140 ms，图标与触区保持对齐。
- Lyric effects animate continuously: karaoke fill (default), bouncing characters, fade and scroll up, typewriter, neon pulse. Each line holds 3.6 s and every effect opens with a 480 ms line change: the sung line rises and dims into the previous slot while the next line rises into the centre and grows to 2×. 歌词效果持续动画：卡拉OK填充（默认）、逐字弹跳、渐隐上滚、打字机、霓虹呼吸。每句停留 3.6 秒，每种效果都以 480 ms 的换句开场：唱完的一句上移变暗退到上一句位置，下一句升到中央并放大到 2×。
- List scrolling follows the finger, then glides on a spring (stiffness 170, damping 26) that starts at the release velocity and rests on a row. 列表滚动跟手，松手后以初速度进入弹簧滑行并停在整行。
- Press feedback: a light rim and a white wash follow the face of the key. Dragging, cancellation and release clear both. 按下沿可见键面描亮边、提亮底色，移动、取消或抬起后消失。
- The front-panel screen only fades, because it is also a touch surface. 机身小屏只做淡入，避免热区移动。
- `prefers-reduced-motion` turns transitions and entrances off. 系统减弱动态时关闭过渡与入场动效。

## 7. Language self-check / 多语言自查

`tests/lcd-standard.test.mjs` renders every reachable list, popup and settings group (including device info and the three settings pages) in all 19 locales and walks every label frame. It measures 10 px captions with the strike they actually use, and fails when text is scaled, truncated or crosses the 2 px guard. When it fails, first shorten the translation in `src/device/device-labels.js`, then adjust layout.

自查测试在 19 种语言下渲染所有可达列表、弹窗和设置组（含设备信息与三张设置页）并遍历每个分段，10 px 次要字按实际字形测量，出现缩小、截断或越过 2 px 外沿即失败。失败时先在 `device-labels.js` 精简译文，再调整布局。

## 8. Review checklist (HIG-style) / 审查清单

- [ ] Each gesture keeps its meaning on every page. 每个手势在各页含义一致。
- [ ] Check target sizes against §2, including header exceptions. Keep targets separate and blank space inert. 按第 2 节核对热区尺寸与顶栏例外，热区不重叠，空白不触发选择。
- [ ] Text at 1×, no truncation, values complete in all 19 languages. 1× 字、不截断、19 语数值完整。
- [ ] Contrast: text ≥ 7:1, secondary and accent ≥ 4.5:1. 对比度达标。
- [ ] Verify each state by shape, position or text as well as colour. 状态同时以形状、位置或文字表达。
- [ ] Second levels only where a list is unavoidable; back returns to the real entry. 二级页最少，返回回到真实入口。
- [ ] Motion explains direction (module = horizontal, same level = vertical, depth = push/pop). 动效表达方向。
- [ ] Position indicators follow the concept, stay small and stay grey: scroll line for continuous lists, carousel dots for whole screens, bottom dots for modules. 位置提示与概念一致、尽量小且为灰阶：连续列表用细线，整屏用轮播点，模块用底部小点。
- [ ] Nothing in settings repeats a physical control. 设置中不重复实体按键已有的功能。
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
| Simplicity · 简洁 | Keep three settings pages. 设置保留三屏。 | System rows pair icons, labels and arrows. 系统行显示图标、名称与箭头。 |
| Accessibility · 无障碍 | Check reduced motion and every label frame. 核对减少动态与长文本各帧。 | Verify the light state remains clear without animation. 关闭动效后仍能分辨生效状态。 |
| Consistency · 一致性 | Swipe across modules or vertically within a level. 左右切模块，上下切同级。 | Back returns to the entry. 返回真实入口。 |

