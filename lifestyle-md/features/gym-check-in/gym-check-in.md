---
type: feature
feature: gym-check-in
area: [console]
status: done
milestone: M4
tags: [feature/gym-check-in, status/done]
created: 2026-12-02
updated: 2026-12-10
---
# gym-check-in

## Goal
Gym access and front-desk check-in against active memberships.

## Scope
- [x] Member lookup by name or email (QR later [Confirm])
- [x] Check-in validates active membership with the gym; punch card uses a visit; once a day
- [x] Check-in log + today count

## Routes / screens
- `/app/:orgSlug/check-in` (console, phone-first; support view read-only)

## Tables / RPCs / RLS
See [[schema]].

## Acceptance criteria
_Define with `testing-strategy` before building._

## Open questions
- none yet

## Sessions
### Planned session prompts
- [[session-020-front-desk-check-in]]

### Work sessions
- [[2026-12-10-front-desk-check-in]] (session 020)

Back to [[Home]] · [[roadmap]]
