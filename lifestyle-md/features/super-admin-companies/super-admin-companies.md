---
type: feature
feature: super-admin-companies
area: [admin]
status: planned
milestone: M2
tags: [feature/super-admin-companies, status/planned]
created: 2026-12-02
updated: 2026-12-03
---
# super-admin-companies

## Goal
Super admin console to create, edit, suspend and archive companies, assign platform plan and enabled features, invite first owner.

## Scope
- [ ] Companies table (Studio grid)
- [ ] Create company + invite owner
- [ ] Enable features per company (disabled = hidden in UI + blocked by RLS, never deleted) — [[decisions#ADR-005]]
- [ ] Set max users per company (enforced by DB trigger)
- [ ] Add users to a company (super admin only; no owner invites, no self-signup)
- [ ] Suspend / reactivate (no data change)
- [ ] Read-only support view, audited
- [ ] Platform dashboard

## Routes / screens
_TBD when planned._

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
_none yet_

Back to [[Home]] · [[roadmap]]
