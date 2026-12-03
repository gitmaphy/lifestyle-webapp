---
type: session
feature: "[[auth-and-roles]]"
date: 2026-12-03
status: done
tags: [type/session, feature/auth-and-roles, area/shared]
---
# 2026-12-03 — Sign-in, MFA and role routing (session 003)

**Feature:** [[auth-and-roles]] · **Prompt:** [[session-003-auth-and-routing]] · **Branch:** `feat/auth-and-roles-signin` (built on `feat/platform-foundation-tenancy`)

## Goal
- Users sign in and land in the right area; the super admin must use MFA; multi-club users get a picker.

## Done
- Screens: `/login`, `/forgot-password`, `/reset-password`, `/mfa` (TOTP set-up with QR + key, or code entry), `/choose-company`, `/no-access`, not-a-member and club-unavailable pages. No sign-up anywhere ([[decisions#ADR-005]]).
- `AuthProvider` + `auth-context` (session state, sign-out reason), TanStack Query hooks, `features/auth/api.ts` as the only place that calls Supabase Auth.
- Guards: `RequireAuth`, `RequireSuperAdmin` (platform admin **and** aal2), `RequireOrgArea` (company from `my_orgs()`, never the URL). Members opening `/app/:slug` are moved to `/c/:slug`.
- Routing rules in `routing.ts` (`resolveHomePath`, `safeNextPath`); deep links survive sign-in and the MFA step; only same-site paths accepted.
- Sign-out is per device (`scope: 'local'`), clears all cached queries, and does not remember the last page for the next person.
- Password reset: accounts with MFA enter a code first (Supabase needs aal2 to change the password).
- Seed (`supabase/seed.sql`): local test accounts and clubs (see the file header). Email sign-in stays on; sign-ups stay off.
- Copy in `features/auth/copy.ts` (ux-copy): generic errors, no account enumeration.

## Tests
- Unit: redirect rules for every role, safe deep links, password/email/code schemas.
- Component: guards, role routing, suspended club, MFA gating, reset with MFA, sign-out (success and failure), login validation and generic failure.
- E2E (desktop + mobile, axe): wrong password, member/owner/multi-club/no-club/suspended flows, member blocked from console and admin, deep link kept, super admin MFA set-up with a real TOTP code.
- pgTAP fixtures renamed `pgtap-*` so they don't clash with the seed.

## Decisions
- MFA set-up is offered only to super admins for now (owners: [Confirm] in CLAUDE.md §7.1).
- `[auth.email] enable_signup` must stay `true` (false disables email sign-in); `[auth] enable_signup = false` blocks sign-ups.

## Problems / issues
- React 18 does not pass `ref` to function components, so `FormField` uses `forwardRef` (react-hook-form needs it).
- Focus is not moved to the page heading on route change yet: fix in the session 004 shells.

## Gatekeeper
- 9/9 pass (format, typecheck, lint, 68 unit/component, build, audit, secret scan, pgTAP 56, Playwright 24).
- code-review: 10 fixed (second TOTP enrolment after verify, guard reset on token refresh, reset for MFA users, swallowed network errors on forgot-password, silent sign-out failure, global sign-out, /mfa open to non-admins, deep link leaking to the next user, deep link lost through MFA, E2E depending on a global setup).
- accessibility-review: 2 fixed (standalone links now 44px targets, password rules linked to the field as a hint).

## Commits
- `736cedd` feat(auth-and-roles): sign-in, MFA for super admin and role routing (session 003)

## Next step
- [[session-004-tokens-and-shells]] (theme tokens, console and member shells, focus on route change).
