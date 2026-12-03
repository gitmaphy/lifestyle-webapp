---
type: feature
feature: auth-and-roles
area: [shared]
status: in-progress
milestone: M1
tags: [feature/auth-and-roles, status/in-progress]
created: 2026-12-02
updated: 2026-12-03
---
# auth-and-roles

## Goal
Supabase Auth, super_admin vs company roles, org membership, invites via Edge Functions, role-based redirects and guards.

## Scope
- [x] Login / reset password / MFA for super_admin
- [x] org_members with role per company
- [ ] User creation by super admin only (Edge Function, [[decisions#ADR-005]]); no self-signup
- [x] Role redirect: /admin, /app/:orgSlug, /c/:orgSlug
- [x] Company picker for multi-company users (switcher in the shell: session 004)
- [x] RLS helper functions + pgTAP isolation tests (session 002)

## Routes / screens
- `/login`, `/forgot-password`, `/reset-password`, `/mfa`, `/start`, `/choose-company`, `/no-access`; guards on `/admin/*`, `/app/:orgSlug/*`, `/c/:orgSlug/*`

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
- [[2026-12-03-signin-and-routing]] (session 003)

Back to [[Home]] · [[roadmap]]
