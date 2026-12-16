# Interaction decisions / 草图走查决定

## Confirmed / 已确认

- D01. The sketch has independent walkthrough starts. / 草图走查起点独立于正式首启。
- D02. Selecting a thumbnail holds that photo until slideshow is started. Revised by D22: a photo opened from an album plays from itself with Play from here. / 选择照片后停留，主动开启幻灯才续播。D22 修订：相簿中打开的单张照片点「从此张播放」即从该张开始播放。
- D03. Host devices control music playback and pause. / 手机或电脑控制音乐的播放和暂停。
- D08. Each settings group shows all its controls on one screen; groups switch up and down (spec 0.4.0, see [lcd-standard.md](lcd-standard.md)). / 设置每组一屏展示全部功能，上下切组（规范 0.4.0）。
- D14. Left and right only move between modules; up and down switch content at the same level; tap opens a quick sheet, hold opens settings (spec 0.4.0). / 左右只切模块，上下切同级；轻点快捷页，长按直达设置。
- D15. Position within the same level is vertical: a rail at the right edge stays on lists and settings and appears briefly after an up/down switch on content pages; the bottom page bar is removed. The module position is a capsule at the top (icon, name, five dots). Confirmed by the product owner on 2026-12-01. / 同级位置改为竖向表示：屏幕右侧位置条在列表与设置常驻，内容页上下切换后短暂浮现；取消底部横条。模块位置由顶部胶囊（图标、名称、五格点）提示。产品负责人 2026-12-01 确认。
- D16. Pages that hold only list rows scroll continuously under the finger, with velocity-driven gliding and a rubber band at the ends; their position is a scroll bar. Pages split into whole screens (settings groups, faces, photos, works, lyric styles) show carousel dots, and outline frames mark the function levels. The module capsule moves to the bottom, switching watch faces shows no text overlay, text uses a smaller 12 px strike and icons are redrawn as unified pixel bitmaps. Requested by the product owner on 2026-12-01; this supersedes the rail and top capsule in D15. / 只有列表项的页面改为手指连续拖动滚动，带随速度滑行与两端回弹，位置用滑动条表示；按整屏划分的功能（设置组、表盘、照片、作品、歌词样式）用轮播点表示，并用线框划分功能层级。模块胶囊移到底部，切换表盘不弹文字浮层，文字改用更小的 12 px 点阵，图标重绘为统一的像素位图。产品负责人 2026-12-01 提出，取代 D15 中的位置条与顶部胶囊。
- D17. Round 0.9: monochrome grey pixel icons in 2 × 2 px cells, one grey per icon by a four-step function ladder (the shaded version was rejected the same day as too busy on the small screen); grey black-white-black position marks; one header (back · centred title · gear) for every sub page, with only Photos keeping an overlay whose toggle notice shows in the middle and which closes on blank space; pixel art in a centred 128 × 128 area with three borders (none by default); five continuous lyric effects (karaoke fill by default); Settings reduced to Sound effects, RGB lighting and System, with brightness, screen-off, time, timers and one-off standby moved to the App; device info shows only free space and a six-digit firmware version; physical-control feedback is icon and top slider only, no text; the simulator can switch the theme between lime, vibrant orange and night yellow. Requested by the product owner on 2026-12-02, reviewed against Apple HIG in [lcd-standard.md](lcd-standard.md). / 第 0.9 轮：图标改为 2 × 2 像素单位绘制的单色灰阶图标，每个图标一种灰，按四级功能梯度分配（带高光阴影的版本在小屏上过于杂乱，当天弃用）；位置提示改为黑白黑灰阶；所有子页统一顶栏（返回·居中标题·齿轮），只有照片保留浮层，切换提示在屏幕中央、点空白退出；像素播放只用居中的 128 × 128 区域，三种边框、默认无边框；歌词五种持续动态效果，默认卡拉OK填充；设置精简为音效、RGB 灯光、系统，亮度、息屏、时间、定时开关机与单次待机移到 App；设备信息只显示可用空间与 6 位固件版本号；实体按键反馈只用图标与顶部滑条，不显示文字；模拟器可切换青柠绿、活力橙、夜间暖黄主题。产品负责人 2026-12-02 提出，按 Apple HIG 走查见 lcd-standard.md。
- D18. Round 1.0: no left bar on focused rows (the check alone marks the selection); position marks use one white mark and one dark grey; back and gear share size and grey; the photo overlay icons are one framed line-art family; pixel works are 64 × 64 colour animations at 2×; every lyric effect shows the line change; each settings group has a title band, and the RGB group shows small swatches (static) or eight effect icons (dynamic). Requested by the product owner on 2026-12-02. / 第 1.0 轮：焦点行去掉左侧竖条（已选只用对勾）；位置提示只用一个白色标记和一种深灰；返回与齿轮同尺寸同灰阶；照片浮层图标统一为方框线稿；像素作品为 64 × 64 彩色动画放大 2 倍；每种歌词效果都表现换句；设置组加标题带，RGB 组静态显示小色块、动态显示八个灯效图标。产品负责人 2026-12-02 提出。
- D19. Round 1.1 (2026-12-02): icons return to one-pixel cells at the same 12 px and 24 px sizes, with finer detail; the header shrinks to 24 px with a thin back chevron and a lighter gear (36 × 24 edge targets); list rows start at y 26 with 2 px gaps, and content keeps the same 7 px margin on both sides with the scroll bar or dots in the right margin; the photo overlay becomes an inset, rounded, translucent sheet that drops in and fades out; RGB static shows eight colour blocks without names in the same 4 × 2 grid as the dynamic effects. Requested by the product owner; the edge-target height is a design call delegated to Claude. / 第 1.1 轮：图标回到 1 × 1 像素单位、同尺寸精细化；顶栏压缩到 24 px，返回改细、齿轮减重（贴顶边热区 36 × 24）；列表从 y 26 起、行间 2 px，左右边距同为 7 px，滚动条与轮播点放在右边距内；照片浮层改为四周留边的圆角半透明面板并带开合动画；RGB 静态改为八个无文字色块，与动态灯效同为 4 × 2 网格。
- D20. Photo overlay icons (2026-12-02): album = stacked photos, play this album = photo with a play badge, the third key cycles single / loop / shuffle like a music player (shuffle uses the shuffled order), settings = gear; filled style with 2 px strokes, no selected mark. Requested by the product owner with reference images. / 照片浮层图标：相簿为叠放照片，播放当前相簿为照片加播放标记，第三键像音乐播放器一样在单张／循环／随机间轮换（随机即打乱顺序），设置为齿轮；2 px 圆角实心风格，去掉选中标记。
- D21. Round 1.2 (2026-12-03): RGB static replaces the colour blocks with a hue slider and a brightness slider (full-row touch targets, jump to the press point and follow the finger; brightness shares the LIGHT value); settings groups wrap round like the five modules; the clock date format list grows to nine (yyyy-mm-dd default, plus dd-mm-yyyy, mm-dd-yyyy and the dot and slash variants); the header gear becomes a solid pixel gear with a square hole; photos show no carousel dots and the four sample photos become Landscape, Documentary, Starry sky and Portrait. Follow-up the same day: taller 10 px slider tracks with a thick white ring thumb that shows the chosen colour, gradient-painted sample photos, and two more simulated albums (Night, Favourites). Requested by the product owner with reference images. / 第 1.2 轮：RGB 静态以色相滑动条与亮度滑动条取代色块（整行触区，按下跳到该位置并跟手，亮度与 LIGHT 同一数值）；设置组像五个模块一样首尾循环；表盘日期格式扩充为九种（默认 yyyy-mm-dd，另有 dd-mm-yyyy、mm-dd-yyyy 及点号、斜杠分隔版本）；顶栏齿轮改为带方形中孔的实心像素齿轮；照片去掉轮播点，四张示例照片改为风景、纪实、星空、人像。同日追加：滑轨加高到 10 px，滑块改为显示所选颜色的粗白圈；示例照片改用柔和渐变绘制；模拟新增夜景、收藏两个相簿。产品负责人附参考图提出。
- D22. Albums and confirmations (2026-12-03): the six sample photos supplied by the product owner; iPhone-style albums with empty albums and All photos last (no Favourites); Choose album with four whole 5:4 previews per screen, no names, whole-screen switching and carousel dots; album pages titled with the album name, a 3 × 3 photo grid without text, multi-select with a floating delete key, and a single-photo view with Play from here and Delete; one local confirmation popup with side-by-side buttons for every confirmation, factory reset included; Delete faces at the end of the face settings, keeping at least one face. Requested by the product owner with reference images. / 相簿与确认（2026-12-03）：采用产品负责人提供的六张示例照片；相簿逻辑同 iPhone，空相簿与末尾「全部照片」（不做收藏）；「选择相簿」每屏四个 5:4 封面预览、不显示名称、整屏切换配轮播点；相簿页标题为相簿名，3 × 3 照片不显示文字，多选后顶部浮出删除键，单张页可从此张播放或删除；所有确认（含恢复出厂）统一为按钮左右排布的局部弹窗；表盘设置末尾增加删除表盘，至少保留一个。产品负责人附参考图提出。
- D23. RGB and power (2026-12-07): RGB static drops the hue and brightness sliders, which fought the left / right module swipe, for eight colour chips in the effects' 4 × 2 grid (seven rainbow colours as the strip shows them, then white; the current one marked with the effects' accent bar). The power button: a short press turns the screen off and on while running and does nothing in standby; a hold goes to standby or starts the device, always with the boot animation. RGB 静态去掉色相与亮度滑条（与左右滑切换模块冲突），改为与灯效同一 4 × 2 网格的八个色块（灯带实际显色的七彩加纯白，当前色块用灯效的主题色短线标记）。电源键：运行中短按熄屏／亮屏，待机时短按无效；长按进入待机或开机，开机必播开机动画。
- D24. Connections (2026-12-07, proposed): a new Bluetooth or USB audio (UAC) connection switches the speaker to it and pauses until playback starts; losing the source in use pauses and falls back to the other if it is connected; each change shows a centred toast with the connection's icon. The simulator heading has test buttons for a new user's first use and for connecting and disconnecting Bluetooth and UAC. To confirm on hardware. 连接（2026-12-07，提议）：新的蓝牙或 USB 音频（UAC）连接接管音箱并暂停待播；正在使用的音源断开时暂停，另一音源仍连接则切回；每次变化在屏幕中央显示带连接图标的提示。模拟器标题旁提供新用户初次使用与蓝牙、UAC 连接／断开测试按键。待样机确认。

