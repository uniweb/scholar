/**
 * Vancouver (NLM): the style itself, to pass where scholar takes a style, as in
 * `formatReference(publication, { style: vancouver })`. A foundation carries each style it imports.
 *
 * @module @uniweb/scholar/styles/vancouver
 */
import * as compiled from '@citestyle/styles/vancouver'

export default { ...compiled, name: 'vancouver', label: 'Vancouver' }
