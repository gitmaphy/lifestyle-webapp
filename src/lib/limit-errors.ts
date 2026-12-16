/**
 * Messages for the per-club limits the super admin sets (ADR-031). The database refuses the
 * write with one of these hints; the screens explain what to do next.
 */
export function limitReachedMessage(error: unknown): string | null {
  const hint: unknown =
    typeof error === 'object' && error !== null ? Reflect.get(error, 'hint') : undefined
  switch (hint) {
    case 'org_coach_limit_reached':
      return 'Your club has reached its coach limit. Pause a coach you no longer need, or ask the platform admin to raise the limit.'
    case 'org_court_limit_reached':
      return 'Your club has reached its limit of courts and areas. Archive one you no longer use, or ask the platform admin to raise the limit.'
    case 'org_lesson_type_limit_reached':
      return 'Your club has reached its lesson type limit. Turn off a lesson you no longer offer, or ask the platform admin to raise the limit.'
    default:
      return null
  }
}
