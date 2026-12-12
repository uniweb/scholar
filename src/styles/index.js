/**
 * Scholar's citation styles by name, for a foundation whose authors choose the style, as a
 * section's parameter. A foundation carries every style it imports, so one that formats in a
 * single style imports that style alone, from `@uniweb/scholar/styles/<name>`.
 *
 * @module @uniweb/scholar/styles
 */
import apa from './apa.js'
import mla from './mla.js'
import chicago from './chicago.js'
import ieee from './ieee.js'
import harvard from './harvard.js'
import vancouver from './vancouver.js'

/** Each style by its name, as in `styles[params.citationStyle]`. */
export const styles = { apa, mla, chicago, ieee, harvard, vancouver }

/**
 * Each style's name, label and class, for a style picker.
 *
 * @returns {Array<{ id: string, label: string, class: string }>}
 */
export function getAvailableStyles() {
  return Object.values(styles).map((style) => ({
    id: style.name,
    label: style.label,
    class: style.meta?.class || 'in-text',
  }))
}
