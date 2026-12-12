/**
 * IEEE: the style itself, to pass where scholar takes a style, as in
 * `formatReference(publication, { style: ieee })`. A foundation carries each style it imports.
 *
 * @module @uniweb/scholar/styles/ieee
 */
import * as compiled from '@citestyle/styles/ieee'

export default { ...compiled, name: 'ieee', label: 'IEEE' }
