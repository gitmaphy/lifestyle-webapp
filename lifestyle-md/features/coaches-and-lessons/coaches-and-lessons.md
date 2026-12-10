---
type: feature
feature: coaches-and-lessons
area: [console, member]
status: in-progress
milestone: M5
tags: [feature/coaches-and-lessons, status/in-progress]
created: 2026-12-02
updated: 2026-12-11
---
# coaches-and-lessons

## Goal
Coach profiles, availability and bookable lessons (Coaches tab).

## Scope
- [x] Coach profiles
- [x] Availability (weekly, club time)
- [x] Lesson types + prices (court included)
- [x] Book lesson (no coach double-booking, court in the same step)
- [ ] Coach name on My bookings / staff calendar; front desk books lessons; move a lesson

## Routes / screens
- Console `/app/:orgSlug/coaches` (owner/admin edit, staff read, coach: My lessons)
- Member `/c/:orgSlug/coaches` (Coaches tab)

## Tables / RPCs / RLS
See [[schema]].

## Acceptance criteria
_Define with `testing-strategy` before building._

## Open questions
- none yet

## Sessions
### Planned session prompts
- [[session-021-coaches-and-lessons]]

### Work sessions
- [[2026-12-11-coaches-and-lessons]] (session 021)

Back to [[Home]] · [[roadmap]]