## Current controls and settings / 现行按键与设置

The entries below replace the earlier settings carousel, the LIGHT shortcut and old page indicators where they differ. 以下决定取代早期设置轮播、灯效快捷项和位置点的冲突说明。验收以 [功能规范](../public/spec/features.json) 为准。

- **D25 · Settings / 设置**　`module.settings`, `settings.connection`, `settings.language`, `settings.system`. One screen opens Bluetooth, Language and About. Bluetooth remembers pairing after a disconnect. Unpair forgets the phone. Both settings actions ask once. Factory reset in About keeps both confirmation steps. 一屏三行直达蓝牙、语言和关于。主动断开保留配对，取消配对清除记录，两项在设置中均确认一次。关于底部的恢复出厂保留两步确认。
- **D26 · LIGHT**　`control.light`, `settings.rgb`. Turning LIGHT normally sets strip brightness. Press to open, then press again to slide between four pages. The four dots above the function name select pages directly. Switching pages preserves the current light. Within a page, turn LIGHT, swipe horizontally or tap either side to adjust brightness, colour or effect immediately. Brightness also supports dragging the slider. On colour and effect pages, tap the centre to apply the displayed item. 直接转动调灯带亮度。首按打开，续按整页横向切换。底部功能名上方的四个圆点仅用于定位和直达功能页。切页保留原灯光。旋转、横滑或点左右两侧立即调节当前项。亮度页可拖动滑条，静态灯光和动态灯效页点左右箭头换色或灯效，点中央应用当前项。
- **D27 · EQ and source / 均衡器与音源**　`settings.sound`, `control.source`, `overlay.feedback`. Press once to view the current selection, then again to switch. EQ shows one spectrum, five tappable preset dots and the preset name. Swipe or tap an arrow to change presets immediately. USB and Bluetooth share equal space with a line under the active input. Switching source pauses playback. Hold M for about one second to disconnect Bluetooth directly. LIGHT, EQ and M use borderless full-screen views without a header, back button or side previews. They return to the previous page after three idle seconds or on `Esc`. 首按查看，再按切换。EQ 单屏显示频谱、五个可点选的预设圆点和底部预设名，横滑或点箭头立即切换。USB 与蓝牙并排等大，当前音源下方有选中线。切换音源暂停播放，长按 M 约一秒直接断开蓝牙。LIGHT、EQ 和 M 均为无框全屏视图，去掉顶栏、返回键和侧边预览。停止操作 3 秒或按 `Esc` 回原页。
- **D28 · Endless knobs / 无限旋钮**　`control.volume`, `control.light`, `settings.rgb`. Both knobs have 20 detents per turn. The confirmed volume option A gives 16 audible levels plus 0 for silence, with mute independent of the level. Each detent adjusts one volume level, 10 percentage points of brightness or one item in the active cycle. Switching functions keeps the knob angle and each setting's stored value. The light menu offers ten colours, starting in amber orange, and eight effects. 用户确认两枚旋钮每圈 20 格、双向无限旋转。音量采用 A 方案，1–16 为有声档，另设 0 无声，短按静音保留原档位。每格调 1 级音量、10 个百分点亮度或切换一项。切换功能时旋钮角度不变，各项独立记忆。静态十色，默认琥珀橙，动态八种。断电后的记忆范围仍需样机验证。
- **D29 · Control labels / 按键菜单标题**　`hardware.font`, `control.light`, `settings.sound`. Keep the percentage and slider prominent. The two brightness pages use small icons with a brief glint confined to the artwork. The four LIGHT pages and EQ share light grey, native 12 px labels centred at (80, 111). 主读数与滑条优先，亮度两页缩小顶部图标，闪光限定在图标内。LIGHT 四页和 EQ 的底部标题使用已有的 12 px 字库，浅灰色，相邻汉字间留 2 px，中心为 (80, 111)。
- **D30 · Manual clock adjustment / 手动校时**　`module.clock`, `nav.quick`, `nav.touch`, `settings.time`. The product owner confirmed option A on 2026-12-16. The fourth key on the clock strip uses the Photos gear and opens Date format, Set time and Set date. Two independent wheels replace the plus and minus buttons. The selected pair sits at y = 64 px with units underneath. Back retains the change. The main Settings screen keeps its three rows. The simulator remembers the clock offset in this browser. Power loss and clock recovery on the physical device still need hardware checks. 2026-12-16 产品负责人确认方案 A。表盘浮层第四项与照片设置共用齿轮，打开日期格式、设置时间、设置日期三行列表。调节页以两列独立滚轮取代加减键，选中行中心固定在 y = 64 px，单位在底部，返回即保存。设置首页保持三行。模拟器在浏览器中记录校时偏移，样机掉电及重新上电后的校时仍需实测。

