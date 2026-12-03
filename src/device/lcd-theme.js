// BarToo LCD visual tokens ("Pixel Glow" / 像素微光).
// Raw hex values are the contract checked by tests/lcd-standard.test.mjs.
// Rendering uses the CSS variables so behavior.appearance can retune the
// four editable roles (accent, text, muted, selection) without code changes.

export const palette = {
  // Near-black glass. Each surface step is one tonal stop brighter.
  bg: '#0b0c10',       // L0 screen base
  surface: '#15171c',  // L1 tiles, idle controls
  raised: '#20232a',   // L2 buttons, capsules, overlays
  line: '#2c3039',     // hairlines, separators
  track: '#3d424d',    // switch off track, rails, unlit meter
  // Content: warm white on glass.
  text: '#f6f2ea',
  muted: '#a9a498',
  // Highlight ladder: focus tint -> accent ink -> solid accent fill.
  selection: '#232c10',
  accent: '#c6f432',   // electric lime
  ink: '#141a05',      // text and icons drawn on a solid accent fill
  danger: '#ff7b6b',
  // Unlit dot-matrix cells behind the clock numerals.
  dim: '#15171c'
}

// Module identity hues: the module capsule, the module glyphs and the
// ambient glow at the top of each module, so the five level-one pages can
// be told apart at a glance.
export const moduleHue = {
  clock: '#ffb547',    // amber
  photo: '#ff8a70',    // coral
  pixel: '#a78bfa',    // violet
  lyrics: '#ff6fb1',   // pink
  settings: '#4fd9e8'  // cyan
}

export const tone = {
  bg: palette.bg,
  surface: palette.surface,
  raised: palette.raised,
  line: palette.line,
  track: palette.track,
  dim: palette.dim,
  text: 'var(--lcd-text,' + palette.text + ')',
  muted: 'var(--lcd-muted,' + palette.muted + ')',
  accent: 'var(--lcd-accent,' + palette.accent + ')',
  focus: 'var(--lcd-selection,' + palette.selection + ')',
  ink: palette.ink,
  danger: palette.danger
}

// Native 160 x 128 grid. One pixel is about 0.22 mm on the 1.77-inch panel.
export const metrics = {
  pitchMm: 0.219,
  safeEdge: 2,        // outer guard: no essential ink in the outer 2 px
  textInset: 6,       // text starts 6 px from a card edge
  minTarget: 32,      // smallest touch target (~7 mm)
  edgeTarget: 24,     // a header key against the top edge: 36 wide, 24 tall (~5.3 mm);
                      // the bezel stops the finger, so the edge adds the missing depth
  listRow: 32,        // selection list row (~7 mm), lists scroll under the finger
  panelHeader: 24,    // settings carousel title band
  panelRow: 32,       // settings carousel row (~7 mm)
  panelGap: 1,
  radius: 6,          // tiles and buttons
  pill: 8,            // focus pill
  rail: 157,          // x of the scroll bar (carousel dots share it); content keeps 7 px margins
  icon: 16            // icon box; pixel icons are 12 × 12 one-pixel bitmaps inside it
}

// Simulator theme switch: the accent and its focus tint. Lime is the
// default; vibrant orange and a soft night yellow (like the warm tone of a
// phone's night mode) are alternatives that keep text contrast.
export const lcdThemes = {
  lime: { accent: '#c6f432', selection: '#232c10' },    // 青柠绿
  orange: { accent: '#ff8a2a', selection: '#33200f' },  // 活力橙
  night: { accent: '#ffd66b', selection: '#2f2812' }    // 夜间暖黄
}
export const lcdThemeNames = { lime: '青柠绿', orange: '活力橙', night: '夜间暖黄' }
