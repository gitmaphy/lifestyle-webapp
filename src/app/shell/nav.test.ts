import { describe, expect, it } from 'vitest'
import { consoleNav } from './nav'

const names = new Map([
  ['gym', 'Gym'],
  ['tennis', 'Tennis'],
  ['pickleball', 'Pickleball'],
])
const featureName = (key: string) => names.get(key) ?? key

describe('consoleNav (ADR-005)', () => {
  it('shows only the features the super admin turned on', () => {
    const labels = consoleNav('/app/club-a', ['tennis'], featureName).map((i) => i.label)
    expect(labels).toContain('Tennis')
    expect(labels).not.toContain('Gym')
    expect(labels).not.toContain('Pickleball')
    expect(
      consoleNav('/app/club-a', ['tennis'], featureName).find((i) => i.label === 'Tennis')?.to,
    ).toBe('/app/club-a/facilities/tennis')
  })

  it('hides bookings and features when nothing is enabled', () => {
    const labels = consoleNav('/app/club-a', [], featureName).map((i) => i.label)
    expect(labels).toEqual(['Dashboard', 'Reports', 'Members', 'Settings'])
  })

  it('shows Reports only when the role may see them', () => {
    expect(
      consoleNav('/app/club-a', ['tennis'], featureName, false).map((i) => i.label),
    ).not.toContain('Reports')
  })

  it('adds gym check-in only when the gym is on', () => {
    expect(consoleNav('/app/club-a', ['tennis'], featureName).map((i) => i.label)).not.toContain(
      'Check-in',
    )
    expect(
      consoleNav('/app/club-a', ['gym'], featureName).find((i) => i.label === 'Check-in')?.to,
    ).toBe('/app/club-a/check-in')
  })
})
