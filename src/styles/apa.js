/**
 * APA, 7th edition: the style itself, to pass where scholar takes a style, as in
 * `formatReference(publication, { style: apa })`. A foundation carries each style it imports.
 *
 * @module @uniweb/scholar/styles/apa
 */
import * as compiled from '@citestyle/styles/apa'

export default { ...compiled, name: 'apa', label: 'APA (7th ed.)' }
