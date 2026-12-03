/**
 * Auth copy in one place so wording stays consistent (ux-copy review, session 003).
 * Errors never say whether an email has an account (no account enumeration).
 */
export const authCopy = {
  signIn: {
    title: 'Sign in',
    description: 'Use the email and password your club set up for you.',
    submit: 'Sign in',
    pending: 'Signing in…',
    forgot: 'Forgot your password?',
    error: 'That email and password don’t match. Check them and try again.',
    noAccount: 'Don’t have an account? Ask your club to add you.',
  },
  forgot: {
    title: 'Reset your password',
    description: 'Enter your email and we’ll send you a link to set a new password.',
    submit: 'Send reset link',
    pending: 'Sending…',
    sent: 'If that email belongs to an account, a reset link is on its way. Check your inbox.',
    back: 'Back to sign in',
  },
  reset: {
    title: 'Set a new password',
    description:
      'Choose a password with at least 10 characters, including upper and lower case letters and a number.',
    submit: 'Save new password',
    pending: 'Saving…',
    done: 'Your password has been changed.',
    expired: 'This reset link has expired or was already used. Request a new one.',
    error: 'We couldn’t save your password. Try again.',
    needsMfa:
      'Your account uses two-step sign-in. Enter your sign-in code first, then set your new password.',
    needsMfaAction: 'Enter sign-in code',
  },
  mfa: {
    enrolTitle: 'Set up two-step sign-in',
    enrolDescription:
      'Super admin accounts need a second step. Scan this code with an authenticator app, then enter the 6-digit code it shows.',
    secretLabel: 'Can’t scan? Enter this key in your app instead:',
    verifyTitle: 'Enter your sign-in code',
    verifyDescription: 'Open your authenticator app and enter the 6-digit code for Lifestyle Club.',
    codeLabel: '6-digit code',
    submit: 'Verify',
    pending: 'Verifying…',
    error: 'That code didn’t work. Codes change every 30 seconds, so enter the newest one.',
    loadError: 'We couldn’t start two-step sign-in. Try again.',
  },
  chooseCompany: {
    title: 'Choose a club',
    description: 'Your account belongs to more than one club.',
    console: 'Club console',
    member: 'Member app',
  },
  noAccess: {
    title: 'No club access yet',
    description:
      'Your account isn’t linked to an active club. Ask your club to add you, then sign in again.',
  },
  notMember: {
    title: 'You don’t have access to this club',
    description: 'This club isn’t linked to your account, or your access has ended.',
    back: 'Go to my clubs',
  },
  unavailable: {
    title: 'This club is temporarily unavailable',
    description: 'Please check back later. Your bookings and membership are safe.',
  },
  signOut: 'Sign out',
  signOutError: 'We couldn’t sign you out. Check your connection and try again.',
  loading: 'Loading…',
  loadError: 'Something went wrong while loading. Try again.',
  retry: 'Try again',
  fields: {
    email: 'Email',
    password: 'Password',
    newPassword: 'New password',
    confirmPassword: 'Confirm new password',
  },
  validation: {
    email: 'Enter a valid email address.',
    passwordRequired: 'Enter your password.',
    passwordRules: 'Use at least 10 characters, with upper and lower case letters and a number.',
    passwordMismatch: 'The passwords don’t match.',
    code: 'Enter the 6-digit code.',
  },
} as const
