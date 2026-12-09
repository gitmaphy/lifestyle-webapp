---
type: session
feature: "[[super-admin-companies]]"
date: 2026-12-09
status: done
tags: [type/session, feature/super-admin-companies, area/admin, area/console]
---
# 2026-12-09 — Companies console, features and user limits (session 006)

**Feature:** [[super-admin-companies]] · **Prompt:** [[session-006-companies-console]] · **Branch:** `feat/super-admin-companies` (from `main` after PR #5)

## Goal
- First close [[issues#ISS-014]] (Bryan asked for the 005 leftovers first), then let Bryan create and manage companies, their features and max users from `/admin`.

## Done
- **ISS-014 fix** (`20261209000000_support_access.sql`): `has_support_access(org_id)` = super admin + MFA + a `support_view` logged by them for that company in the last 30 minutes. `profiles` read policy uses it; the blanket super admin profile update policy is gone (support is read-only). Companies, features, company users and the audit log stay readable without a visit (the super admin manages them).
- **Admin RPCs** (`20261209010000_admin_companies.sql`), all definer + `private.require_super_admin()`: `admin_list_companies` (users used, enabled features, edit version), `admin_upsert_company` (create/edit name, time zone, max users and features in one transaction; slug and currency fixed after creation; refuses a save if the company changed since the form loaded), `admin_set_org_features` (disable = row kept, never deleted), `admin_set_max_users` (lowering removes no one), `admin_set_org_status`, `admin_list_timezones` (the list the DB accepts).
- **`/admin/companies`**: Studio table (company + web address, status badge, features, users used / max, paid until), search, status filter in the URL, loading/error/empty states. Side panel to create/edit with web-address suggestion, time zone, max users (warning when below current users), features checklist, unsaved-changes guard; danger zone with suspend / reactivate / archive / restore confirmation dialogs.
- **Club console**: one nav entry per enabled feature (`/app/:slug/facilities/:type`), disabled ones never shown; a disabled feature URL shows "This feature isn't turned on for your club".
- Seed: `ops@example.test` (second super admin for E2E), `e2e-owner@` and `e2e-member@` (no club).

## Tests
- pgTAP `004_support_access` (12), `005_admin_companies` (35): every admin RPC denies owner/staff/member/MFA-less super admin/anon; create + features + audit actor; unique/format/time zone/max users/unknown feature checks; disabled features keep rows; slug and currency fixed; stale edit refused; lowering limit keeps users but blocks new ones; suspend keeps data; audit rows for each change.
- Vitest: form validation, slug suggestion, features payload, taken web address, below-usage warning, suspend confirmation, discard confirmation, page states and status filter, nav per feature (27 new, 130 total).
- Playwright: create tennis-only company → owner's console shows Tennis only, gym URL blocked → suspend → member sees the unavailable page → reactivate restores access; 360px list; axe on page, panel and dialog.

## Decisions
- [[decisions#ADR-011]] support visits gate reads of company people; slug and currency fixed after creation; optimistic edit-conflict check.
- Platform plan picker skipped ([[issues#ISS-005]] open). `paid_until` is shown, not editable yet.

## Problems / issues
- First E2E run looked for a heading on the disabled-feature page; the empty-state title is text, not a heading. Fixed the test.
- pgTAP can't move `now()` inside one transaction, so the stale-edit test sends an older version token instead.

## Gatekeeper
- 9/9 pass (format, typecheck, lint, 130 unit/component, build, audit, secret scan, pgTAP 135, Playwright 37 + 5 skipped).
- code-review: 8 findings. Fixed: page silent when feature list fails, edit could overwrite another admin's change, vault not updated, unsaved changes on reload/back, missing page tests, browser time zones vs DB, live region for the warning. The web-address help link was already wired (no change).
- design:ux-copy: two lines reworded. design:accessibility-review: badge and alert contrast checked in both themes (≥ 4.58:1); focus kept on the danger-zone button after a status change.
- pre-push-gatekeeper skill: PASS (only low notes: E2E helpers build SQL from validated, fixed values).

## Commits (local — Bryan pushes)
- `cd1ffa2 fix(audit-log): super admin reads company people only during a logged support visit (ISS-014)`
- `007a3d7 feat(super-admin-companies): companies console with features, user limits and lifecycle (session 006)`

## Next step
- [[session-007-company-users-and-support]]: add company users (super admin only, max users enforced) and the read-only support view that calls `log_support_view`.
