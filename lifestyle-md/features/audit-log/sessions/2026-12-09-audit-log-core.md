---
type: session
feature: "[[audit-log]]"
date: 2026-12-09
status: done
tags: [type/session, feature/audit-log, area/shared]
---
# 2026-12-09 — Append-only audit log (session 005)

**Feature:** [[audit-log]] · **Prompt:** [[session-005-audit-log-core]] · **Branch:** `feat/audit-log-core` (from `main` after PR #4)

## Goal
- Record every privileged change append-only; let the super admin log support views.

## Done
- Migration `20261203020000_audit_log.sql`: `audit_log` (org_id, actor_id, action, entity, entity_id, changed_fields, before, after) with ids only, no FK so history outlives the company.
- Generic trigger `private.audit_row_change(keys, redact)` on `organizations`, `org_members`, `org_features`, `platform_admins`, `facility_types`. Updates that only touch `updated_at`/`seat_version` are skipped.
- Append-only: UPDATE/DELETE/TRUNCATE raise; insert/update/delete revoked from anon, authenticated and service_role; audited tables can't be truncated.
- Actor: `auth.uid()`, or `app.actor_id` set by server code using the service role (for session 007's Edge Function).
- Memberships can't move between companies (prevents a move hidden from the old company's log).
- `log_support_view(org_id, reason)`: super admin + MFA only; one entry per admin per company per 5 minutes; optional reason.
- RLS: super admin reads all, owner/admin their company; staff, coaches, members, anon nothing.

## Tests
- pgTAP `003_audit_log` (32): one row per change with actor and changed fields; seat bump not logged; role change before/after; delete keeps old row; support view once per visit + reason; read access for owner/admin only (staff, coach, member, MFA-less super admin, anon denied); nobody can insert/update/delete via the API; owner blocked by append-only triggers; truncate blocked; membership move blocked; service-role actor attribution.

## Decisions
- Support reads are not yet forced through `log_support_view`: tracked as [[issues#ISS-014]] for session 007.
- Retention period still [Confirm] ([[issues#ISS-013]]).

## Problems / issues
- The race test (002) commits data through dblink; its audit rows stay in the local DB because the log is append-only (`npm run db:reset` clears them).

## Gatekeeper
- 9/9 pass (format, typecheck, lint, 103 unit/component, build, audit, secret scan, pgTAP 88, Playwright 35).
- code-review: 9 findings — fixed: platform admin/catalogue changes now audited, service_role can't forge rows, service-role actor attribution, membership moves blocked, truncate gaps closed + honest comment, missing tests added, support-view flooding (dedupe + reason), race-test leftovers documented. Open: support views not enforced by the DB ([[issues#ISS-014]]).
- pre-push-gatekeeper skill: PASS WITH WARNINGS (the ISS-014 gap).

## Commits
- `feat(audit-log): append-only audit log for companies, users and features (session 005)`

## Next step
- [[session-006-companies-console]].
