import { describe, it, expect } from 'vitest'
import { toCslJson, fromCslJson } from '../../src/bibliography/normalize.js'
import { formatReference } from '../../src/bibliography/formatters/index.js'
import apa from '../../src/styles/apa.js'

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
