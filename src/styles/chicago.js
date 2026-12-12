/**
 * Chicago, author-date: the style itself, to pass where scholar takes a style, as in
 * `formatReference(publication, { style: chicago })`. A foundation carries each style it imports.
 *
 * @module @uniweb/scholar/styles/chicago
 */
import * as compiled from '@citestyle/styles/chicago-author-date'

export default { ...compiled, name: 'chicago', label: 'Chicago (Author-Date)' }
