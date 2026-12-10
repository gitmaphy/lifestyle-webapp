---
type: feature
feature: classes-and-open-plays
area: [console, member]
status: in-progress
milestone: M5
tags: [feature/classes-and-open-plays, status/in-progress]
created: 2026-12-02
updated: 2026-12-11
---
# classes-and-open-plays

## Goal
Scheduled sessions with capacity: gym classes, tennis clinics, pickleball open play; waitlists (Open Plays tab).

## Scope
- [x] Schedule (weekly repeat) and cancel, with capacity and optional court hold
- [x] Join / leave (cut-off)
- [x] Waitlist auto-promote + notification
- [x] Attendees list for staff
- [ ] Record session payments ([[issues#ISS-021]]); show sessions in My bookings; edit a session

## Routes / screens
- Console `/app/:orgSlug/sessions` (Classes & open plays)
- Member `/c/:orgSlug/open-plays` (Open plays tab)

## Tables / RPCs / RLS
See [[schema]].

## Acceptance criteria
_Define with `testing-strategy` before building._

## Open questions
- Six defaults waiting for Bryan's OK (see [[2026-12-11-classes-and-waitlists]])

## Sessions
### Planned session prompts
- [[session-022-sessions-and-waitlists]]

### Work sessions
- [[2026-12-11-classes-and-waitlists]] (session 022)

Back to [[Home]] · [[roadmap]]
