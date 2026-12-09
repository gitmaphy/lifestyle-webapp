import { describe, expect, it } from 'vitest'
import { logoProblemMessage, sniffImageKind } from './logo'

const bytes = (...values: number[]) => new Uint8Array(values)
const text = (s: string) => Array.from(s, (c) => c.charCodeAt(0))

describe('sniffImageKind', () => {
  it('recognises PNG, JPEG and WebP by their first bytes', () => {
    expect(sniffImageKind(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a))).toBe('png')
    expect(sniffImageKind(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe('jpeg')
    expect(sniffImageKind(bytes(...text('RIFF'), 0, 0, 0, 0, ...text('WEBP')))).toBe('webp')
  })

  it('refuses SVG, HTML and other files even if they are named .png', () => {
    expect(sniffImageKind(bytes(...text('<svg xmlns=')))).toBeNull()
    expect(sniffImageKind(bytes(...text('<!DOCTYPE html>')))).toBeNull()
    expect(sniffImageKind(bytes(...text('GIF89a')))).toBeNull()
    expect(sniffImageKind(bytes())).toBeNull()
  })

  it('explains each problem', () => {
    expect(logoProblemMessage('not_an_image')).toBe('Use a PNG, JPEG or WebP image.')
  })
})
