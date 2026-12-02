---
type: session-prompt
feature: auth-and-roles
session: "003"
milestone: M1
status: done
branch: feat/auth-and-roles-signin
depends-on: ["002"]
tags: [type/session-prompt, feature/auth-and-roles, status/done]
created: 2026-12-03
updated: 2026-12-03
---
# Session 003 — Sign-in, MFA for super admin, role routing and guards

**Feature:** [[auth-and-roles]] · **Milestone:** M1 · **Branch:** `feat/auth-and-roles-signin` · **Depends on:** [[session-002-tenancy-core-schema]]

## Prompt (paste into a new thread)
> Run **session 003 — Sign-in, MFA for super admin, role routing and guards** of the Lifestyle Club SaaS build, as written in `lifestyle-md/features/auth-and-roles/sessions/session-003-auth-and-routing.md`.
> Follow `CLAUDE.md` (skill pipeline §8, gatekeeper §9, brain §10, end-of-task report §11). Before coding, read `lifestyle-md/memory.md`, the latest `build-log.md` entries, open items in `issues.md`, `schema.md`, the feature note and this note, and check in the build log that the sessions it depends on are done.
> Create today's dated session note from `templates/tpl-session.md` and link it from this note. Ask before deciding anything listed under *Confirm before starting*.
> Work on branch `feat/auth-and-roles-signin`. Commit locally only. Never push or open a PR; finish with the PR title and description for Bryan.

## Goal
Users can sign in and land in the right area; super admin must use MFA; multi-company users get a picker.

## Scope
- Pages: `/login` (email + password), `/forgot-password`, `/reset-password`, `/mfa` (TOTP enrol + verify)
- No sign-up page (ADR-005: only super admin adds users)
- Auth provider + `useSession`; TanStack Query keyed by user
- Post-login redirect rules (CLAUDE.md §4.2): super_admin → `/admin`; staff roles in one org → `/app/:orgSlug`; member → `/c/:orgSlug`; several orgs → `/choose-company`
- Guards: `RequireAuth`, `RequireSuperAdmin` (+ AAL2), `RequireOrgRole(roles)`; org resolved from slug via `org_members` query, never trusted
- Suspended org → neutral unavailable page
- Sign-out clears query cache

## Out of scope
- Shell styling (004) — use plain layout for now
- Adding users (007)

## Schema / RLS
None expected. If needed, an RPC `my_orgs()` returning slug, name, role for the caller.
Company access rules always apply ([[decisions#ADR-005]], `CLAUDE.md` §2.7): only super admin adds users, `max_users` enforced in the DB, disabled features hidden in the UI and blocked by RLS.

## UI
Accessible forms (RHF + Zod), inline errors, generic auth errors (no user enumeration), disable submit while pending.

## Tests
- Unit: redirect-rule function for every role combination
- Component: login form validation, error, pending states
- E2E: super admin login → MFA → /admin; member → /c/:slug; staff in two orgs → picker; member cannot open /admin or another org's /app

## Skills
- `design:ux-copy`
- `code-review`
- `design:accessibility-review`
- `pre-push-gatekeeper`

## Done when
- All role redirects covered by E2E against the local stack with seeded test users (seed file, test-only passwords)
- Super admin cannot reach /admin without AAL2
- Gatekeeper passes; build-log, session note, feature note, [[issues]], [[memory]] and [[schema]] updated; status here set to `done`

## Confirm before starting
- MFA for owners too? ([[issues#ISS-002]] / CLAUDE.md §7.1)

## Runs
- [[2026-12-03-signin-and-routing]] — done, gatekeeper 9/9, commit `736cedd`

← [[session-002-tenancy-core-schema]] · [[session-plan]] · [[session-004-tokens-and-shells]] →
