// Sample photo bitmaps for the LCD. The renderer only knows their sources:
// the browser entry points register Vite-inlined data URLs (photo-assets.js),
// while Node checks and tests leave the list empty and get a flat stand-in.
let sources = []
export function setPhotoSources(list) { sources = Array.isArray(list) ? list : [] }
export const photoSource = id => sources[id]
// The average tone of each photo, used as the stand-in and behind thumbnails.
export const photoTones = ['#567b83', '#827168', '#5c4e46', '#7a7849', '#6a6e6e', '#67737a']
