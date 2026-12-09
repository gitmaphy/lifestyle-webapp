import { z } from 'zod'

export const facilitySchema = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(80, 'Use 80 characters or fewer.'),
  location: z.string().trim().max(160, 'Use 160 characters or fewer.'),
})

export const resourceNameSchema = z
  .string()
  .trim()
  .min(1, 'Enter a name.')
  .max(60, 'Use 60 characters or fewer.')

export const blockSchema = z.object({
  resourceId: z.string().min(1, 'Choose a court.'),
  date: z.string().min(1, 'Choose a start date.'),
  startTime: z.string().min(1, 'Choose a start time.'),
  endDate: z.string().min(1, 'Choose an end date.'),
  endTime: z.string().min(1, 'Choose an end time.'),
  reason: z
    .string()
    .trim()
    .min(1, 'Say why, for example “Resurfacing”.')
    .max(120, 'Use 120 characters or fewer.'),
})
