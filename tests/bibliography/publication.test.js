import { describe, it, expect } from 'vitest'
import { toCslJson, fromCslJson } from '../../src/bibliography/normalize.js'
import { exportBibtex, parseBibtex } from '../../src/bibliography/index.js'
import { formatReference } from '../../src/bibliography/formatters/index.js'
import apa from '../../src/styles/apa.js'
import chicago from '../../src/styles/chicago.js'
import mla from '../../src/styles/mla.js'
import vancouver from '../../src/styles/vancouver.js'
import fr from '@citestyle/locales/fr-FR'

// A publication record as a section receives it (`@std/publication`): each author by name, where
// the work appeared in `venue`, its date as written. Scholar formats it as it is, so a foundation
// that lists records needs no mapping of its own.
const paper = {
  $name: 'recovery-after-stroke',
  type: 'paper',
  title: 'Measuring recovery after stroke',
  authors: [{ name: 'Ethan Miller', affiliation: 'Rehabilitation Institute' }, { name: 'Ana Costa' }],
  venue: {
    name: 'Proceedings of the Rehabilitation Conference',
    type: 'conference',
    pages: '45–52',
    publisher: 'Academic Press',
  },
  date: '2021-06-14',
  doi: 'https://doi.org/10.1234/rc.2021.45',
}

describe('a publication record as stored', () => {
  it('is cited with its authors and where it appeared', () => {
    expect(formatReference(paper, { style: apa }).text).toBe(
      'Miller, E., & Costa, A. (2021). Measuring recovery after stroke. Proceedings of the Rehabilitation Conference, 45–52. https://doi.org/10.1234/rc.2021.45'
    )
  })

  it('is identified by its name', () => {
    expect(toCslJson(paper).id).toBe('recovery-after-stroke')
  })

  // The venue's name is what the work appeared in, unless the venue published it.
  it.each([
    ['article', 'journal', 'article-journal', 'container-title'],
    ['paper', 'conference', 'paper-conference', 'container-title'],
    ['poster', 'conference', 'paper-conference', 'container-title'],
    ['chapter', 'book', 'chapter', 'container-title'],
    ['preprint', 'preprint', 'article-journal', 'container-title'],
    ['book', 'book', 'book', 'publisher'],
    ['thesis', 'thesis', 'thesis', 'publisher'],
    ['report', 'report', 'report', 'publisher'],
  ])('reads a %s’s venue as its %s', (type, venueType, cslType, field) => {
    const item = toCslJson({ type, title: 'A work', venue: { name: 'The Venue', type: venueType } })
    expect(item.type).toBe(cslType)
    expect(item[field]).toBe('The Venue')
    expect(item[field === 'publisher' ? 'container-title' : 'publisher']).toBeUndefined()
  })

  it('takes its kind from where it appeared when it has none of its own', () => {
    expect(toCslJson({ title: 'A work', venue: { name: 'X', type: 'conference' } }).type).toBe('paper-conference')
    expect(toCslJson({ title: 'A work', venue: { name: 'X', type: 'thesis' } }).type).toBe('thesis')
  })

  it('names a book’s publisher as its venue gives it', () => {
    const item = toCslJson({ type: 'book', venue: { name: 'Series name', type: 'book', publisher: 'Northfield Press' } })
    expect(item.publisher).toBe('Northfield Press')
  })

  it('reads the volume, issue and pages from its venue', () => {
    const item = toCslJson({ type: 'article', venue: { name: 'J', volume: 12, issue: '3', pages: '211–228' } })
    expect(item).toMatchObject({ volume: '12', issue: '3', page: '211-228' })
  })

  it('gives the style the language the work is written in, when it says one', () => {
    expect(toCslJson({ title: 'Le régulateur et la ville', language: 'fr' }).language).toBe('fr')
    expect(toCslJson({ title: 'Le régulateur et la ville', language: ' fr-CA ' }).language).toBe('fr-CA')
    expect(toCslJson(paper)).not.toHaveProperty('language')
    expect(toCslJson({ title: 'Untitled', language: '' })).not.toHaveProperty('language')
    expect(fromCslJson(toCslJson({ title: 'Le régulateur et la ville', language: 'fr' })).language).toBe('fr')
  })

  // MLA and Chicago write an English title in headline style, and APA and Vancouver a journal's
  // name. A work in another language keeps both as written (CSL 1.0.2, Non-English Items).
  it('keeps the titles of a work in another language as written', () => {
    const french = {
      type: 'article',
      title: 'Le régulateur et la ville : horloges publiques et autorité municipale',
      language: 'fr',
      authors: [{ name: 'Anne Tremblay' }],
      venue: { name: 'Revue des temps urbains', type: 'journal', volume: '9', pages: '33–58' },
      date: '2018',
    }
    for (const style of [mla, chicago, apa, vancouver]) {
      // The engine makes a space before : ; ? ! a narrow no-break one (U+202F), in any language,
      // so compare the words.
      const text = formatReference(french, { style }).text.replace(/\u202f/g, ' ')
      expect(text).toContain('Le régulateur et la ville : horloges publiques et autorité municipale')
      expect(text).toContain('Revue des temps urbains')
    }
  })

  // The locale pack gives the style its words; it never decides what language a work is in.
  it('cases an English title as the style asks, saying so or not, whatever pack it prints with', () => {
    const english = {
      type: 'article',
      title: 'The regulator and the city: public clocks and municipal authority',
      authors: [{ name: 'Anne Tremblay' }],
      venue: { name: 'Journal of urban time', type: 'journal' },
      date: '2018',
    }
    for (const record of [english, { ...english, language: 'en' }]) {
      for (const locale of [undefined, fr]) {
        expect(formatReference(record, { style: mla, locale }).text).toContain(
          'The Regulator and the City: Public Clocks and Municipal Authority'
        )
      }
    }
  })

  it('reads its date as written, to the year, the month or the day', () => {
    expect(toCslJson({ date: '2024' }).issued).toEqual({ 'date-parts': [[2024]] })
    expect(toCslJson({ date: '2024-03' }).issued).toEqual({ 'date-parts': [[2024, 3]] })
    expect(toCslJson({ date: '2024-03-15' }).issued).toEqual({ 'date-parts': [[2024, 3, 15]] })
    expect(toCslJson({ date: '2024-03-15T00:00:00.000Z' }).issued).toEqual({ 'date-parts': [[2024, 3, 15]] })
    expect(toCslJson({ date: 'soon' }).issued).toBeUndefined()
  })

  it('keeps a DOI as itself, from an address or a doi: prefix', () => {
    for (const doi of ['10.1234/x', 'https://doi.org/10.1234/x', 'https://dx.doi.org/10.1234/x', 'doi:10.1234/x']) {
      expect(toCslJson({ doi }).DOI).toBe('10.1234/x')
    }
  })
})

