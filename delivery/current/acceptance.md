# BarToo public candidate · 本地候选验收

This report covers the public simulator and its reference sheets. The first [screenshot](desktop.png) shows the desktop workspace. The [front-panel detail](front-panel.png) shows the interactive enclosure. The [portrait screenshot](mobile-portrait.png) was taken in WebKit with a 430 × 932 phone screen.

| Area · 范围 | Result · 结果 |
|---|---|
| Clean installation | Installed dependencies from the lockfile in a separate source directory. All 50 Node tests and the production build passed. |
| Functional specification | Version 0.3.11 contains 41 features, 100 acceptance criteria and 307 operation-map nodes. The English projection and the canonical Simplified Chinese fields passed the coverage checks. |
| Front elevation | The shared SVG defines the grille, landscape display, stepped encoder sizes, four transport/power keys, blank nameplate and underlight. Both control reference sheets are synchronized from that drawing. At 390, 970 and 1440 CSS-pixel viewport widths the mini LCD hit area follows the same 76 × 60.8 drawing-unit rectangle and the Power hit area stays circular. |
| Physical controls and touch | Seven front-panel feedback scenarios passed. The VOL and LIGHT adjustments, persistent mute marker, fading overlays, blank-touch handling, list navigation and scheduled wake were exercised in a browser. |
| Language and storage | A fresh desktop and mobile session start in English. All 19 options match the order in the spec. The interface can change while the LCD stays in its own language. The basic and lyrics-enabled profiles expose four and five modules. See [browser results](locale-check.json) and [language coverage](../../docs/languages.md). |
| Mobile and display scale | Three phone profiles were exercised with Chromium and WebKit. System UI fonts, optional pixel fonts, portrait controls, integer zoom, ruler calibration, saving and refresh passed browser tests. |
| Local network | A phone-sized WebKit context opened the real on-demand LAN service and its calibration pane. New navigation rebuilt changed resources. The listener served the project license, runtime notices and font license with the snapshot. |
| Editing and drafts | Developer tools render in English and Simplified Chinese. The editable specification remained in its source language, and browser tests exercised preview, write, exact rollback, saved drafts and independent wireframes. |
| Source and distribution review | The package omits the original photos and private product documents. No prior Git history or local network addresses were found in the distributed files. Reviewed the three new screenshots, the font name tables, image metadata and release filenames. Both font assets reproduced from the checksummed inputs. The source and built files passed the private-reference scan. |
| Hardware scope | These checks cover the simulator and browser engines. Case dimensions, the physical LCD size on a particular phone after calibration, knob feel and light output require measurement on physical devices. |

整机外观按参考正视图的可见比例绘制。面板图与中英文控件图共用一份矢量源，后续修改运行 `npm run panel:sync` 即可同步。支持竖屏手机操作，实物比例仍需在目标手机用直尺校准。名称和工业外观按项目要求保留。

## Release run · 发布长测

The frozen interaction build completed 600.231 seconds and 1,422 cycles. All nine phases passed with zero page errors, failed requests or HTTP errors. The final package adds license and packaging files. Git normalized text line endings in ten files. A clean checkout passed the same nine release checks, including the front-panel controls, fonts and feature rules. [Timed run](soak.json) · [Final build verification](browser-check.json)
