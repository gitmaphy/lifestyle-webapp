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
- [x] Add users to a company (super admin only; no owner invites, no self-signup) — session 007
- [x] Suspend / reactivate / archive (no data change)
- [x] Read-only support view, audited — session 007
- [ ] Platform dashboard

## Routes / screens
- `/admin/companies` — table, search, `?status=` filter, create/edit side panel, danger zone (session 006)
- `/admin/companies/:id/users` — usage, add person, role, remove/restore access (session 007)
- `/admin/companies/:id/support/*` — club console read-only, logged (session 007)
- `/app/:orgSlug/settings/staff` — read-only team list + usage (session 007)
- `/app/:orgSlug/facilities/:facilityType` — per-feature console entry (placeholder until session 009)

## Tables / RPCs / RLS
See [[schema]].

## Acceptance criteria
_Define with `testing-strategy` before building._

## Open questions
- [[issues#ISS-005]]
- [[issues#ISS-009]] · [[issues#ISS-015]] · [[issues#ISS-016]]

## Sessions
### Planned session prompts
- [[session-006-companies-console]]
- [[session-007-company-users-and-support]]

### Work sessions
- [[2026-12-09-companies-console]] (session 006, done)
- [[2026-12-09-company-users-and-support]] (session 007, done)

Back to [[Home]] · [[roadmap]]

## Session 027 — Platform subscriptions (done 2026-12-11)
- Route `/admin/subscriptions`; tables `platform_plans`, `platform_payments`, `platform_billing_settings`; console banner for owners/admins. See [[2026-12-11-platform-subscriptions]] and [[decisions#ADR-030]].
- Quick member/staff links per company on `/admin/companies`.

## Club user management and limits (done 2026-12-11)
- Owners/admins add people, change roles and remove access on `/app/:orgSlug/settings/staff` (never owners or themselves); super admin sets max coaches, courts and areas, lesson types in the company editor. See [[2026-12-11-club-user-management]] and [[decisions#ADR-031]].
