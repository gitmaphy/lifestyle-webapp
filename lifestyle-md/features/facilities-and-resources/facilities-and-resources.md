---
type: feature
feature: facilities-and-resources
area: [console]
status: in-progress
milestone: M2
tags: [feature/facilities-and-resources, status/in-progress]
created: 2026-12-02
updated: 2026-12-09
---
# facilities-and-resources

## Goal
Facilities per company (gym, tennis, pickleball, extensible via facility_types) and their resources (Court 1..N, studios).

## Scope
- [x] Facility types catalogue config (resource noun + details, ADR-013)
- [x] Facilities: add, edit, archive/restore
- [x] Courts: add, edit, archive/restore
- [x] Maintenance blocks (no overlaps; club time zone)

## Routes / screens
- `/app/:orgSlug/facilities/:facilityType` — facilities of a feature
- `/app/:orgSlug/facilities/:facilityType/:facilityId` — courts and upcoming blocks
- Same routes read-only in the support view

## Tables / RPCs / RLS
See [[schema]].

## Acceptance criteria
_Define with `testing-strategy` before building._

## Open questions
- none yet

## Sessions
### Planned session prompts
- [[session-009-facilities-and-courts]]

### Work sessions
- [[2026-12-09-facilities-and-courts]] (session 009, done)

Back to [[Home]] · [[roadmap]]
