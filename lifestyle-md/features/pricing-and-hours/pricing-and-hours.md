---
type: feature
feature: pricing-and-hours
area: [console]
status: in-progress
milestone: M2
tags: [feature/pricing-and-hours, status/in-progress]
created: 2026-12-02
updated: 2026-12-09
---
# pricing-and-hours

## Goal
Operating hours and price rules per facility/resource (peak/off-peak, member vs non-member).

## Scope
- [x] Operating hours per facility/day
- [x] Slot length (30/60/90/120)
- [x] Price rules per hour, day-of-week, time range (court beats facility)
- [x] Member vs non-member price ([Confirm] [[issues#ISS-017]])
- [x] Server-side price function `quote_price`

## Routes / screens
- Facility page `/app/:orgSlug/facilities/:type/:id`: Opening hours and Prices cards
- Feature page shows the from-price

## Tables / RPCs / RLS
See [[schema]].

## Acceptance criteria
_Define with `testing-strategy` before building._

## Open questions
- none yet

## Sessions
### Planned session prompts
- [[session-010-hours-and-price-rules]]

### Work sessions
- [[2026-12-09-hours-and-prices]] (session 010, done)

Back to [[Home]] · [[roadmap]]
