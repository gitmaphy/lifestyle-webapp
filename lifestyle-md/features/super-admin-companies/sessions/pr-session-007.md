---
type: pr-text
feature: super-admin-companies
session: "007"
status: ready
tags: [type/pr, feature/super-admin-companies]
created: 2026-12-09
updated: 2026-12-09
---
# PR text — session 007

**Base:** `feat/super-admin-companies` (or `main` after PR 006 merges) · **Branch:** `feat/super-admin-company-users`

**Title:** feat(super-admin-companies): company users, user limit and read-only support view (session 007)

## Summary
The super admin can now add people to a company, change their role and remove or restore their access, with the company's user limit enforced by the database. The super admin can open any club's console read-only for support, and every visit is recorded in the audit log. Clubs see their team in Settings → Staff & roles, read-only.

## Changes
- Edge Function `admin-add-org-user`: forwards the caller's JWT so the super admin + MFA check, user-limit trigger and audit actor all run in Postgres; the service role is used only to find or invite the account and for a rate limit (30 per 10 minutes). ADR-012.
- Migration `20261209020000_company_users.sql`: `org_users`, `org_user_usage`, `admin_add_org_member`, `admin_check_can_add_org_member`, `admin_set_org_member_role`, `admin_set_org_member_status`, service-role-only `service_find_user_id_by_email`, `service_rate_limit_hit` (+ `private.rate_limits`).
- `/admin/companies/:id/users`: usage bar, add person, edit role, remove/restore access; opening it logs a support visit.
- `/admin/companies/:id/support/*`: read-only club console with a banner; logged on open.
- Club console Staff & roles: read-only team list and usage, no add button.
- Gatekeeper: new "Edge Functions (deno check + deno lint)" check; `npm run functions:serve`.

## Migrations
- `supabase/migrations/20261209020000_company_users.sql` (new; no table changes to existing data). Deploy the `admin-add-org-user` function with it.

## Tests
- pgTAP 29 new (164 total), Vitest 153, Playwright companies spec (add until limit, owner read-only, support view) with axe.
- Gatekeeper PASS 10/10. Locally run `npm run functions:serve` before E2E.

## Screenshots needed
- Company users page (desktop + 360px), Add person panel with the limit message, support view banner, Staff & roles as owner.

## Open questions
- ISS-009 (who counts toward the limit), ISS-016 (protect the last owner), ISS-015 (invite/limit race, low).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