## Open / 待确认

### D04 六款表盘怎样挑选？

- 关联：`module.clock`、`hardware.wireframe`
- 现状：草图每页显示两个缩略图及名称，上下滑全屏可直接换款。
- 建议：每页两款，在 1× 核对文字与勾选。
- 另一种做法：每页四款，选中后显示全名。

**How should people choose among six faces?** The sketch shows two named thumbnails per page. Swiping on a full face changes it immediately. Suggested: Keep two per page and check text and selection at native scale. Alternative: Show four per page with a full name on selection.

### D05 随机播放时如何倒序？

- 关联：`module.photos`、`photos.app`
- 现状：同时启用时，草图反播当轮随机队列。
- 建议：随机模式隐藏倒序，回到顺序模式恢复倒序选择。
- 另一种做法：始终提供倒序，按生成的随机队列逐张倒回。

**How should reverse order work with shuffle?** With both options enabled, the sketch reverses the current shuffled queue. Suggested: Hide reverse during shuffle and restore that choice when leaving shuffle. Alternative: Allow reverse at all times and walk back through the generated shuffle.

### D06 播放一遍时静图停多久？

- 关联：`module.pixel`、`prototype.fixtures`
- 现状：动图走完一轮，静图停五秒。
- 建议：静图继续停五秒，动画走完实际周期。
- 另一种做法：将此档改名为自动，讨论静图十秒。

