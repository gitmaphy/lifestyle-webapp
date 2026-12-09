---
type: feature
feature: super-admin-companies
area: [admin]
status: in-progress
milestone: M2
tags: [feature/super-admin-companies, status/in-progress]
created: 2026-12-02
updated: 2026-12-09
---
# super-admin-companies

## Goal
Super admin console to create, edit, suspend and archive companies, assign platform plan and enabled features, invite first owner.

## Scope
- [x] Companies table (Studio grid)
- [x] Create company (adding the owner comes with users, session 007)
- [x] Enable features per company (disabled = hidden in UI + blocked by RLS, never deleted) — [[decisions#ADR-005]]
- [x] Set max users per company (enforced by DB trigger)
- [ ] Add users to a company (super admin only; no owner invites, no self-signup)
- [x] Suspend / reactivate / archive (no data change)
- [ ] Read-only support view, audited
- [ ] Platform dashboard

## Routes / screens
- `/admin/companies` — table, search, `?status=` filter, create/edit side panel, danger zone (session 006)
- `/app/:orgSlug/facilities/:facilityType` — per-feature console entry (placeholder until session 009)

## Tables / RPCs / RLS
See [[schema]].

## Acceptance criteria
_Define with `testing-strategy` before building._

## Open questions
- [[issues#ISS-005]]

## Sessions
### Planned session prompts
- [[session-006-companies-console]]
- [[session-007-company-users-and-support]]

### Work sessions
- [[2026-12-09-companies-console]] (session 006, done)

Back to [[Home]] · [[roadmap]]
