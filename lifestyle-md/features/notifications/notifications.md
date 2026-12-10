---
type: feature
feature: notifications
area: [shared]
status: in-progress
milestone: M3
tags: [feature/notifications, status/planned]
created: 2026-12-02
updated: 2026-12-03
---
# notifications

## Goal
In-app (and email/SMS once confirmed) notifications: booking confirmations, reminders, cancellations, membership expiry.

## Scope
- [x] In-app notifications table + bell (session 015)
- [x] Booking confirmation / cancellation / move / reminder (session 015)
- [ ] Provider [Confirm] — ISS-008
- [x] No PII in previews (ids only, [[decisions#ADR-019]])

## Routes / screens
_TBD when planned._

## Tables / RPCs / RLS
See [[schema]].

## Acceptance criteria
_Define with `testing-strategy` before building._

## Open questions
- [[issues#ISS-008]]
- [[issues#ISS-019]] reminder timing

## Sessions
### Planned session prompts
- [[session-015-in-app-notifications]]

### Work sessions
- [[2026-12-10-in-app-notifications]] (session 015, done)

Back to [[Home]] · [[roadmap]]
