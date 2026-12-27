/**
 * Data Normalization Layer
 *
 * Bidirectional bridge between Scholar's publication objects (BibTeX-style
 * field names) and CSL-JSON items (the format @citestyle/* expects).
 *
 * @module @uniweb/scholar/bibliography/normalize
 */

// Scholar type → CSL-JSON type
const TYPE_TO_CSL = {
  article: 'article-journal',
  journal: 'article-journal',
  // A stored publication's kinds (`@std/publication`): a paper and a poster appear in a
  // conference's proceedings, and a preprint is cited as an article in its server's name.
  paper: 'paper-conference',
  poster: 'paper-conference',
  preprint: 'article-journal',
  book: 'book',
  inbook: 'chapter',
  incollection: 'chapter',
  chapter: 'chapter',
  inproceedings: 'paper-conference',
  conference: 'paper-conference',
  webpage: 'webpage',
  website: 'webpage',
  online: 'webpage',
  thesis: 'thesis',
  phdthesis: 'thesis',
  mastersthesis: 'thesis',
  report: 'report',
  techreport: 'report',
  misc: 'article', // sensible default
}

// CSL-JSON type → Scholar type (reverse mapping, picks first match)
const TYPE_FROM_CSL = {
  'article-journal': 'article',
  book: 'book',
  chapter: 'incollection',
  'paper-conference': 'inproceedings',
  webpage: 'webpage',
  thesis: 'thesis',
  report: 'report',
  article: 'article',
}

// A stored publication with no kind of its own takes it from where it appeared.
const KIND_FROM_VENUE = {
  journal: 'article',
  conference: 'paper',
  book: 'book',
  preprint: 'preprint',
  thesis: 'thesis',
  report: 'report',
}

// The citation types whose venue published the work, so the venue's name is the publisher's.
// For the others it names what the work appeared in: a journal, proceedings or a book.
const PUBLISHED_BY_VENUE = new Set(['book', 'thesis', 'report'])

// The words that start a family name rather than end a given one: "Ludwig van Beethoven".
const PARTICLES = new Set([
  'van', 'von', 'de', 'der', 'den', 'del', 'della', 'di', 'da', 'du', 'dos', 'das', 'do', 'la',
  'le', 'ten', 'ter', 'bin', 'ibn', 'al', 'el',
])

// A field's words: a string trimmed, a number as written, anything else none.
const text = (value) =>
  typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : ''

/**
 * Map a Scholar entry type to a CSL-JSON type.
 *
 * @param {string} scholarType
 * @returns {string}
 */
export function mapType(scholarType) {
  if (!scholarType) return 'article-journal'
  return TYPE_TO_CSL[scholarType.toLowerCase()] || 'article-journal'
}

/**
 * Map a CSL-JSON type back to a Scholar entry type.
 *
 * @param {string} cslType
 * @returns {string}
 */
export function unmapType(cslType) {
  if (!cslType) return 'article'
  return TYPE_FROM_CSL[cslType] || cslType
}

/**
 * Convert a publication to a CSL-JSON item, the shape @citestyle/* formats.
 *
 * It reads a publication record as stored (`@std/publication`: each author's `name`, where it
 * appeared in `venue`, its `date`), the card of an academic one (`@academic/publication`: each author
 * a name, where it appeared in `published_in`), Scholar's BibTeX-style objects (`authors`, `journal`,
 * `year`), and CSL-JSON (`author`, `container-title`, `issued`), which it passes through.
 *
 * @param {Object} pub - A publication record, a Scholar publication object or a CSL-JSON item
 * @returns {Object} CSL-JSON item
 */
export function toCslJson(pub) {
  if (!pub) return {}

  // If it already looks like CSL-JSON (has `issued` or `container-title`),
  // pass through with minimal normalization
  if (pub.issued || pub['container-title']) {
    return { id: pub.id || pub.citationKey || 'unknown', ...pub }
  }

  // A stored record says where the work appeared in `venue`, and a record with no kind of its
  // own takes it from there.
  const venue = pub.venue && typeof pub.venue === 'object' ? pub.venue : {}
  const item = {
    id: pub.id || pub.citationKey || pub.$name || 'unknown',
    type: mapType(pub.type || KIND_FROM_VENUE[venue.type]),
  }

  // Authors — Scholar's `authors` and a stored record's (`{ name }`), or CSL-JSON's `author`
  const authors = names(pub.authors?.length ? pub.authors : pub.author)
  if (authors.length) item.author = authors

  // Editors
  const editors = names(pub.editors)
  if (editors.length) item.editor = editors

  // Title, and the language the work is written in, so a style that writes English titles in
  // headline case, as MLA and Chicago do, can leave a title in another language as written.
  if (pub.title) item.title = pub.title
  const language = text(pub.language)
  if (language) item.language = language

  // Where it appeared. Scholar's `journal` or `bookTitle` is the container; a stored record's
  // venue, or an academic one's `published_in`, is the publisher of a book, a thesis or a report,
  // and otherwise what it appeared in.
  const venueName = text(venue.name) || text(pub.published_in)
  const publishedByVenue = PUBLISHED_BY_VENUE.has(item.type)
  const container =
    pub.journal || pub.bookTitle || pub.containerTitle || (publishedByVenue ? '' : venueName)
  if (container) item['container-title'] = container

  // Date — Scholar's `year`, or a date as written: 2024, 2024-03 or 2024-03-15
  if (pub.year) {
    item.issued = { 'date-parts': [[Number(pub.year)]] }
  } else if (pub.date) {
    const written = pub.date instanceof Date ? pub.date.toISOString() : String(pub.date)
    const [, year, month, day] = /^\s*(\d{4})(?:-(\d{1,2}))?(?:-(\d{1,2}))?/.exec(written) || []
    if (year) item.issued = { 'date-parts': [[year, month, day].filter(Boolean).map(Number)] }
  }

  // Standard fields, at the top level or in a stored record's venue
  const volume = text(pub.volume) || text(venue.volume)
  if (volume) item.volume = volume
  const issue = text(pub.issue) || text(venue.issue)
  if (issue) item.issue = issue
  const pages = text(pub.pages) || text(venue.pages)
  if (pages) item.page = pages.replace(/–/g, '-')
  if (pub.page) item.page = pub.page
  // A DOI as itself, from an address or a `doi:` prefix
  const doi = text(pub.doi)
  if (doi) item.DOI = doi.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').replace(/^doi:\s*/i, '')
  if (pub.DOI) item.DOI = pub.DOI
  if (pub.url) item.URL = pub.url
  if (pub.URL) item.URL = pub.URL
  const publisher = pub.publisher || text(venue.publisher) || (publishedByVenue ? venueName : '')
  if (publisher) item.publisher = publisher
  if (pub.isbn) item.ISBN = pub.isbn
  if (pub.issn) item.ISSN = pub.issn
  if (pub.abstract) item.abstract = pub.abstract
  if (pub.edition) item.edition = pub.edition

  // Thesis-specific
  if (pub.school || pub.institution) {
    item.publisher = pub.school || pub.institution
  }

  return item
}

