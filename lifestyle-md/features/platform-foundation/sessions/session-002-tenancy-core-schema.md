---
type: session-prompt
feature: platform-foundation
session: "002"
milestone: M1
status: done
branch: feat/platform-foundation-tenancy
depends-on: ["001"]
tags: [type/session-prompt, feature/platform-foundation, status/done]
created: 2026-12-03
updated: 2026-12-03
---
# Session 002 — Tenancy core schema, RLS helpers and company access rules

**Feature:** [[platform-foundation]] · **Milestone:** M1 · **Branch:** `feat/platform-foundation-tenancy` · **Depends on:** [[session-001-repo-scaffold]]

## Prompt (paste into a new thread)
> Run **session 002 — Tenancy core schema, RLS helpers and company access rules** of the Lifestyle Club SaaS build, as written in `lifestyle-md/features/platform-foundation/sessions/session-002-tenancy-core-schema.md`.
> Follow `CLAUDE.md` (skill pipeline §8, gatekeeper §9, brain §10, end-of-task report §11). Before coding, read `lifestyle-md/memory.md`, the latest `build-log.md` entries, open items in `issues.md`, `schema.md`, the feature note and this note, and check in the build log that the sessions it depends on are done.
> Create today's dated session note from `templates/tpl-session.md` and link it from this note. Ask before deciding anything listed under *Confirm before starting*.
> Work on branch `feat/platform-foundation-tenancy`. Commit locally only. Never push or open a PR; finish with the PR title and description for Bryan.

## Goal
The multi-tenant spine: platform admins, organizations, members, facility types and per-company features, with RLS helpers and the ADR-005 rules enforced in the database.

## Scope
- Tables: `profiles`, `platform_admins`, `organizations` (slug unique, name, status, paid_until, timezone, currency, `max_users`), `org_members` (org_id, user_id, role, status), `facility_types` (key, name, config jsonb), `org_features` (org_id, facility_type, enabled)
- Seed `facility_types`: gym, tennis, pickleball
- Helpers (security definer, `set search_path = ''`): `is_super_admin()`, `org_role()`, `is_org_member()`, `has_org_role()`, `org_is_active()`, `org_feature_enabled()`
- RLS default deny on every table; `org_members` and `org_features` writable by super_admin only; `organizations.status/paid_until/max_users` writable by super_admin only
- Trigger `enforce_org_user_limit` on `org_members` insert/update-to-active: lock org row, count active members, reject over `max_users`
- Trigger: profile row on auth user creation
- `supabase gen types` → `src/lib/database.types.ts`; typed client

## Out of scope
- Auth screens (003)
- Super admin UI (006–007)

## Schema / RLS
All of the above as migrations `0002_…`. Update [[schema]] fully (tables, helpers, RLS matrix, triggers). Role enum: owner, admin, staff, coach, member ([[issues#ISS-002]] — build the list, keep it an enum so it can change).
Company access rules always apply ([[decisions#ADR-005]], `CLAUDE.md` §2.7): only super admin adds users, `max_users` enforced in the DB, disabled features hidden in the UI and blocked by RLS.

## UI
None.

## Tests
- pgTAP: Company A owner/staff cannot read or write Company B rows
- pgTAP: owner cannot insert `org_members`; super_admin can
- pgTAP: (N+1)th active user rejected; deactivating one frees a seat; lowering the limit never deletes users
- pgTAP: two concurrent inserts at the limit → exactly one succeeds (use `dblink` or two-transaction test pattern)
- pgTAP: company user cannot toggle `org_features` or change `max_users`/`status`
- pgTAP: suspended org blocks writes via `org_is_active`
- Unit: none (no TS logic beyond types)

## Skills
- `engineering:architecture` (ADR check vs ADR-001/005)
- `engineering:testing-strategy`
- `code-review`
- `pre-push-gatekeeper`

## Done when
- All pgTAP tests pass on the local stack
- Types regenerated and committed
- [[schema]] and [[decisions]] current
- Gatekeeper passes; build-log, session note, feature note, [[issues]], [[memory]] and [[schema]] updated; status here set to `done`

## Confirm before starting
- [[issues#ISS-009]] (members count toward the limit? null = unlimited?) — build the defaults and note them if unanswered
- [[issues#ISS-002]] role list

## Runs
- [[2026-12-03-tenancy-core-schema]] — done, gatekeeper 9/9, commit `820ad64`

← [[session-001-repo-scaffold]] · [[session-plan]] · [[session-003-auth-and-routing]] →
