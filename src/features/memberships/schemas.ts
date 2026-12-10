import { z } from 'zod'

/** Plan form. Numbers are typed as text in inputs and checked here and again in the database. */
export const planSchema = z
  .object({
    name: z.string().trim().min(1, 'Enter a name.').max(80, 'Use 80 characters or fewer.'),
    kind: z.enum(['monthly', 'annual', 'day_pass', 'punch_card']),
    price: z
      .string()
      .trim()
      .refine(
        (v) => /^\d{1,10}$/.test(v) || /^\d{1,10}\.\d{1,2}$/.test(v),
        'Enter a price like 1500 or 1500.50.',
      ),
    visits: z.string().trim(),
    validDays: z.string().trim(),
    description: z.string().trim().max(300, 'Use 300 characters or fewer.'),
    sports: z
      .array(
        z.object({ facilityType: z.string(), included: z.boolean(), freeHours: z.string().trim() }),
      )
      .refine((list) => list.some((s) => s.included), 'Choose at least one sport.'),
  })
  .superRefine((v, ctx) => {
    if (v.kind === 'punch_card') {
      const visits = Number(v.visits)
      if (!Number.isInteger(visits) || visits < 1 || visits > 1000)
        ctx.addIssue({ code: 'custom', path: ['visits'], message: 'Enter 1 to 1,000 visits.' })
      const days = Number(v.validDays)
      if (!Number.isInteger(days) || days < 1 || days > 730)
        ctx.addIssue({ code: 'custom', path: ['validDays'], message: 'Enter 1 to 730 days.' })
    }
    v.sports.forEach((s, i) => {
      if (!s.included) return
      const hours = s.freeHours === '' ? 0 : Number(s.freeHours)
      if (
        !Number.isFinite(hours) ||
        hours < 0 ||
        hours > 744 ||
        Math.round(hours * 10) !== hours * 10
      )
        ctx.addIssue({
          code: 'custom',
          path: ['sports', i, 'freeHours'],
          message: 'Enter 0 to 744 hours (one decimal at most).',
        })
    })
  })

export type PlanFormValues = z.input<typeof planSchema>