/**
 * Convert a CSL-JSON item to a Scholar publication object.
 *
 * Used for backward compatibility when components expect Scholar-shaped
 * objects (`pub.authors`, `pub.journal`, `pub.year`).
 *
 * @param {Object} item - CSL-JSON item
 * @returns {Object} Scholar publication object
 */
export function fromCslJson(item) {
  if (!item) return {}

  const pub = {
    id: item.id,
    type: unmapType(item.type),
  }

  // Authors
  if (item.author?.length) {
    pub.authors = item.author.map((a) => ({
      family: a.family || '',
      given: a.given || '',
      ...(a.suffix ? { suffix: a.suffix } : {}),
      ...(a.literal ? { literal: a.literal } : {}),
    }))
  }

  // Editors
  if (item.editor?.length) {
    pub.editors = item.editor.map((a) => ({
      family: a.family || '',
      given: a.given || '',
      ...(a.literal ? { literal: a.literal } : {}),
    }))
  }

  // Title, and the language the work is written in
  if (item.title) pub.title = item.title
  if (item.language) pub.language = item.language

  // Container title → journal or bookTitle
  if (item['container-title']) {
    if (pub.type === 'article' || pub.type === 'journal') {
      pub.journal = item['container-title']
    } else {
      pub.bookTitle = item['container-title']
    }
  }

  // Date
  if (item.issued?.['date-parts']?.[0]) {
    pub.year = item.issued['date-parts'][0][0]
  }

  // Standard fields
  if (item.volume) pub.volume = item.volume
  if (item.issue) pub.issue = item.issue
  if (item.page) pub.pages = item.page
  if (item.DOI) pub.doi = item.DOI
  if (item.URL) pub.url = item.URL
  if (item.publisher) pub.publisher = item.publisher
  if (item.ISBN) pub.isbn = item.ISBN
  if (item.ISSN) pub.issn = item.ISSN
  if (item.abstract) pub.abstract = item.abstract
  if (item.edition) pub.edition = item.edition

  return pub
}

/** A list of names as CSL-JSON takes them, leaving out any that is empty. */
function names(list) {
  return Array.isArray(list) ? list.map(normalizeName).filter(Boolean) : []
}

/**
 * Normalize a name to CSL-JSON's `{ family, given }`, or `{ literal }` for a group's: a name as
 * written ("John Smith", "Smith, John", "World Health Organization,"), a stored record's author
 * (`{ name }`), or an object with its parts.
 *
 * @param {Object|string} name
 * @returns {{ family?: string, given?: string, suffix?: string, literal?: string } | null} null for an empty name
 */
export function normalizeName(name) {
  if (typeof name === 'string') return parseName(name)
  if (!name || typeof name !== 'object') return null

  const family = name.family || name.lastName || ''
  const given = name.given || name.firstName || ''
  if (!family && !given && typeof name.name === 'string') return parseName(name.name)
  if (!family && !given && !name.literal) return null
  return {
    family,
    given,
    ...(name.suffix ? { suffix: name.suffix } : {}),
    ...(name.literal ? { literal: name.literal } : {}),
  }
}

/**
 * A name as written, in its parts: "Smith, John" and "Smith, John, Jr." by their commas, and
 * "John Smith" by its last word, with the particles before it ("Ludwig van Beethoven").
 *
 * A comma at the end says the name is a group's, whole: "World Health Organization,". Nothing else in
 * it tells a group from a person, and EndNote has people write one so.
 */
function parseName(written) {
  const name = written.replace(/\s+/g, ' ').trim()
  if (!name) return null
  if (name.endsWith(',')) {
    const group = name.slice(0, -1).trim()
    return group ? { literal: group } : null
  }
  if (name.includes(',')) {
    const [family, given = '', suffix] = name.split(',').map((part) => part.trim())
    return { family, given, ...(suffix ? { suffix } : {}) }
  }
  const words = name.split(' ')
  if (words.length === 1) return { family: words[0], given: '' }
  let start = words.length - 1
  while (start > 1 && PARTICLES.has(words[start - 1].toLowerCase())) start--
  return { family: words.slice(start).join(' '), given: words.slice(0, start).join(' ') }
}
