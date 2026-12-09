import { describe, expect, it } from 'vitest'
import {
  cleanAttributes,
  describeAttributes,
  GENERIC_CONFIG,
  parseFacilityTypeConfig,
  type FacilityTypeConfig,
} from './config'

const pickleball: FacilityTypeConfig = {
  resource: { singular: 'Court', plural: 'Courts' },
  attributes: [
    { key: 'surface', label: 'Surface', type: 'select', options: ['Concrete', 'Sport tiles'] },
    { key: 'indoor', label: 'Indoor', type: 'boolean' },
  ],
}

describe('facility type config', () => {
  it('parses a stored config and falls back for anything else', () => {
    expect(parseFacilityTypeConfig(pickleball)).toEqual(pickleball)
    expect(parseFacilityTypeConfig({ resource: { singular: 'Lane', plural: 'Lanes' } })).toEqual({
      resource: { singular: 'Lane', plural: 'Lanes' },
      attributes: [],
    })
    expect(parseFacilityTypeConfig({})).toEqual(GENERIC_CONFIG)
    expect(parseFacilityTypeConfig(null)).toEqual(GENERIC_CONFIG)
  })

  it('keeps only defined attributes with allowed values', () => {
    expect(cleanAttributes(pickleball, { surface: 'Lava', indoor: true, colour: 'red' })).toEqual({
      indoor: true,
    })
    expect(cleanAttributes(pickleball, { surface: 'Concrete', indoor: 'yes' })).toEqual({
      surface: 'Concrete',
    })
  })

  it('describes attributes in definition order', () => {
    expect(describeAttributes(pickleball, { indoor: true, surface: 'Sport tiles' })).toBe(
      'Sport tiles · Indoor',
    )
    expect(describeAttributes(pickleball, { indoor: false })).toBe('Not indoor')
    expect(describeAttributes(pickleball, {})).toBe('')
  })
})
