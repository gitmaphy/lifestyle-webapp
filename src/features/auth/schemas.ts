import { z } from 'zod'
import { authCopy } from './copy'

const v = authCopy.validation

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: v.email }))

export const signInSchema = z.object({
  email,
  password: z.string().min(1, { error: v.passwordRequired }),
})
export type SignInValues = z.infer<typeof signInSchema>

export const forgotPasswordSchema = z.object({ email })
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>

/** Mirrors supabase/config.toml: min 10, lower + upper + digit. */
export const newPasswordSchema = z
  .object({
    password: z
      .string()
      .min(10, { error: v.passwordRules })
      .max(72, { error: v.passwordRules })
      .regex(/[a-z]/, { error: v.passwordRules })
      .regex(/[A-Z]/, { error: v.passwordRules })
      .regex(/[0-9]/, { error: v.passwordRules }),
    confirm: z.string(),
  })
  .refine((values) => values.password === values.confirm, {
    error: v.passwordMismatch,
    path: ['confirm'],
  })
export type NewPasswordValues = z.infer<typeof newPasswordSchema>

export const totpCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, { error: v.code }),
})
export type TotpCodeValues = z.infer<typeof totpCodeSchema>
