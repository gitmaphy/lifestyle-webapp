import { describe, expect, it } from 'vitest'
import { linkify, paragraphs } from './text'

describe('feed text', () => {
  it('keeps markup as plain text (no script can run)', () => {
    const segments = linkify('<script>alert(1)</script> <img src=x onerror=alert(1)>')
    expect(segments).toEqual([
      { kind: 'text', text: '<script>alert(1)</script> <img src=x onerror=alert(1)>' },
    ])
  })
  it('links only web addresses', () => {
    expect(linkify('Book at https://club.example/book.')).toEqual([
      { kind: 'text', text: 'Book at ' },
      { kind: 'link', text: 'https://club.example/book', href: 'https://club.example/book' },
      { kind: 'text', text: '.' },
    ])
    expect(linkify('javascript:alert(1) data:text/html,x')).toEqual([
      { kind: 'text', text: 'javascript:alert(1) data:text/html,x' },
    ])
    expect(linkify('see www.club.example')[1]).toEqual({
      kind: 'link',
      text: 'www.club.example',
      href: 'https://www.club.example/',
    })
  })
  it('splits paragraphs on blank lines', () => {
    expect(paragraphs('One\nline two\n\n\nTwo\r\n')).toEqual([
      ['One', 'line two'],
      ['Two', ''],
    ])
  })
})
