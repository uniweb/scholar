/**
 * Bibliography Formatters
 *
 * Formats a reference in the style it is given: one of scholar's (`@uniweb/scholar/styles/<name>`)
 * or any style @citestyle compiles. It imports no style of its own, so a foundation carries only
 * the styles it imports. Returns structured output: { html, text, parts, links }.
 *
 * @module @uniweb/scholar/bibliography/formatters
 */

import { toCslJson } from '../normalize.js'

// Scholar's styles by name, to say where one is when its name is given instead of the style.
const NAMES = ['apa', 'mla', 'chicago', 'ieee', 'harvard', 'vancouver']

/** Whether a value is a style to format in, as `@uniweb/scholar/styles/<name>` exports one. */
export function isStyle(value) {
  return typeof value?.bibliography === 'function'
}

/**
 * The error for a style given by its name, or not given, saying what to write instead.
 *
 * @param {string} where - What it was given to, such as `formatReference`
 * @param {*} style - What it was given
 * @returns {Error}
 */
export function styleRefused(where, style) {
  if (typeof style === 'string') {
    const name = style.toLowerCase()
    return new Error(
      NAMES.includes(name)
        ? `${where} takes the style itself, not its name: import ${name} from '@uniweb/scholar/styles/${name}', or take styles.${name} from '@uniweb/scholar/styles'.`
        : `${where} takes the style itself, not a name ('${style}'). Scholar's styles are ${NAMES.join(', ')}, each from '@uniweb/scholar/styles/<name>'.`
    )
  }
  return new Error(`${where} takes the style to format in, such as apa from '@uniweb/scholar/styles/apa'.`)
}

/**
 * Format a reference in a citation style.
 *
 * Accepts a publication record as stored (`@std/publication`), a Scholar publication object or
 * a CSL-JSON item. Returns structured output from @citestyle: { html, text, parts, links }.
 *
 * @param {Object} publication - The publication
 * @param {Object} options
 * @param {Object} options.style - The style itself, such as `apa` from `@uniweb/scholar/styles/apa`.
 *   A foundation carries each style it imports.
 * @param {Object} [options.locale] - A locale pack from `@citestyle/locales`, such as the default
 *   export of `@citestyle/locales/fr-FR`: the style's terms, ordinals, dates and quotation marks
 *   in that language. Without one, a style prints its own language's (English, for scholar's).
 * @returns {{ html: string, text: string, parts: Object, links: Object }}
 *
 * @example
 * import apa from '@uniweb/scholar/styles/apa'
 *
 * const entry = formatReference({
 *   type: 'article',
 *   title: 'A study of something',
 *   authors: [{ name: 'John Smith' }],
 *   venue: { name: 'Journal of Studies', volume: '10', pages: '1-10' },
 *   date: '2024',
 *   doi: '10.1234/example',
 * }, { style: apa })
 *
 * entry.text  // "Smith, J. (2024). A study of something. Journal of Studies, 10, 1–10. https://doi.org/10.1234/example"
 */
export function formatReference(publication, options = {}) {
  const { style, locale } = options
  if (!isStyle(style)) throw styleRefused('formatReference', style)
  return style.bibliography(toCslJson(publication), locale ? { locale } : {})
}
