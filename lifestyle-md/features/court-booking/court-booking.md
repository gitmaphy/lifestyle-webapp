---
type: feature
feature: court-booking
area: [member, console]
status: in-progress
milestone: M3
tags: [feature/court-booking, status/in-progress]
created: 2026-12-02
updated: 2026-12-09
---
# court-booking

## Goal
Member court booking matching the reference layout, with multi-day reservations and database-enforced no double-booking; staff calendar variant.

## Scope
- [~] Tabs: Book done; Coaches, Open Plays, Feed later
- [x] Multi-day banner
- [x] Date header with Today pill, prev / picker / next
- [x] Court-type switch with 'from ₱/hr'
- [x] Time × court grid grouped Early Morning / Morning / Afternoon / Evening
- [x] Cell states: available, selected, booked, blocked, past
- [ ] Sticky summary bar → review → confirm/pay
- [x] create_booking_group RPC + exclusion constraint (session 011)
- [~] Realtime availability (refresh every minute for now)
- [~] Cancel within rules (RPC done in 011; UI in 013)
- [ ] Staff calendar variant (walk-ins, blocks)

## Reference layout
![[court-booking-reference.png|420]]
Full UI spec: `CLAUDE.md` §6.2. Booking rules: §5.2 and [[decisions#ADR-002]].

## Routes / screens
- `/c/:orgSlug/book?type=&date=` member Book tab (session 012)

## Tables / RPCs / RLS
See [[schema]].

## Acceptance criteria
_Define with `testing-strategy` before building._

## Open questions
- [[issues#ISS-004]]

## Sessions
### Planned session prompts
- [[session-011-booking-engine]]
- [[session-012-member-booking-grid]]
- [[session-013-checkout-and-my-bookings]]
- [[session-014-staff-calendar]]
### Work sessions
- [[2026-12-09-booking-engine]] (session 011, done)
- [[2026-12-09-member-booking-grid]] (session 012, done)

### Work sessions
_none yet_

Back to [[Home]] · [[roadmap]]
