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
2. Swipe horizontally to switch modules. Swipe vertically on Clock, Photos, Pixel or Lyrics to browse their content. The Lyrics-enabled profile includes five modules. Basic includes four.
3. On a phone, hold it in portrait. Open display settings, select a phone profile and match the calibration line against a ruler. The LCD has a 1.77 inch diagonal and an active area of approximately 35.11 × 28.09 mm. Integer pixel previews are for inspecting artwork. Use the physical-size mode for size comparisons.
4. Open the feature map to trace actions into feedback. Use a wireframe to explore a module independently of first boot. Checks and discussion drafts are saved in your own browser.

## Adjust with the keys and touchscreen

The [front panel](public/reference/controls.svg) and [screen diagram](public/reference/interactions.svg) show the original layout. See the [LCD standard](docs/lcd-standard.md) for the current controls.

Both knobs turn endlessly in either direction with 20 detents per turn (18° each). Turn clockwise to increase the current level or counterclockwise to decrease it. At a volume or brightness limit, the knob can keep turning. Reverse one detent for an immediate change.

- **VOL** — Each detent changes the volume by one level. Levels 1–16 are audible. Level 0 is silent. Muting keeps the selected level.
- **LIGHT** — Turn to adjust strip brightness. Press once to see the current level. Press again to cycle through screen brightness, static light, effects and back to strip brightness. Tap any of the four dots above the function name to jump to a page. Each brightness setting remembers its own value and changes by 10 percentage points per detent. The strip turns off at 0% and display brightness stops at 10%. You can also swipe, drag the slider or tap the left or right half above it.
- **Static light and effects** — Ten colours and eight effects cycle independently, each remembering the last selection. The default is amber orange. Changing pages preserves the current output. Turn one detent, swipe horizontally or tap an arrow to apply the next or previous choice. Tap the centre to apply the displayed choice.
- **EQ** — Press once to see the current preset below the spectrum. Tap any of the five dots to apply that preset. Press again, tap the centre or an arrow, swipe horizontally or turn LIGHT to cycle presets while playback continues.
- **M source key (SRC)** — Press once to see USB audio and Bluetooth side by side. A line marks the current input. Press again, swipe or tap the other input to switch and pause playback. A disconnected input remains selectable. Hold M for about one second to disconnect Bluetooth directly.

LIGHT, EQ and M open full-screen views. On LIGHT and EQ, look below the dots for the function or preset in light grey. Both brightness pages show a large percentage above the slider. After three idle seconds the previous page returns and LIGHT controls strip brightness again. In the simulator, press `Esc` to return sooner.

Press **VOL** to mute or restore USB audio. A small red speaker with a cross at the upper right indicates mute after the notice fades. Turning VOL restores sound at the new level. With a controllable Bluetooth session, pressing VOL plays or pauses instead. **Previous** and **Next** show one notice at the top without a later track title popup.

## Correct the clock without the app

Tap or hold a clock face, then tap the gear at the right end of the strip. **Clock settings** offers **Date format** (nine choices), **Set time** and **Set date**.

Swipe either column up to increase or down to decrease. Tap a number above or below the centre to move one step. Edit hours and minutes in 24-hour time, even on a 12-hour face. Set the month and day using the current year. Changes apply as the wheels settle. Tap Back or swipe right to return. The simulator remembers the correction and date format in this browser.

## Settings on one screen

Settings has three rows. **Bluetooth** offers Auto-connect (on by default), Disconnect and Unpair. Confirming Disconnect keeps the pairing and stops automatic retries for this session. At the next power-on the speaker tries again if Auto-connect is on. Confirming Unpair requires a new pairing from the phone. **Language** lists all 19 languages. **About** shows firmware and free space above a Factory reset button with two confirmation steps.

## Develop and verify

```sh
npm run check
npm run build
npx playwright install chromium webkit
npm run verify:public
```

The build outputs a static site in `dist/`. Specification editing and LAN QR startup are available on the local development server. See [contributing](CONTRIBUTING.md), the [feature specification](public/spec/features.json), the [LCD interaction and visual standard](docs/lcd-standard.md) and the [font build notes](docs/fonts.md).

Project code and original diagrams use the [MIT License](LICENSE). The pixel font uses the [SIL Open Font License](public/fonts/OFL.txt).