**How long should a still last in Play once?** An animation runs one cycle and a still lasts five seconds. Suggested: Keep five seconds for stills and one cycle for animations. Alternative: Rename the option Automatic and trial ten seconds for stills.

### D07 手动换歌词样式要关闭混合吗？

- 关联：`module.lyrics`、`media.session`
- 现状：上下滑或点选样式都会退出混合，下首仍用手选样式。
- 建议：上下滑临时换本曲样式；列表点选才固定。
- 另一种做法：两种操作均固定，立即给出反馈。

**Should a manual lyric style change end mixing?** Swiping and picking a style both disable mixing for future songs. Suggested: Make a swipe temporary for this song and a list selection persistent. Alternative: Keep both as persistent choices and show immediate confirmation.

### D09 手动唤醒回到哪一层？

- 关联：`control.power`、`review.wake-memory`
- 现状：草图回原子页，音乐暂停，灯带恢复原开关与亮度。
- 建议：回最近全屏内容，灯与音乐恢复策略另行确认。
- 另一种做法：保留完整页面栈，继续原来的设置。

**Where should a manual wake return?** The sketch returns to the last subpage with music paused and restores the strip. Suggested: Return to the last fullscreen content and review light and audio separately. Alternative: Restore the stack and resume the previous setting.

### D10 定时开机亮哪一页？

