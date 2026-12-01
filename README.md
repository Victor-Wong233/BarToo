# BarToo Studio

[简体中文](README.zh-Hans.md)

**Try it online** · [Desktop simulator](https://victor-wong233.github.io/BarToo/) · [Phone simulator (portrait)](https://victor-wong233.github.io/BarToo/mobile/?auto=1)

BarToo Studio simulates a speaker with a 160 × 128 landscape touchscreen, two rotary encoders and four front-panel buttons. Try first boot, switch between six clock faces, adjust volume and light, and inspect the same interactions in the feature map or an isolated wireframe.

## Run locally

Install Node.js 22.12 or newer and run these commands from the project directory.

```sh
npm ci
npm run dev
```

Open [the simulator](http://127.0.0.1:4836/), [the side-by-side reference diagrams](http://127.0.0.1:4836/reference/), or [the specification workbench](http://127.0.0.1:4836/specs/). The desktop server binds to loopback. Open the QR control on the desktop and start mobile preview, or run `npm run mobile:lan`. On a phone connected to the same LAN, scan the QR or type the address printed by that command. Refresh that address to load the current version. A network address change can change the numeric fallback.

Working on several tasks at once in separate clones or git worktrees? Each checkout gets its own port: the first takes 4836, the next free one takes 4838, then 4840, and the terminal prints the address. The phone preview uses the desktop port plus one. Set `BARTOO_PORT` to choose a port yourself. The `verify:*` checks find the current checkout's port automatically.

## Try it

1. Use the interface language selector to change the desktop or mobile controls. On the simulated display, choose a device language separately at first boot. Both selectors follow the same [19-language order](docs/languages.md).
2. Swipe or use the direction buttons to navigate. Turn the volume or light control, then press it to compare its overlay with the [control](public/reference/controls.svg) and [screen feedback](public/reference/interactions.svg) diagrams. The Lyrics-enabled profile includes five modules. Basic includes four.
3. On a phone, hold it in portrait. Open display settings, select a phone profile and match the calibration line against a ruler. The LCD has a 1.77 inch diagonal and an active area of approximately 35.11 × 28.09 mm. Integer pixel previews are for inspecting artwork. Use the physical-size mode for size comparisons.
4. Open the feature map to trace actions into feedback. Use a wireframe to explore a module independently of first boot. Checks and discussion drafts are saved in your own browser.

## Develop and verify

```sh
npm run check
npm run build
npx playwright install chromium webkit
npm run verify:public
```

The build outputs a static site in `dist/`. Specification editing and LAN QR startup are available on the local development server. See [contributing](CONTRIBUTING.md), the [feature specification](public/spec/features.json), the [LCD interaction and visual standard](docs/lcd-standard.md) and the [font build notes](docs/fonts.md).

Project code and original diagrams use the [MIT License](LICENSE). The pixel font uses the [SIL Open Font License](public/fonts/OFL.txt).
