import { describe, expect, it } from 'vitest'
import { addUserErrorMessage, limitMessage, memberChangeErrorMessage } from './copy'

describe('company users copy', () => {
  it('names the limit when there is one', () => {
    expect(limitMessage(20)).toMatch(/^This company has reached its 20-user limit\./)
    expect(addUserErrorMessage('org_user_limit_reached', 20)).toBe(limitMessage(20))
  })

  it('maps database errors for role and status changes', () => {
    expect(memberChangeErrorMessage({ code: 'P0001', hint: 'org_user_limit_reached' }, 5)).toBe(
      limitMessage(5),
    )
    expect(memberChangeErrorMessage({ code: '42501' }, 5)).toMatch(/permission/)
    expect(memberChangeErrorMessage(new Error('x'), 5)).toMatch(/Couldn’t save/)
  })
})