- 关联：`settings.time`、`review.wake-memory`
- 现状：现在回原子页。只亮屏、灯带熄灭、音乐暂停已确定。
- 建议：显示上次所选表盘。
- 另一种做法：显示最近的全屏内容。

**What page should scheduled wake show?** The sketch restores the subpage. The LCD-only wake with strip off and music paused is confirmed. Suggested: Show the previously selected face. Alternative: Show the most recent fullscreen content.

### D11 重新上电保留哪些偏好？

- 关联：`review.wake-memory`、`settings.system`、`settings.language`
- 现状：刷新保留语言和表盘，音量回示例值。实际断电保存待固件验证。
- 建议：保留语言、表盘、音量、灯光、格式和定时，音乐保持暂停。
- 另一种做法：仅保留必要配置，音量和灯光采用约定开机值。

**Which preferences survive a power cycle?** Reload keeps the language and face and restores fixture volume. Power-loss persistence needs firmware tests. Suggested: Keep language, face, volume, lighting, formats and schedules, with music paused. Alternative: Keep essential settings only and define safe startup volume and light levels.

### D12 两行以外的译名如何阅读？

- 关联：`hardware.font`、`hardware.wireframe`、`settings.language`
- 现状：草图约每 2.4 秒在同一热区换下两行。
- 建议：先提供母语短标题，仅少数名称续显。
- 另一种做法：保留全称，在所有超长名称使用分段续显。

**How should labels longer than two lines be read?** The sketch rotates two-line segments in the same hit area about every 2.4 seconds. Suggested: Prefer concise native labels and cycle only the remaining long names. Alternative: Retain full names and cycle all labels longer than two lines.

### D13 选好语言要再选表盘吗？

- 关联：`nav.onboarding`、`module.clock`
- 现状：选语言后进入第一款大字横排，轻点可打开选择器。
- 建议：直接进入表盘，想换时再轻点。
- 另一种做法：选语言后先显示六款选择器。

**Should first run include choosing a face?** Picking a language opens Wide digits. Tap the face for the picker. Suggested: Show the face immediately and allow switching on demand. Alternative: Open the six-face picker immediately after choosing a language.

