---
type: pr-text
feature: "[[super-admin-companies]]"
status: ready
tags: [feature/super-admin-companies]
created: 2026-12-09
updated: 2026-12-09
---
# PR text — session 006 (paste into GitHub)

**Title:** feat(super-admin-companies): companies console, features, user limits + support-visit RLS (ISS-014, session 006)

**Description:**

## Summary
- Closes ISS-014: the super admin can read a company's people only during a logged support visit (30 minutes). Support is read-only.
- Session 006: Bryan can create and edit companies, choose each company's features, set its max users, and suspend, reactivate, archive or restore it from `/admin/companies`.
- The club console shows one nav entry per enabled feature. Disabled features never appear, and their URLs say the feature isn't turned on.

## Changes
- `has_support_access(org_id)`; `profiles` read policy uses it; blanket super admin profile update removed.
- RPCs (super admin + MFA only): `admin_list_companies`, `admin_upsert_company` (one transaction, edit-conflict check), `admin_set_org_features`, `admin_set_max_users`, `admin_set_org_status`, `admin_list_timezones`.
- Company web address (slug) and currency are fixed after creation.
- UI: companies table (search, status filter in the URL), side panel form, features checklist, below-usage warning, danger zone with confirmation dialogs, unsaved-changes guard.
- Seed (local only): `ops@example.test` second super admin, `e2e-owner@` and `e2e-member@` with no club.

## Migrations
- `20261209000000_support_access.sql`
- `20261209010000_admin_companies.sql`
- Run `npm run db:reset` locally (new seed accounts).

## Tests
- pgTAP 135 (47 new), Vitest 130 (27 new), Playwright 37 incl. new companies spec with axe.
- `npm run pre-push-gatekeeper`: 9/9 pass.

## Screenshots needed
- `/admin/companies` table (light + dark), New company panel, Suspend dialog, club console nav with Tennis only.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
