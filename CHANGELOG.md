# Changelog / 版本记录

BarToo Studio uses `MAJOR.MINOR.PATCH` version numbers. The minor number follows the review rounds ("第 1.x 轮"): each round that changes logic, screens or controls raises it (1.4 → 1.5). Fixes inside a round raise the patch number (1.5.0 → 1.5.1). The same number is kept in `package.json` and `public/spec/features.json`, and each release is tagged `vX.Y.Z` on `main`.

BarToo Studio 采用 `主版本.次版本.修订号`。次版本号跟随评审轮次（“第 1.x 轮”）：每轮改动逻辑、界面或按键定义时加一（1.4 → 1.5）；同一轮内的修正只加修订号（1.5.0 → 1.5.1）。`package.json` 与 `public/spec/features.json` 使用同一版本号，每次发布在 `main` 上打 `vX.Y.Z` 标签。

## 1.5.0 (in progress / 开发中)

Every change requested after the 1.4.0 baseline belongs here: logic, screen content, button definitions and display effects. Each merged pull request adds a line below.

1.4.0 基线之后提出的修改都归入此版本，包括逻辑、显示内容、按键定义和显示效果。每合并一个 PR 在下面加一行。

- Controls from the 2026-12-13 design review: VOL press = play / pause on Bluetooth (mute on USB computer audio, including games, or with no session), VOL hold = power; LIGHT press steps strip brightness / screen brightness / effect (back to strip after 3 s, strip off at 0); keys = previous, next, EQ, round vermilion source key (hold drops Bluetooth); no power key and no short-press screen off. EQ shows the preset name and three bands. / 按设计评审调整按键：VOL 短按在蓝牙下播放/暂停（USB 电脑音源含游戏、或无会话时静音）、长按开关机；LIGHT 短按轮换灯带亮度/屏幕亮度/灯效（3 秒回到灯带，旋到 0 熄灯）；四键为上一首、下一首、EQ、朱橙音源键（长按断蓝牙）；取消电源键与短按熄屏；EQ 显示音效名与三段频带。
- Settings become three screens: Static light and Light effects in one layout (left/right keys that wrap round, a colour block or large effect icon, dim dots and name) and an untitled System screen (a three-row list: Language, Device info, Factory reset). A press switches within a screen, a swipe switches outside it; keys show a faint pressed area only while held; sub-page titles are centred. / 设置改为三屏：静态灯光与动态灯效同一规格（左右键首尾循环，色块或灯效大图标，弱化轮播点与名称）、无标题的系统屏（语言、设备信息、恢复出厂三行列表）。屏内按下为功能内切换，滑动为功能外切换；按键按住才显示较淡的按压区域；子页标题居中。
- Device info page draws free space as a ring with the number in it and the firmware below, instead of rows. / 设备信息页改为图形：圆环中显示可用空间，下方为固件版本，不再是列表行。
- Light screens: the colour block (60 × 44) and effect icons (44 px, 3 px strokes, in colour) are about 10 mm on the panel and centred under the title, names in the 12 px strike. / 灯光两屏：色块 60 × 44、彩色灯效图标 44 px（3 px 线条），在面板上约 10 mm，整体在标题下居中，名称改用 12 px。
- Key answers (previous / next, source, VOL press, light off) show icon and words in a capsule at the top with no veil; EQ shows a top panel with its name and a moving music spectrum shaped by the preset's curve; the light screens' side keys get a solid dark base with a light outline; the Air manage sheets use 24 px icons on 32 px discs, every icon centred on its ink (new automatic check). / 按键反馈（上下曲、音源、VOL 短按、熄灯）改为顶部图标加文字的提示胶囊，不加遮罩；EQ 为顶部面板，显示音效名与随预设曲线跳动的音乐频谱；灯光页左右键改为实色深灰底加浅灰细描边；留白主题管理浮层改用 24 px 图标与 32 px 圆底，所有图标按墨迹居中（新增自动检查）。
- First run: after the language, an app page with the title, the instruction on the left, the app download QR code on the right and an icon-only skip key; the EQ panel centres its name and gives each preset its own gradient LED spectrum. / 首次使用：选完语言后进入 App 连接页，顶部标题、左侧说明、右侧 App 下载二维码，底部只有图标的跳过键；EQ 面板名称居中，每个预设有自己的渐变 LED 频谱配色。
- App page layout: the QR code centred on the screen's midline with the words beside it, the pair centred across; the skip key sits under it with equal 6 px gaps to the QR code and the bottom edge and shows one bold chevron. / App 连接页排版：二维码以屏幕水平中线居中，说明文字同线居中，二者整体左右居中；跳过键与二维码、屏幕底边的间距相同（各 6 px），图标为单个粗箭头。
- First-run language list without a title, four rows with even 7 px edges and 6 px gaps; settings titles show the screen name alone, centred, in the smallest strike; the Language screen adds a globe icon because it opens a list. / 首次选择语言去掉标题，改为四行列表，四周 7 px、行间 6 px；设置标题去掉「设置 >」，居中并用最小字号显示本屏名称；语言屏需要点入列表，加地球图标作辅助。
- The simulator opens in the Air (留白) theme; the power icon sits left of VOL, since holding VOL is power. / 模拟器默认使用「留白」主题；电源图标移到 VOL 左侧（长按 VOL 开关机）。
- Simulator: porcelain-white front panel per the review, source key printed with a pixel capital M (Mode), no brand on the nameplate; the touch pad beside the LCD is removed. / 模拟器面板按评审改为暖瓷白，音源键印像素大写 M（Mode），铭牌无标识；去掉 LCD 旁的方向键区。
- Clock settings on the face strip now groups Date format, Set time and Set date. Two independent wheels snap to the centre and apply changes without a confirmation step. / 表盘工具条的齿轮打开表盘设置，日期格式、设置时间、设置日期一屏显示。两列滚轮独立调节，居中吸附后立即生效，无需确认。

