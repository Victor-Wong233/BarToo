// The LCD is drawn with Preact components written as htm tagged templates.
// The same tree renders to an SVG string in the browser (rasterized at the
// panel's native 160 × 128) and in Node tests, so both see identical pixels.
import { h, Fragment } from 'preact'
import htm from 'htm'
import { render } from 'preact-render-to-string'

export const html = htm.bind(h)
export { Fragment }
export const toMarkup = vnode => render(vnode)
