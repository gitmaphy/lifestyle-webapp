---
type: session
feature: "[[platform-foundation]]"
date: 2026-12-03
status: done
tags: [type/session, feature/platform-foundation, area/shared]
---
# 2026-12-03 — Tenancy core schema (session 002)

**Feature:** [[platform-foundation]] · **Prompt:** [[session-002-tenancy-core-schema]] · **Branch:** `feat/platform-foundation-tenancy` (built on `feat/platform-foundation-scaffold`)

## Goal
- The multi-tenant spine in the database, with the [[decisions#ADR-005]] rules enforced by RLS and triggers.

## Done
- Migration `20261203010000_tenancy_core.sql`: `profiles`, `platform_admins`, `facility_types` (gym, tennis, pickleball), `organizations` (+ `max_users`, `seat_version`), `org_members`, `org_features`; RLS on every table, `anon` revoked.
- Helpers: `is_super_admin()` (needs a `platform_admins` row **and** an MFA-verified aal2 session), `org_role`, `is_org_member`, `has_org_role`, `org_is_active`, `org_feature_enabled` (the last two answer only for the caller's own companies).
- ADR-005 in the DB: only super admin writes `org_members`, `org_features`, `organizations`; trigger `enforce_org_user_limit` locks and bumps the company row, then counts via `private.org_counted_user_total` (one place to change if [[issues#ISS-009]] says members don't count).
- `my_orgs()` RPC: each user's companies, role and enabled features, without billing or limit fields. Owner/admin read the full company row; staff, coaches, members do not ([[decisions#ADR-008]]).
- Timezone validated against `pg_timezone_names`; profile row auto-created for every new auth user.
- Generated `src/lib/database.types.ts`, typed client, `npm run db:types`.

## Tests
- pgTAP `001_tenancy_rls` (48): cross-company isolation, owner cannot add/change/deactivate users or change limits/features/status, super admin without MFA is refused, limit (N+1 rejected, deactivate frees a seat, reactivation over limit rejected, lowering never removes users, null = unlimited), feature disable keeps rows, suspension keeps data, helpers don't leak to other companies, member reads via `my_orgs` only, staff can't read profiles of deactivated users, bad timezone rejected, anon denied.
- pgTAP `002_user_limit_concurrency` (4): two real connections race for the last seat; the second waits on the lock and is rejected. Verified it fails when the lock is removed.

## Decisions
- [[decisions#ADR-008]] company row visibility, MFA-gated super admin, private schema.

## Problems / issues
- Supabase's `postgres` role is not a superuser, so dblink needs a password-checked connection: the race test connects over the container's network address with the local dev password.
- The first code-review run was cut off by a usage limit; re-run on resume.

## Gatekeeper
- 9/9 pass (format, typecheck, lint, unit, build, audit, secret scan, pgTAP 56, Playwright).
- code-review: 8 findings fixed (members could read billing/limit fields, helpers leaked other companies' state, inactive users' profiles visible to staff, race-test cleanup and an always-true assertion, repeatable-read seat race, unvalidated timezone, internal helper exposed in API types).
- pre-push-gatekeeper skill: PASS, every security definer function has a pinned `search_path`, no secrets.

## Commits
- `820ad64` feat(platform-foundation): tenancy core schema, RLS and company access rules (session 002)

## Next step
- [[session-003-auth-and-routing]] (sign-in, MFA for super admin, role routing using `my_orgs()`).
