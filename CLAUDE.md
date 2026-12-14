# CLAUDE.md

Guidance for Claude Code when working in this repository. / 供 Claude Code 在本仓库协作时参考。

## What this is / 项目概览

BarToo Studio is a static, local-first web simulator for a speaker with a 160 × 128 landscape LCD touchscreen, two rotary encoders (volume, light) and four front-panel buttons. Plain ES modules + Vite; the LCD screens are Preact + htm components (rendered to SVG strings) animated with Motion. No backend and no LLM/API calls at runtime. The built site is deployed to GitHub Pages.

BarToo Studio 是纯前端的音箱模拟器(160 × 128 横屏触摸 LCD、两个旋钮、四个按键)。原生 ES 模块 + Vite；LCD 屏幕用 Preact + htm 组件渲染为 SVG 字符串，并用 Motion 做动效。无后端，运行时不调用任何模型 API。

Vite entry pages (`vite.config.js`):

- `index.html` → `src/main.js`: desktop studio (device simulator, function map, wireframe, verification tabs).
- `mobile/index.html` → `src/mobile.js`: portrait phone simulator with ruler calibration.
- `reference/index.html`: side-by-side reference diagrams (`public/reference/*.svg`).
- `specs/index.html` → `src/admin*.js`: specification workspace (editable only on the dev server).

Key source areas:

- `src/device/`: device model (`model.js`), LCD rendering (`screen.js` pages, `lcd/` components and watch faces, `lcd-raster.js` native raster and springs, `lcd-text.js`, `pixel-font.js`), front panel SVG.
- `public/spec/features.json`: the feature specification, the single source of truth for behavior. Validated by `scripts/spec.mjs`.
- `src/locales/*.js`, `src/shell-words.js`, `src/device/device-words.js`: UI and LCD strings for 19 languages (order in `docs/languages.md`).
- `src/developer.en.json`: English translations of Simplified Chinese spec text, each tied to a source hash.
- `scripts/`: dev-server middleware (`spec-admin.mjs`, `admin-audit.mjs`, `mobile-share-service.mjs`) and Playwright check scripts (`check-*.mjs`).
- `docs/`: workflow, decisions register (`interaction-decisions.md`), LCD interaction and visual standard (`lcd-standard.md`), roadmap, admin, fonts.
- `src/device/lcd-theme.js`: LCD colour tokens and metrics; `tests/lcd-standard.test.mjs` checks contrast, touch targets and text fit in 19 languages.

## Commands / 常用命令

Node.js >= 22.12.

```sh
npm ci
npm run dev            # http://127.0.0.1:4836/ (loopback only)
npm run check          # front-panel sync check + spec check + node unit tests (tests/*.test.mjs)
npm run build          # spec check + vite build -> dist/
npm run audit:public   # license / metadata / restricted-content audit of the tree and dist/
npm run verify:public  # Playwright browser checks (needs Chromium + WebKit)
```

Focused browser checks live in `package.json` as `verify:*` (controls, touch, mobile, lcd, wireframe, admin, ...). Run the one matching the area you changed instead of the whole set. Most `check-*.mjs` scripts expect the dev server already running on port 4836 (`npm run dev` or `npm run dev:background`). CI (`.github/workflows/verify.yml`) runs check, build, audit:public and verify:public, then deploys `dist/` to Pages from `main`.

In the cloud container, Playwright's Chromium is preinstalled; do not run `playwright install` there unless WebKit is required.

## Working rules / 协作约定

- Start from the feature ID in `public/spec/features.json`. Update the rule, its localized text and its acceptance checks together. Keep stable IDs and locale order intact.
- Keep unconfirmed behavior marked as proposed or pending; record open choices in `docs/interaction-decisions.md` before promoting them.
- Spec source text is authored in Simplified Chinese. When it changes, update the English entry in `src/developer.en.json` with `node scripts/check-developer-language.mjs --set <field-id> <text-file>`.
- If you edit `src/device/front-panel.svg` or diagram sources, run `npm run panel:sync` and keep the digests in `features.json` in sync (`npm run check` fails otherwise).
- When changing a control, check both the desktop workbench and the portrait mobile simulator.
- LCD screens follow `docs/lcd-standard.md`: left/right only between modules, up/down within a level, targets of at least 32 px, 1× pixel text. New device copy needs all 19 locales in `src/device/device-labels.js`.
- Distinguish simulated behavior from observations on a physical device in notes and acceptance records.
- Only add assets that can be redistributed under the stated licenses. No PNG metadata, no embedded images/scripts in SVGs, no local paths or credentials (enforced by `audit:public`).
- Versions follow `CHANGELOG.md`: one minor version per review round (1.4 → 1.5), patch for fixes inside a round; keep `package.json` and `features.json` on the same number and tag `vX.Y.Z` on `main`.
- Docs are bilingual (English + Simplified Chinese); keep both in step when editing them.