## 1.4.0 (2026-12-14): baseline / 基线

The first tagged release. It records every change merged so far as the baseline for the next round (1.5). Pull request numbers are in brackets.

首个打标签的版本，汇总此前合并的全部改动，作为下一轮（1.5）的起点。括号内为 PR 编号。

### Round 1.4 and follow-ups / 第 1.4 轮及后续
- Manage sheets for every module, one icon set, six slideshow transitions, settings breadcrumb, touch slop (#15). / 各模块管理浮层、统一图标、六种幻灯片切换、设置面包屑、触控防误触。
- RGB static colours as eight chips; power short press = screen off/on, hold = standby/boot (#16). / RGB 静态八色色块；电源短按熄屏、长按待机/开机。
- Boot sound in sync with the boot animation (#17). / 开机提示音与开机动画同步。
- Sun icon for the light strip; test buttons for new user, Bluetooth and USB audio; link toasts with coloured link icons (#18). / 灯带太阳图标；新用户、蓝牙、USB 音频测试按键与连接提示。
- LCD themes: Ultra glass (#19–#21) and Air / 留白 (#22–#23), with redrawn 16 px sheet icons. / 新增 Ultra 玻璃与「留白」主题，弹窗图标按像素重绘。

### Earlier rounds / 更早的轮次
- 1.3 (#14): pixel playback page, eight play borders, single-photo back, boot animation. / 像素播放页、八种边框、单张照片返回、开机动画。
- 1.2 (#13): settings groups wrap, nine date formats, new sample photos. / 设置组循环、九种日期格式、新示例照片。
- 1.1 (#11–#12): 1 px icons, 24 px header, symmetric margins, photo sheet. / 1 像素图标、24 px 顶栏、对称边距、照片浮层。
- 1.0 (#10) and 0.9 (#9): focus without side bar, grey pixel icons, unified header, lyric effects. / 焦点去竖条、灰阶像素图标、统一顶栏、歌词效果。
- 0.4–0.8 (#3–#8): LCD redesign (spec 0.4.0), Preact screens, typography, local popups. / 屏幕交互与视觉重做、Preact 组件化、字形排版、局部弹窗。
- Setup (#1–#2, earlier commits): public simulator, GitHub Pages, per-checkout ports, CLAUDE.md. / 公开模拟器、Pages 部署、独立端口、CLAUDE.md。
