---
type: feature
feature: company-settings
area: [console]
status: in-progress
milestone: M2
tags: [feature/company-settings, status/in-progress]
created: 2026-12-02
updated: 2026-12-09
---
# company-settings

## Goal
Company profile, branding, timezone, currency, booking rules, staff management.

## Scope
- [x] Branding (logo, primary colour) — session 008
- [x] Timezone + currency (read-only for clubs; [Confirm] [[issues#ISS-003]])
- [x] Booking rules (advance window, cut-off, max hours/day, multi-day on/off, hold) — defaults [Confirm] [[issues#ISS-004]]
- [x] Staff and roles (session 007) — read-only list with "users used / max"; adding users is super-admin only ([[decisions#ADR-005]])

## Routes / screens
- `/app/:orgSlug/settings` — Club details (name, colour, logo), Locale, Appearance
- `/app/:orgSlug/settings/booking` — Booking rules
- `/app/:orgSlug/settings/staff` — read-only team list

## Tables / RPCs / RLS
See [[schema]].

## Acceptance criteria
_Define with `testing-strategy` before building._

## Open questions
- [[issues#ISS-003]]

## Sessions
### Planned session prompts
- [[session-008-company-settings]]

### Work sessions
- [[2026-12-09-company-settings]] (session 008, done)

Back to [[Home]] · [[roadmap]]
