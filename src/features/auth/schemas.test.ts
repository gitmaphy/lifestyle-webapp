import { describe, expect, it } from 'vitest'
import { newPasswordSchema, signInSchema, totpCodeSchema } from './schemas'

describe('signInSchema', () => {
  it('normalises the email', () => {
    const parsed = signInSchema.parse({ email: '  Member@Example.TEST ', password: 'x' })
    expect(parsed.email).toBe('member@example.test')
  })

  it('rejects an invalid email and an empty password', () => {
    const result = signInSchema.safeParse({ email: 'nope', password: '' })
    expect(result.success).toBe(false)
    expect(result.error?.issues.map((i) => i.path[0])).toEqual(['email', 'password'])
  })
})

describe('newPasswordSchema', () => {
  it('accepts a password that matches the server rules', () => {
    expect(
      newPasswordSchema.safeParse({ password: 'Courtside2026', confirm: 'Courtside2026' }).success,
    ).toBe(true)
  })

  it.each(['short1A', 'alllowercase123', 'ALLUPPERCASE123', 'NoDigitsHereAtAll'])(
    'rejects %s',
    (password) => {
      expect(newPasswordSchema.safeParse({ password, confirm: password }).success).toBe(false)
    },
  )

  it('reports a mismatch on the confirm field', () => {
    const result = newPasswordSchema.safeParse({
      password: 'Courtside2026',
      confirm: 'Courtside2027',
    })
    expect(result.error?.issues[0]?.path).toEqual(['confirm'])
  })
})

describe('totpCodeSchema', () => {
  it('accepts exactly six digits', () => {
    expect(totpCodeSchema.safeParse({ code: ' 123456 ' }).success).toBe(true)
    expect(totpCodeSchema.safeParse({ code: '12345' }).success).toBe(false)
    expect(totpCodeSchema.safeParse({ code: '12345a' }).success).toBe(false)
  })
})
