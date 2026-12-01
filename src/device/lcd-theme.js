// BarToo LCD visual tokens ("Night Aurora").
// Raw hex values are the contract checked by tests/lcd-theme.test.mjs.
// Rendering uses the CSS variables so behavior.appearance can retune the
// four editable roles (accent, text, muted, selection) without code changes.

export const palette = {
  // Surface ladder: each step is one tonal stop brighter than the last.
  bg: '#0a0e14',       // L0 screen base
  surface: '#141b26',  // L1 idle row / card
  raised: '#1d2635',   // L2 header band, buttons, toast
  line: '#2b3648',     // hairlines, separators
  track: '#3a4659',    // switch off track, meter rail
  // Content
  text: '#eef3fa',
  muted: '#94a3b8',
  // Highlight ladder: focus tint -> accent ink -> solid accent fill
  selection: '#123b38',
  accent: '#5eead4',
  ink: '#04231e',      // text and icons drawn on a solid accent fill
  danger: '#ff8a7a'
}

// Module identity hues, used only by the module indicator so that
// the five level-one pages can be told apart at a glance.
export const moduleHue = {
  clock: '#ffc266',
  photo: '#ff9e7a',
  pixel: '#b49cff',
  lyrics: '#ff85be',
  settings: '#5eead4'
}

export const tone = {
  bg: palette.bg,
  surface: palette.surface,
  raised: palette.raised,
  line: palette.line,
  track: palette.track,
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
  listRow: 44,        // selection list row (~9.6 mm)
  panelHeader: 24,    // settings carousel title band
  panelRow: 34,       // settings carousel row (~7.4 mm)
  panelGap: 1,
  radius: 4,
  icon: 16            // icon grid; strokes 2 px
}
