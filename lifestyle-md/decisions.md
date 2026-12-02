---
type: decisions
tags: [core, type/decision]
created: 2026-12-02
updated: 2026-12-03
---
# Decisions
> Short ADR-style entries. Template: [[tpl-decision]].

## ADR-001
**2026-12-02 — Single multi-tenant deployment, `org_id` everywhere**
- Context: many clubs on one platform, managed by a super admin.
- Decision: one Vercel app + one Supabase project (separate staging); `org_id` on every tenant table and RLS policy from the first migration.
- Consequence: retrofitting tenancy is avoided; every query and test must be org-scoped.

## ADR-002
**2026-12-02 — Double-booking prevented in the database**
- Decision: `bookings.during tstzrange` with `exclude using gist (resource_id with =, during with &&) where status in ('pending','confirmed')`; bookings created only via `create_booking_group` RPC.
- Consequence: concurrent requests for the same slot → exactly one succeeds; UI handles the conflict error.

## ADR-003
**2026-12-02 — Bryan owns push and PRs**
- Decision: Claude creates branches and local commits only, never pushes or opens/merges PRs; provides PR title/body in each end-of-task report.

## ADR-004
**2026-12-02 — Studio-style consoles with light/dark themes**
- Decision: admin and company consoles copy Supabase Studio patterns (icon rail, contextual sidebar, ⌘K, dense tables); theme tokens with light/dark/system toggle; per-company brand colour token.

## ADR-005
**2026-12-03 — Super admin controls company users, user limits and enabled features**
- Context: Bryan sells the platform per company; seat limits and feature access are part of what a company pays for, so clubs must not be able to grow past them on their own.
- Decision: (1) only `super_admin` creates `org_members` rows (no self-signup, no owner invites); (2) `organizations.max_users` set by `super_admin`, enforced by a DB trigger that locks the org row and rejects inserts/reactivations over the limit; (3) `org_features(org_id, facility_type, enabled)` written by `super_admin` only, checked by `org_feature_enabled()` in RLS and booking/check-in RPCs; disabled features are hidden in the UI and blocked in the DB, never deleted.
- Consequence: company consoles show users read-only with usage "x / max"; every feature table's RLS carries a feature check; pgTAP must cover owner-cannot-add-user, limit under concurrency, and disabled-feature denial. Open details in [[issues#ISS-009]]. See `CLAUDE.md` §2.7.
