# Contributing to BarToo

[简体中文](CONTRIBUTING.zh-Hans.md)

Start with the feature ID in [the specification](public/spec/features.json). Describe the interaction, starting state, expected feedback and a way to reproduce it. Keep unconfirmed behavior marked as proposed or pending. The wireframe is a convenient place to try a change before revising its final rendering.

Update the feature rule, its localized text and its acceptance criteria together. Keep locale order and stable IDs intact. When changing a control, check both the desktop workbench and the portrait mobile simulator. Distinguish simulated behavior from observations made on a physical device.

Run `npm ci`, `npm run check` and `npm run build`. With Playwright Chromium and WebKit installed, run `npm run verify:public`. Use the focused verification commands in `package.json` to reproduce hardware, touch, calibration and specification-editor regressions.

Include only code, diagrams, fonts and media that can be redistributed under the stated licenses. Preserve required notices. Use public fixtures in reports and screenshots and review filenames, image metadata, network addresses and git author information before publishing. The font has its own license and reproducible [build instructions](docs/fonts.md).
