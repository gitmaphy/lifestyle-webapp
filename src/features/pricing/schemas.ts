import { z } from 'zod'
import { timeToMinutes } from '@/lib/slots'

/** Closing at 00:00 means midnight (end of the day). */
export function closingMinutes(time: string): number | null {
  const minutes = timeToMinutes(time)
  return minutes === 0 ? 1440 : minutes
}

/** Time inputs give "HH:mm"; midnight as a closing or end time is stored as 24:00. */
export function toDbEndTime(time: string): string {
  return time === '00:00' ? '24:00' : time
}

/** "24:00" from the database shows as 00:00 in a time input. */
export function toInputEndTime(time: string): string {
  return time === '24:00' ? '00:00' : time
}

const daySchema = z
  .object({ open: z.boolean(), openTime: z.string(), closeTime: z.string() })
  .superRefine((day, ctx) => {
    if (!day.open) return
    const open = timeToMinutes(day.openTime)
    const close = closingMinutes(day.closeTime)
    if (open === null)
      ctx.addIssue({ code: 'custom', path: ['openTime'], message: 'Enter an opening time.' })
    if (close === null)
      ctx.addIssue({ code: 'custom', path: ['closeTime'], message: 'Enter a closing time.' })
    else if (open !== null && close <= open)
      ctx.addIssue({
        code: 'custom',
        path: ['closeTime'],
        message: 'Closing must be after opening.',
      })
  })

export const SLOT_LENGTHS = [30, 60, 90, 120] as const

export const hoursSchema = z.object({
  slotMinutes: z.coerce.number().pipe(z.union(SLOT_LENGTHS.map((n) => z.literal(n)))),
  days: z.array(daySchema).length(7),
})

export const priceRuleSchema = z
  .object({
    weekdays: z.array(z.coerce.number().int().min(1).max(7)).min(1, 'Choose at least one day.'),
    startTime: z.string().min(1, 'Enter a start time.'),
    endTime: z.string().min(1, 'Enter an end time.'),
    resourceId: z.string(),
    audience: z.enum(['member', 'non_member']),
    price: z
      .string()
      .trim()
      .refine(
        (v) => /^\d{1,10}$/.test(v) || /^\d{1,10}\.\d{1,2}$/.test(v),
        'Enter an amount like 265 or 265.50.',
      ),
    label: z.string().trim().max(40, 'Use 40 characters or fewer.'),
  })
  .superRefine((rule, ctx) => {
    const start = timeToMinutes(rule.startTime)
    const end = closingMinutes(rule.endTime)
    if (start !== null && end !== null && end <= start)
      ctx.addIssue({
        code: 'custom',
        path: ['endTime'],
        message: 'The end must be after the start.',
      })
  })
