/**
 * A style is passed as itself, so a foundation carries the styles it imports and no other.
 */

import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, cleanup } from '@testing-library/react'
import React from 'react'
import { styles, getAvailableStyles } from '../src/styles/index.js'
import apa from '../src/styles/apa.js'
import { formatReference } from '../src/bibliography/formatters/index.js'
import { CitationProvider } from '../src/citations/CitationProvider.jsx'
import { CiteButton } from '../src/components/CiteButton.jsx'
import { AuthorList } from '../src/components/AuthorList.jsx'

const publication = { type: 'article', title: 'A study', authors: [{ name: 'John Smith' }], venue: { name: 'Journal' }, date: '2024' }

afterEach(() => cleanup())

describe('scholar’s styles', () => {
  it('are each a style with its name and label, and listed by name', () => {
    expect(Object.keys(styles)).toEqual(['apa', 'mla', 'chicago', 'ieee', 'harvard', 'vancouver'])
    for (const [name, style] of Object.entries(styles)) {
      expect(style.name).toBe(name)
      expect(typeof style.bibliography).toBe('function')
      expect(style.label).toBeTruthy()
    }
    expect(styles.apa).toBe(apa)
    expect(getAvailableStyles()[0]).toEqual({ id: 'apa', label: 'APA (7th ed.)', class: 'in-text' })
  })

  // What keeps the cost of a style with the foundation that imports it: nothing else imports one.
  it('are imported only by their own modules', () => {
    const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]))
    const src = path.join(import.meta.dirname, '../src')
    const importers = files(src).filter((f) => /@citestyle\/styles\//.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(src, f))
    expect(importers.sort()).toEqual(['apa', 'chicago', 'harvard', 'ieee', 'mla', 'vancouver'].map((name) => `styles/${name}.js`))
  })
})

describe('a style given by its name', () => {
  it('is refused by formatReference, which says where the style is', () => {
    expect(() => formatReference(publication, { style: 'apa' })).toThrow(
      "formatReference takes the style itself, not its name: import apa from '@uniweb/scholar/styles/apa', or take styles.apa from '@uniweb/scholar/styles'."
    )
    expect(() => formatReference(publication)).toThrow('formatReference takes the style to format in')
    expect(() => formatReference(publication, { style: 'nature' })).toThrow("not a name ('nature')")
  })

  it('is refused by CitationProvider and CiteButton', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(<CitationProvider references={[publication]} style="apa"><span /></CitationProvider>)).toThrow('CitationProvider takes the style itself')
    expect(() => render(<CiteButton publication={publication} styles={['apa', 'bibtex']} />)).toThrow('CiteButton takes the style itself')
    expect(() => render(<CiteButton publication={publication} />)).toThrow('CiteButton takes the styles it offers')
    vi.restoreAllMocks()
  })
})

describe('AuthorList', () => {
  it('writes names as a style does, by its name or the style itself', () => {
    const authors = [{ family: 'Smith', given: 'John' }, { family: 'Chen', given: 'Sarah' }]
    const byName = render(<AuthorList authors={authors} style="apa" />).container.textContent
    cleanup()
    expect(render(<AuthorList authors={authors} style={apa} />).container.textContent).toBe(byName)
    expect(byName).toContain('&')
  })

  it('takes a record’s authors as it holds them: names in either order, a group, and `{ name }`', () => {
    const shown = (authors) => {
      const { container, unmount } = render(<AuthorList authors={authors} style="apa" />)
      const { textContent } = container
      unmount()
      return textContent
    }
    expect(shown(['Yann LeCun', 'García Márquez, Gabriel', 'World Health Organization,'])).toBe('LeCun, Yann, Gabriel García Márquez, & World Health Organization')
    expect(shown([{ name: 'Ethan Miller' }, { name: 'Ana Costa' }])).toBe('Miller, Ethan & Ana Costa')
    expect(shown([{ literal: 'World Health Organization' }, { family: 'Smith', given: 'John' }])).toBe('World Health Organization & John Smith')
    expect(shown([{ name: ' ' }])).toBe('')
  })
})
