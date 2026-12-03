/** Query keys for signed-in user state. Everything under `auth` is refreshed after sign-in/MFA. */
export const authKeys = {
  all: ['auth'] as const,
  myOrgs: (userId: string) => ['auth', 'my-orgs', userId] as const,
  platformAdmin: (userId: string) => ['auth', 'platform-admin', userId] as const,
  aal: (userId: string) => ['auth', 'aal', userId] as const,
  totpFactor: (userId: string) => ['auth', 'totp-factor', userId] as const,
}

/**
 * Deliberately outside `authKeys.all`: refreshing it would start a second TOTP enrolment.
 * It runs once per visit to the set-up screen.
 */
export const mfaEnrolmentKey = (userId: string) => ['mfa-enrolment', userId] as const
