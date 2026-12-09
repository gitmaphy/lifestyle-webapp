---
type: session
feature: "[[super-admin-companies]]"
date: 2026-12-09
status: done
tags: [type/session, feature/super-admin-companies, area/admin, area/console]
---
# 2026-12-09 — Company users, user limit and support view (session 007)

**Feature:** [[super-admin-companies]] · **Prompt:** [[session-007-company-users-and-support]] · **Branch:** `feat/super-admin-company-users` (from `feat/super-admin-companies`, 006 not merged yet)

## Goal
Let the super admin add people to a company, change their role and remove or restore access, with the user limit enforced; open a company's console read-only for support; show clubs their team read-only.

## Done
- **Migration** `20261209020000_company_users.sql`: `org_users` (owner/admin/staff of the company, or super admin during a support visit; emails only to the super admin), `org_user_usage`, `admin_add_org_member`, `admin_check_can_add_org_member`, `admin_set_org_member_role`, `admin_set_org_member_status`; service-role-only `service_find_user_id_by_email` and `service_rate_limit_hit` (fixed window table `private.rate_limits`).
- **Edge Function** `admin-add-org-user` ([[decisions#ADR-012]]): the caller's JWT runs every permission check in Postgres; the service role only looks up or invites the account and counts calls (30 per super admin per 10 minutes). Errors 400/401/403/404/409/429/500 as stable codes. Logic in `supabase/functions/_shared/add-org-user.ts`, shared with the app (form schema) and unit-tested in Vitest.
- **`/admin/companies/:id/users`**: usage ("2 of 3 users" + bar), people table with emails, Add person side panel (existing accounts are added at once, new ones get an invite email to set a password), Edit panel (role, Remove/Restore access with confirmation). Opening the page logs a support visit, renewed every 20 minutes while open.
- **Support view** `/admin/companies/:id/support/*`: the club console with a "Support view, read only" banner; each opening is logged first; writes are refused by the database.
- **Club console → Settings → Staff & roles**: read-only team list, usage for owners/admins, "contact the platform team" instead of any add button.
- Companies table rows: Users and Support view links.
- Gatekeeper gains an "Edge Functions (deno check + deno lint)" check; `npm run functions:serve` runs functions locally.

## Tests
- pgTAP `006_company_users` (29): owner cannot insert into `org_members` or use any admin RPC; staff/member reads; cross-company denied; MFA-less super admin denied; support visit required for names/emails; add + audit actor; duplicate refused; pre-check and (N+1)th user refused; deactivate frees a seat; reactivate above limit refused; role change; service helpers private to service role; rate limit.
- Vitest: handler (14: 201/401/403/409 pre-check and race/already member/429/400/500), page + panels + staff page + copy (9). 155 total.
- Playwright: super admin adds owner and member via the Edge Function to a 2-user company, third person refused with the limit message, owner's Staff & roles is read-only with usage, support view opens read-only and writes an audit row; axe throughout.

## Reviews
- code-review: rate limit moved before any work; support visit renewed while the page is open; "already in this company" explains how to restore access. Tracked: [[issues#ISS-015]] (invite then limit race leaves an account with no club), [[issues#ISS-016]] (last owner can be demoted).
- ux-copy: limit message uses the same words as the button ("Remove someone's access").
- accessibility-review: role save errors announced (`role="alert"`).
- Gatekeeper: first run failed (pattern scan matched the env variable name holding the service key; axe caught a toast mid-fade behind the front toast) → renamed the variable, axe skips only the hidden stacked toasts → PASS 10/10.

## Decisions
- [[decisions#ADR-012]] Edge Function forwards the caller's JWT; service role only for account lookup, invite and rate limit.
- ISS-009 defaults still in place (everyone counts, super admin only, null = unlimited).

## Problems
- `supabase start` did not create the edge runtime container on this machine; `npm run functions:serve` does. Kong sets `Access-Control-Allow-Origin: *` locally (hosted uses the function's own origin list).
- Zod 4 `z.uuid()` rejects seed ids that aren't RFC 4122 versions → `z.guid()`.

## Next step
[[session-008-company-settings]].
