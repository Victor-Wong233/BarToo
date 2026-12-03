// Browser only: inline the six sample photos (160 × 128, 256-colour PNG) so
// the LCD's SVG, rasterized as an image, can draw them without fetching.
import rockies from './photos/01-rockies.png?inline'
import portrait from './photos/02-london-portrait.png?inline'
import taxi from './photos/03-new-york-taxi.png?inline'
import retriever from './photos/04-golden-retriever.png?inline'
import breakfast from './photos/05-french-breakfast.png?inline'
import coast from './photos/06-italian-coast.png?inline'
import { setPhotoSources } from './photo-art.js'

setPhotoSources([rockies, portrait, taxi, retriever, breakfast, coast])
