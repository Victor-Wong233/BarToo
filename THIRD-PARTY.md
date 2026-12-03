# Distribution notices

BarToo source code, reference diagrams and documentation are available under the [MIT License](LICENSE).

The LCD bitmap and optional web font are derived from GNU Unifont 17.0.05. The [copyright notice and SIL Open Font License 1.1](public/fonts/OFL.txt) travel with the assets. The [font notes](docs/fonts.md) identify the inputs, pinned build tools and checksums.

The 12 px LCD strike `public/fonts/bartoo-lcd-12.bin` is derived from Fusion Pixel Font 12 px (with Ark Pixel, Cubic 11 and Galmuri glyphs) under the SIL Open Font License 1.1; its [notices and licenses](public/fonts/OFL-lcd-12.txt) travel with it. The same notice covers the sparse tables `bartoo-lcd-12-zh-hant.bin`, `bartoo-lcd-12-ja.bin` (regional forms from the Traditional Chinese and Japanese 12 px builds) and `bartoo-lcd-10.bin` (Latin, Greek and Cyrillic from the 10 px build, with Ark Pixel, Galmuri and BoutiqueBitmap9x9 glyphs).

The six sample photos in `src/device/photos/` (160 × 128, reduced to 256-colour PNG without metadata) were supplied by the project owner for the simulator's photo module.

The Divoom wordmark in the boot animation (`src/device/lcd/boot.js`) is redrawn as a pixel bitmap from artwork supplied by the project owner, without the registered mark. Divoom is a trademark of its owner; the wordmark is not covered by the project's code license.

The QR renderer uses the MIT-licensed [node-qrcode](https://github.com/soldair/node-qrcode) package. The lockfile pins JavaScript dependencies. The desktop production build includes the notices for bundled dependencies in `licenses/dependencies.md`. Development-only tools keep their own notices in their installed packages.

The distributable site includes the project license at `licenses/BarToo.txt` and the [additional QR upstream notices](public/licenses/qr-notices.txt).

The runtime helpers embedded by Vite and Rolldown carry their [MIT notices](public/licenses/runtime.txt).
