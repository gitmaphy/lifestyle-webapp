import { describe, expect, it } from 'vitest'
import { companyFormSchema, parseMaxUsers, slugify, SLUG_PATTERN } from './schemas'

describe('slugify', () => {
  it('makes a valid web address from a name', () => {
    expect(slugify('Makati Tennis & Pickleball Club!')).toBe('makati-tennis-pickleball-club')
    expect(slugify('  Café Niño  ')).toBe('cafe-nino')
    expect(SLUG_PATTERN.test(slugify('A'.repeat(80) + ' club'))).toBe(true)
  })
})

describe('companyFormSchema', () => {
  const valid = {
    name: 'Club A',
    slug: 'club-a',
    timezone: 'Asia/Manila',
    maxUsers: '',
    maxCoaches: '',
    maxCourts: '',
    maxLessonTypes: '',
    features: [],
  }

  it('accepts an empty max users as no limit', () => {
    expect(companyFormSchema.safeParse(valid).success).toBe(true)
    expect(parseMaxUsers('')).toBeNull()
    expect(parseMaxUsers(' 25 ')).toBe(25)
  })

  it.each(['0', '-1', '2.5', 'ten', '100001'])('rejects max users %s', (maxUsers) => {
    expect(companyFormSchema.safeParse({ ...valid, maxUsers }).success).toBe(false)
  })

  it.each(['ab', '-club', 'club-', 'Club-A', 'club_a'])('rejects web address %s', (slug) => {
    expect(companyFormSchema.safeParse({ ...valid, slug }).success).toBe(false)
  })
})
