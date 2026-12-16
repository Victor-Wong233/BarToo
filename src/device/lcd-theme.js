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

// Surfaces read CSS variables so a theme can swap a flat fill for an SVG
// paint server (the Ultra glass theme). `bg` stays a hex value for blends;
// `screen` is the same base as a paint.
export const tone = {
  bg: palette.bg,
  screen: 'var(--lcd-bg,' + palette.bg + ')',
  surface: 'var(--lcd-surface,' + palette.surface + ')',
  raised: 'var(--lcd-raised,' + palette.raised + ')',
  line: 'var(--lcd-line,' + palette.line + ')',
  track: palette.track,
  dim: palette.dim,
  text: 'var(--lcd-text,' + palette.text + ')',
  muted: 'var(--lcd-muted,' + palette.muted + ')',
  accent: 'var(--lcd-accent,' + palette.accent + ')',
  // The colour of a chosen or focused control's text, check and switch: the
  // accent, except on the watch layout, where highlights are white on glass.
  hilite: 'var(--lcd-hilite,var(--lcd-accent,' + palette.accent + '))',
  focus: 'var(--lcd-selection,' + palette.selection + ')',
  ink: 'var(--lcd-ink,' + palette.ink + ')',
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
  night: { accent: '#ffd66b', selection: '#2f2812' },   // 夜间暖黄
  // Ultra glass: the screen laid out like a watch. True black base, a high-
  // visibility international orange, white text. Content sits on flat dark
  // platters with clear space between them; glass (see `glass`) is kept for
  // the few keys that need to stand out: the round back and header keys,
  // the focus and selected keys, the manage keys, toasts and the main action.
  // The orange stays on the watch faces only; chosen and focused controls
  // are neutral glass with white text, so the interface stays calm.
  ultra: { accent: '#ff7424', selection: '#2b2c30', text: '#ffffff', muted: '#a1a1a6', ink: '#000000', hilite: '#ffffff', glass: true, watch: true }, // Ultra 玻璃
  // Air: the Ultra layout without glass, for a small, low-resolution panel.
  // Wider margins and gaps (see `airSpace`), flat surfaces, the chosen item a
  // brighter grey with white text; the one bright colour is kept for what
  // needs attention (watch-face digits, warnings, switches that are on).
  air: { accent: '#ff7424', selection: '#3a414a', text: '#ffffff', muted: '#b3bac2', ink: '#000000', hilite: '#ffffff', watch: true, flat: true } // 留白
}
export const lcdThemeNames = { lime: '青柠绿', orange: '活力橙', night: '夜间暖黄', ultra: 'Ultra 玻璃', air: '留白' }
// Air surfaces: three flat greys, one step apart, on true black.
export const air = { bg: '#000000', surface: '#191d22', raised: '#272d35', line: '#414852' }
// LCD chrome only. Solid pixel colours keep tiny glyphs legible on photographs.
export const panelInk = {
  base: '#181c21', edge: '#424851', rule: '#2a2f35', track: '#555c65',
  paper: '#fff3dc', warm: '#ffae64', cool: '#86d7e5', violet: '#c7b4ff',
  selected: '#382719', amberWell: '#472e1b', blueWell: '#173842', redWell: '#422428'
}
// Interaction colours are independent of decorative module colours.
export const touchInk = { wash: 'rgba(255,255,255,.20)', rim: 'rgba(255,255,255,.62)' }
export const shortcutInk = { wash: 'rgba(255,153,60,.22)', rim: panelInk.warm }
// Spacing of the watch layouts: how far each platter is drawn inside its
// touch target (x, y) and its corner radius. Touch targets never change.
// Ultra: 4 px between rows. Air: 10 px side margins, 8 px between rows.
export const watchSpace = { x: 0, y: 1, r: 10 }
export const airSpace = { x: 3, y: 3, r: 9 }
export const lcdThemeIds = Object.keys(lcdThemes)

// Ultra glass, drawn entirely in SVG as the fill of the highlighted keys:
// - body: a vertical gradient, lit at the top, darkest a little above the
//   middle and lifting again at the bottom (light passing through the pane);
//   the stops are opaque so text contrast can be checked against each one;
// - focus: the chosen or focused key, a brighter neutral pane;
// - rim: a one-pixel inner edge, bright at the top (the specular highlight),
//   almost gone down the sides, catching a little light again at the bottom;
export const glass = {
  bg: '#000000',
  line: '#2a2b30',
  platter: '#1c1c1e', // flat content platters (lists, settings rows, chips)
  surface: ['#232428', '#141518', '#1a1b1f'],
  raised: ['#2f3035', '#1e1f23', '#26272b'],
  focus: ['#3c3d42', '#25262a', '#303135'], // neutral, a step above raised
  stops: [0, 0.45, 1],
  rim: [[0, 0.55], [0.3, 0.12], [0.7, 0.04], [1, 0.2]]
}
