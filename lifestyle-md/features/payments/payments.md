---
type: feature
feature: payments
area: [shared]
status: in-progress
milestone: M4
tags: [feature/payments, status/in-progress]
created: 2026-12-02
updated: 2026-12-10
---
# payments

## Goal
Booking and membership payments, refunds, receipts. Provider [Confirm] — see ISS-001.

## Scope
- [x] v1 is pay at the club (session 018); online provider still open
- [ ] Checkout for booking group
- [ ] Webhook (verified, idempotent)
- [x] Refunds (owner/admin, reason, ≤ paid)
- [x] Pay-at-club: staff record payments (session 018)

## Routes / screens
- Console booking panel and member panel: Payment section
- `/c/:orgSlug/bookings`, `/c/:orgSlug/membership`: paid / to pay at the club

## Tables / RPCs / RLS
See [[schema]].

## Acceptance criteria
_Define with `testing-strategy` before building._

## Open questions
- [[issues#ISS-001]]

## Sessions
### Planned session prompts
- [[session-018-pay-at-club]]
- [[session-019-online-checkout]]

### Work sessions
- [[2026-12-10-pay-at-club]] (session 018)

Back to [[Home]] · [[roadmap]]
