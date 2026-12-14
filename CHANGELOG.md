# Changelog / 版本记录

BarToo Studio uses `MAJOR.MINOR.PATCH` version numbers. The minor number follows the review rounds ("第 1.x 轮"): each round that changes logic, screens or controls raises it (1.4 → 1.5). Fixes inside a round raise the patch number (1.5.0 → 1.5.1). The same number is kept in `package.json` and `public/spec/features.json`, and each release is tagged `vX.Y.Z` on `main`.

BarToo Studio 采用 `主版本.次版本.修订号`。次版本号跟随评审轮次（“第 1.x 轮”）：每轮改动逻辑、界面或按键定义时加一（1.4 → 1.5）；同一轮内的修正只加修订号（1.5.0 → 1.5.1）。`package.json` 与 `public/spec/features.json` 使用同一版本号，每次发布在 `main` 上打 `vX.Y.Z` 标签。

## 1.5.0 (in progress / 开发中)

Every change requested after the 1.4.0 baseline belongs here: logic, screen content, button definitions and display effects. Each merged pull request adds a line below.

1.4.0 基线之后提出的修改都归入此版本，包括逻辑、显示内容、按键定义和显示效果。每合并一个 PR 在下面加一行。

- (none yet / 暂无)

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
