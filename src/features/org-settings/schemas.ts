import { z } from 'zod'

export const HEX = /^#[0-9a-fA-F]{6}$/

export const brandingSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: 'Enter your club’s name.' })
    .max(120, { error: 'Use 120 characters or fewer.' }),
  brandColor: z
    .string()
    .trim()
    .refine((v) => v === '' || HEX.test(v), { error: 'Use a colour code like #2563EB.' }),
})

function wholeNumber(min: number, max: number, unit: string) {
  return z.coerce
    .number({ error: `Enter a number of ${unit}.` })
    .int({ error: 'Use a whole number.' })
    .min(min, { error: `Use ${String(min)} ${unit} or more.` })
    .max(max, { error: `Use ${String(max)} ${unit} or fewer.` })
}

/** Ranges match the database checks in org_settings. */
export const bookingRulesSchema = z.object({
  advanceDays: wholeNumber(1, 365, 'days'),
  cancelCutoffHours: wholeNumber(0, 168, 'hours'),
  maxHoursPerDay: wholeNumber(1, 24, 'hours'),
  multiDayEnabled: z.boolean(),
  pendingHoldMinutes: wholeNumber(5, 60, 'minutes'),
})
