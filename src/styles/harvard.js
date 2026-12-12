/**
 * Harvard (Cite Them Right): the style itself, to pass where scholar takes a style, as in
 * `formatReference(publication, { style: harvard })`. A foundation carries each style it imports.
 *
 * @module @uniweb/scholar/styles/harvard
 */
import * as compiled from '@citestyle/styles/harvard'

export default { ...compiled, name: 'harvard', label: 'Harvard' }