describe('a name as written', () => {
  const author = (name) => toCslJson({ authors: [{ name }] }).author

  it('ends with the family name, particles included', () => {
    expect(author('Ethan Miller')).toEqual([{ family: 'Miller', given: 'Ethan' }])
    expect(author('Sarah van der Berg')).toEqual([{ family: 'van der Berg', given: 'Sarah' }])
  })

  it('starts with the family name before a comma, and ends with a suffix after another', () => {
    expect(author('Chen, Sarah')).toEqual([{ family: 'Chen', given: 'Sarah' }])
    expect(author('King, Martin Luther, Jr.')).toEqual([{ family: 'King', given: 'Martin Luther', suffix: 'Jr.' }])
  })

  it('is a family name alone when it is one word, and left out when empty', () => {
    expect(author('Plato')).toEqual([{ family: 'Plato', given: '' }])
    expect(toCslJson({ authors: [{ name: '  ' }, { name: 'Ana Costa' }] }).author).toEqual([{ family: 'Costa', given: 'Ana' }])
  })

  // Nothing in "World Health Organization" says it isn't a person called Organization.
  it('is a group’s, whole, when it ends with a comma', () => {
    expect(author('World Health Organization,')).toEqual([{ literal: 'World Health Organization' }])
    expect(author('University of California, Los Angeles,')).toEqual([{ literal: 'University of California, Los Angeles' }])
    expect(author(' , ')).toBeUndefined()
    const report = { type: 'report', title: 'A report', authors: ['World Health Organization,', 'García Márquez, Gabriel'], publisher: 'WHO', date: '2020' }
    expect(formatReference(report, { style: apa }).text).toBe('World Health Organization, & García Márquez, G. (2020). A report. WHO.')
  })

  it('keeps a group a group through BibTeX and scholar’s own shape', () => {
    const bibtex = exportBibtex({ title: 'A report', authors: ['World Health Organization,', 'Ana Costa'], date: '2020' })
    expect(bibtex).toContain('author = {{World Health Organization} and Costa, Ana}')
    const [entry] = parseBibtex(bibtex)
    expect(toCslJson(fromCslJson(entry)).author).toEqual([expect.objectContaining({ literal: 'World Health Organization' }), { family: 'Costa', given: 'Ana' }])
  })

  it('cites a book’s author with the particle first', () => {
    const book = { type: 'book', title: 'Rivers of the north', authors: [{ name: 'Sarah van der Berg' }], venue: { name: 'Northfield University Press', type: 'book' }, date: '2019-04-02' }
    expect(formatReference(book, { style: apa }).text).toBe('van der Berg, S. (2019). Rivers of the north. Northfield University Press.')
  })
})

describe('scholar’s own shape', () => {
  it('is read as before', () => {
    const pub = { type: 'article', authors: [{ family: 'Smith', given: 'John' }], title: 'A Study', journal: 'Journal', year: 2024 }
    expect(formatReference(pub, { style: apa }).text).toBe('Smith, J. (2024). A Study. Journal.')
  })
})

// What a link to an `@academic/publication` carries: its brief, each author a name.
describe("an academic publication's card", () => {
  const card = {
    title: 'Deep learning',
    authors: ['Yann LeCun', 'Yoshua Bengio', 'Geoffrey Hinton'],
    date: '2015-05',
    type: 'article',
    published_in: 'Nature',
    volume: '521',
    issue: '7553',
    pages: '436-444',
    doi: '10.1038/nature14539',
    language: 'en',
  }

  it('is a full reference by itself', () => {
    expect(formatReference(card, { style: apa }).text).toBe(
      'LeCun, Y., Bengio, Y., & Hinton, G. (2015). Deep learning. Nature, 521(7553), 436–444. https://doi.org/10.1038/nature14539'
    )
  })

  it('gives a book its publisher, and a chapter the book it is in', () => {
    const book = toCslJson({ title: 'Tides', authors: ['Ana Costa'], type: 'book', publisher: 'Academic Press' })
    expect(book).toMatchObject({ type: 'book', publisher: 'Academic Press', author: [{ family: 'Costa', given: 'Ana' }] })
    expect(book['container-title']).toBeUndefined()
    const chapter = toCslJson({ title: 'Harbours', type: 'chapter', published_in: 'Tides', publisher: 'Academic Press' })
    expect(chapter).toMatchObject({ type: 'chapter', 'container-title': 'Tides', publisher: 'Academic Press' })
  })
})
