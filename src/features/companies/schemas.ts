import { z } from 'zod'

/** Mirrors the organizations.slug CHECK constraint: 3–48 chars, lowercase, digits, hyphens. */
export const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$/

export const MAX_USERS_LIMIT = 100_000

/** Empty (no limit) or a whole number from 1 to 100,000. */
const limitField = z
  .string()
  .trim()
  .refine(
    (v) => v === '' || (/^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= MAX_USERS_LIMIT),
    'Enter a whole number from 1 to 100,000, or leave it empty for no limit.',
  )

/** Company create/edit form. Mirrors the checks in admin_upsert_company and the table. */
export const companyFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter the company name.')
    .max(120, 'Use 120 characters or fewer.'),
  slug: z
    .string()
    .trim()
    .regex(
      SLUG_PATTERN,
      'Use 3 to 48 lowercase letters, numbers or hyphens. Start and end with a letter or number.',
    ),
  timezone: z.string().min(1, 'Choose a time zone.'),
  maxUsers: limitField,
  maxCoaches: limitField,
  maxCourts: limitField,
  maxLessonTypes: limitField,
  features: z.array(z.string()),
})

export type CompanyFormValues = z.infer<typeof companyFormSchema>

/** Empty or a number: empty means no limit (ISS-009 default). Used for every limit. */
export function parseMaxUsers(value: string): number | null {
  const trimmed = value.trim()
  return trimmed === '' ? null : Number(trimmed)
}

/** Suggests a web address from the company name ("Club A Makati" → "club-a-makati"). */
export function slugify(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '')
}
