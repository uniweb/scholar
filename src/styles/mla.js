/**
 * MLA, 9th edition: the style itself, to pass where scholar takes a style, as in
 * `formatReference(publication, { style: mla })`. A foundation carries each style it imports.
 *
 * @module @uniweb/scholar/styles/mla
 */
import * as compiled from '@citestyle/styles/mla'

export default { ...compiled, name: 'mla', label: 'MLA (9th ed.)' }
