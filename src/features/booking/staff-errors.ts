/**
 * Words for a staff booking error. The database names the slot by position ("Slot 1 …"); a
 * staff action is always one slot, so it becomes "This time …".
 */
export function staffBookingErrorText(error: unknown): string {
  const message: unknown =
    typeof error === 'object' && error !== null ? Reflect.get(error, 'message') : undefined
  const hint: unknown =
    typeof error === 'object' && error !== null ? Reflect.get(error, 'hint') : undefined
  if (typeof message !== 'string' || typeof hint !== 'string' || hint === '') {
    return 'We couldn’t save this. Nothing changed. Please try again.'
  }
  return `${message.replace(/^Slot 1:\s*/, '').replace(/^Slot 1\b/, 'This time')} Nothing changed.`
}
