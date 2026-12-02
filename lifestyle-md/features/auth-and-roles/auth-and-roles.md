---
type: feature
feature: auth-and-roles
area: [shared]
status: planned
milestone: M1
tags: [feature/auth-and-roles, status/planned]
created: 2026-12-02
updated: 2026-12-03
---
# auth-and-roles

## Goal
Supabase Auth, super_admin vs company roles, org membership, invites via Edge Functions, role-based redirects and guards.

## Scope
- [ ] Login / reset password / MFA for super_admin
- [ ] org_members with role per company
- [ ] User creation by super admin only (Edge Function, [[decisions#ADR-005]]); no self-signup
- [ ] Role redirect: /admin, /app/:orgSlug, /c/:orgSlug
- [ ] Company switcher for multi-company users
- [ ] RLS helper functions + pgTAP isolation tests

## Routes / screens
_TBD when planned._

## Tables / RPCs / RLS
See [[schema]].

## Acceptance criteria
_Define with `testing-strategy` before building._

## Open questions
- [[issues#ISS-002]]
- [[issues#ISS-007]]

## Sessions
### Planned session prompts
- [[session-003-auth-and-routing]]

### Work sessions
_none yet_

Back to [[Home]] · [[roadmap]]
