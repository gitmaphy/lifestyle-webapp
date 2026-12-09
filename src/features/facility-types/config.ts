import { z } from 'zod'

/**
 * What a facility type's resources are called and which details they have (ADR-013). Stored in
 * facility_types.config and checked by the database too, so a new type (Badminton, Padel) is a
 * catalogue row, not code.
 */
const attributeSchema = z.discriminatedUnion('type', [
  z.object({
    key: z.string(),
    label: z.string(),
    type: z.literal('select'),
    options: z.array(z.string()).min(1),
  }),
  z.object({ key: z.string(), label: z.string(), type: z.literal('boolean') }),
])

export const facilityTypeConfigSchema = z.object({
  resource: z.object({ singular: z.string(), plural: z.string() }),
  attributes: z.array(attributeSchema).default([]),
})

export type FacilityTypeConfig = z.infer<typeof facilityTypeConfigSchema>
export type ResourceAttribute = FacilityTypeConfig['attributes'][number]
export type ResourceAttributes = Record<string, string | boolean>

export const GENERIC_CONFIG: FacilityTypeConfig = {
  resource: { singular: 'Space', plural: 'Spaces' },
  attributes: [],
}

/** Parses a stored config; anything unexpected falls back to the generic one. */
export function parseFacilityTypeConfig(raw: unknown): FacilityTypeConfig {
  const result = facilityTypeConfigSchema.safeParse(raw)
  return result.success ? result.data : GENERIC_CONFIG
}

/** Keeps only attributes the type defines, with allowed values (mirrors the DB check). */
export function cleanAttributes(
  config: FacilityTypeConfig,
  raw: Readonly<Record<string, unknown>>,
): ResourceAttributes {
  const clean: ResourceAttributes = {}
  for (const attribute of config.attributes) {
    const value = Object.entries(raw).find(([key]) => key === attribute.key)?.[1]
    switch (attribute.type) {
      case 'boolean':
        if (typeof value === 'boolean') clean[attribute.key] = value
        break
      case 'select':
        if (typeof value === 'string' && attribute.options.includes(value))
          clean[attribute.key] = value
        break
    }
  }
  return clean
}

/** Short summary of a resource's details, e.g. "Sport tiles · Indoor". */
export function describeAttributes(
  config: FacilityTypeConfig,
  attributes: Readonly<Record<string, unknown>>,
): string {
  const clean = cleanAttributes(config, attributes)
  const parts: string[] = []
  for (const attribute of config.attributes) {
    const value = Object.entries(clean).find(([key]) => key === attribute.key)?.[1]
    if (value === undefined) continue
    switch (attribute.type) {
      case 'boolean':
        parts.push(value === true ? attribute.label : `Not ${attribute.label.toLowerCase()}`)
        break
      case 'select':
        parts.push(String(value))
        break
    }
  }
  return parts.join(' · ')
}
