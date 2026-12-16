---
type: log
tags: [core, type/build]
created: 2026-12-02
updated: 2026-12-02
---
# Build Log
> Append-only. One entry per build, newest at the bottom. Template: [[tpl-build-entry]].

## 2026-12-02 17:00 — Project brain and CLAUDE.md created
- Feature: [[platform-foundation]] · Session: [[2026-12-02-brain-setup]]
- Area(s): shared
- Type: chore
- What changed: created `CLAUDE.md` and this Obsidian vault (memory, logs, features, sessions, templates)
- Files: CLAUDE.md, lifestyle-md/**
- Schema/RLS: none
- Tests: none (no code yet)
- Skills run: n/a (docs only)
- Gatekeeper: n/a (no code)
- Commit: none — no repo yet
- Issues: opened [[issues#ISS-001]]–[[issues#ISS-008]] (open confirmations)
- Follow-ups: create repo, scaffold app

## 2026-12-03 01:40 — Session plan, company access rules, repo scaffold (session 001)
- Feature: [[platform-foundation]] · Session: [[2026-12-03-repo-scaffold]] · Prompt: [[session-001-repo-scaffold]]
- Area(s): shared
- Type: feat + chore
- What changed: 25 numbered session prompts + [[session-plan]]; CLAUDE.md §2.7 super-admin user/limit/feature rules ([[decisions#ADR-005]]); app scaffold (Vite, React 18, TS strict, Tailwind v4, Router 7, Query, Zod env, Supabase client); local Supabase + pgTAP; ESLint/Prettier/Vitest/Playwright + axe; `npm run pre-push-gatekeeper`
- Files: CLAUDE.md, lifestyle-md/**, package.json, src/**, e2e/smoke.spec.ts, scripts/pre-push-gatekeeper.mjs, supabase/config.toml, supabase/migrations/20261203000000_extensions.sql, supabase/tests/000_smoke.test.sql, vercel.json
- Schema/RLS: btree_gist extension only; no tables yet
- Tests: env (6), routes (10), Button (3), pgTAP smoke (4), Playwright smoke (desktop + mobile, axe)
- Skills run: engineering:testing-strategy, code-review (10 fixed), design:accessibility-review (1 fixed), pre-push-gatekeeper:pre-push-gatekeeper
- Gatekeeper: fail (pgTAP gate could not call the supabase CLI on Windows) → fixed → pass (9/9)
- Commit: a54f26c docs: session plan + ADR-005; f32de8b feat(platform-foundation): scaffold (local — Bryan pushes)
- Issues: opened [[issues#ISS-009]], [[issues#ISS-010]], [[issues#ISS-011]]
- Follow-ups: session 002 tenancy core schema

## 2026-12-03 03:00 — Tenancy core schema and company access rules (session 002)
- Feature: [[platform-foundation]] · Session: [[2026-12-03-tenancy-core-schema]] · Prompt: [[session-002-tenancy-core-schema]]
- Area(s): shared
- Type: schema + security
- What changed: tenancy tables with RLS; MFA-gated super admin; ADR-005 enforced in the DB (super-admin-only users/features, `max_users` trigger with row lock); `my_orgs()` RPC; typed client
- Files: supabase/migrations/20261203010000_tenancy_core.sql, supabase/tests/001_tenancy_rls.test.sql, supabase/tests/002_user_limit_concurrency.test.sql, src/lib/database.types.ts, src/lib/supabase.ts
- Schema/RLS: 6 tables, 7 helpers, 3 triggers, `my_orgs()`; see [[schema]]
- Tests: pgTAP 48 (RLS/limit/features/suspension) + 4 (concurrent seat race)
- Skills run: engineering:architecture, engineering:testing-strategy, code-review (8 fixed), pre-push-gatekeeper:pre-push-gatekeeper (PASS)
- Gatekeeper: pass (9/9)
- Commit: 820ad64 feat(platform-foundation): tenancy core schema, RLS and company access rules · PR: see thread (Bryan merges)
- Issues: [[issues#ISS-009]] still open (defaults built)
- Follow-ups: session 003 sign-in and role routing

## 2026-12-03 04:10 — Sign-in, MFA for super admin and role routing (session 003)
- Feature: [[auth-and-roles]] · Session: [[2026-12-03-signin-and-routing]] · Prompt: [[session-003-auth-and-routing]]
- Area(s): shared
- Type: feat + security
- What changed: sign-in, forgot/reset password, TOTP MFA set-up/verify; AuthProvider, guards and role routing via `my_orgs()`; club picker, no-access and suspended pages; local seed accounts
- Files: src/features/auth/**, src/components/ui/form-field.tsx, src/components/ui/page-status.tsx, src/app/routes.tsx, supabase/seed.sql, supabase/config.toml, e2e/auth.spec.ts
- Schema/RLS: none (uses session 002); config: email sign-in on, sign-ups off
- Tests: 68 unit/component, 24 Playwright incl. real TOTP set-up and axe
- Skills run: design:ux-copy, code-review (10 fixed), design:accessibility-review (2 fixed), pre-push-gatekeeper:pre-push-gatekeeper
- Gatekeeper: pass (9/9)
- Commit: 736cedd feat(auth-and-roles): sign-in, MFA for super admin and role routing · PR: see thread (Bryan merges)
- Issues: none new
- Follow-ups: session 004 shells (focus on route change)

## 2026-12-03 09:15 — UI guide: dashboard look and Studio settings pattern (docs)
- Feature: [[design-system-and-theme]] · Session: [[2026-12-03-ui-guide-dashboard-style]]
- Area(s): shared
- Type: docs
- What changed: CLAUDE.md §6.6 design tokens (light/dark colours, chart palette, radius, shadow, type) + §6.7 dashboards + §6.8 forms/settings/detail pattern; §6.1 top bar updated; [[decisions#ADR-009]]; 4 reference images in attachments; session 004 prompt scope extended
- Files: CLAUDE.md, lifestyle-md/attachments/ui-ref-*.png, lifestyle-md/features/design-system-and-theme/**, decisions.md, memory.md
- Schema/RLS: none
- Tests: none (docs); token contrast pairs checked with a WCAG contrast script
- Skills run: design:design-system (token set), design:accessibility-review (contrast of every token pair)
- Gatekeeper: not run (docs only, no code changed)
- Commit: see session note (local)
- Issues: none
- Follow-ups: confirm console default theme (light suggested); session 004 implements the tokens and kits

## 2026-12-03 10:30 — Tokens, light/dark theme, console and member shells (session 004)
- Feature: [[design-system-and-theme]] · Session: [[2026-12-03-tokens-and-shells]] · Prompt: [[session-004-tokens-and-shells]]
- Area(s): shared, admin, console, member
- Type: feat
- What changed: §6.6 tokens + theme provider (light default); console shell (icon rail, ⌘K, club switcher) and member shell (bottom tabs); dashboard + settings + table kit; route-change focus; `/ui-kit` preview in test builds only
- Files: src/index.css, public/theme-init.js, src/app/shell/**, src/app/theme/**, src/components/ui/**, src/components/layout/**, src/areas/console/settings/**, e2e/shell.spec.ts
- Schema/RLS: none
- Tests: 103 unit/component, 35 Playwright (light + dark axe, 360px, theme persistence, ⌘K)
- Skills run: design:design-system, code-review (10 fixed), design:accessibility-review, pre-push-gatekeeper:pre-push-gatekeeper
- Gatekeeper: fail (lint in a test) → fixed → pass (9/9)
- Commit: 4f191ca feat(design-system): tokens, light/dark theme, console and member shells; 6d04588 fix: charts respect reduced motion · PR: see thread (Bryan merges)
- Issues: opened [[issues#ISS-012]]
- Follow-ups: confirm console default theme; session 005 audit log

## 2026-12-09 17:30 — Append-only audit log (session 005)
- Feature: [[audit-log]] · Session: [[2026-12-09-audit-log-core]] · Prompt: [[session-005-audit-log-core]]
- Area(s): shared
- Type: schema + security
- What changed: `audit_log` with generic audit trigger on companies, users, features, platform admins and the feature catalogue; append-only enforcement; `log_support_view()`; service-role actor attribution; membership moves blocked
- Files: supabase/migrations/20261203020000_audit_log.sql, supabase/tests/003_audit_log.test.sql, src/lib/database.types.ts
- Schema/RLS: 1 table, 1 RPC, 6 private functions, audit + no-truncate triggers; see [[schema]]
- Tests: pgTAP 32 new (88 total)
- Skills run: engineering:testing-strategy, code-review (8 of 9 fixed, 1 tracked), pre-push-gatekeeper:pre-push-gatekeeper (pass with warnings)
- Gatekeeper: pass (9/9)
- Commit: ee2cc07 feat(audit-log): append-only audit log (local — Bryan pushes)
- Issues: opened [[issues#ISS-013]], [[issues#ISS-014]]
- Follow-ups: session 006 companies console; ISS-014 in session 007

## 2026-12-09 19:40 — Support visits enforced in the database (ISS-014)
- Feature: [[audit-log]] · Session: [[2026-12-09-companies-console]]
- Area(s): shared
- Type: security + schema
- What changed: `has_support_access(org_id)`; super admin reads other users' profiles only during a logged support visit (30 min); super admin profile update policy removed (support is read-only)
- Files: supabase/migrations/20261209000000_support_access.sql, supabase/tests/004_support_access.test.sql, src/lib/database.types.ts
- Schema/RLS: 1 helper, 1 partial index, profiles policies replaced; see [[schema]]
- Tests: pgTAP 12 new
- Skills run: code-review, pre-push-gatekeeper:pre-push-gatekeeper (with session 006)
- Gatekeeper: pass (9/9, run with session 006)
- Commit: cd1ffa2 fix(audit-log): support visit required (local — Bryan pushes)
- Issues: closed [[issues#ISS-014]]
- Follow-ups: session 007 support view calls `log_support_view` on open

## 2026-12-09 20:30 — Companies console, features and user limits (session 006)
- Feature: [[super-admin-companies]] · Session: [[2026-12-09-companies-console]] · Prompt: [[session-006-companies-console]]
- Area(s): admin, console
- Type: feat + schema
- What changed: admin RPCs for companies, features, max users and status; `/admin/companies` table, side panel and lifecycle dialogs; club console nav per enabled feature
- Files: supabase/migrations/20261209010000_admin_companies.sql, supabase/tests/005_admin_companies.test.sql, src/areas/admin/CompaniesPage.tsx, src/features/companies/**, src/features/facility-types/**, src/components/ui/confirm-dialog.tsx, src/app/shell/nav.ts, src/areas/console/FacilityFeaturePage.tsx, e2e/companies.spec.ts, supabase/seed.sql
- Schema/RLS: 6 RPCs + 2 private helpers; no new tables; see [[schema]]
- Tests: pgTAP 35 new (135 total), 27 unit/component (130 total), Playwright companies spec (2) with axe
- Skills run: code-review (7 of 8 fixed, 1 no change needed), design:ux-copy, design:accessibility-review, pre-push-gatekeeper:pre-push-gatekeeper (PASS)
- Gatekeeper: pass (9/9)
- Commit: 007a3d7 feat(super-admin-companies): companies console (local — Bryan pushes)
- Issues: closed [[issues#ISS-014]]
- Follow-ups: session 007 company users and support view

## 2026-12-09 21:30 — Company users, user limit and support view (session 007)
- Feature: [[super-admin-companies]] · Session: [[2026-12-09-company-users-and-support]] · Prompt: [[session-007-company-users-and-support]]
- Area(s): admin, console
- Type: feat + schema + security
- What changed: `admin-add-org-user` Edge Function (caller JWT, service role only for lookup/invite/rate limit); company user RPCs; `/admin/companies/:id/users` (usage, add, role, remove/restore); read-only support view logged on open; console Staff & roles read-only
- Files: supabase/migrations/20261209020000_company_users.sql, supabase/functions/**, supabase/tests/006_company_users.test.sql, src/features/company-users/**, src/features/support/**, src/areas/admin/CompanyUsersPage.tsx, src/areas/console/settings/StaffSettingsPage.tsx, src/app/routes.tsx, e2e/companies.spec.ts, scripts/pre-push-gatekeeper.mjs
- Schema/RLS: 6 RPCs + 2 service-role RPCs, `private.rate_limits`; see [[schema]]
- Tests: pgTAP 29 new (164 total), Vitest 23 new (153 total incl. handler), Playwright companies spec 3 (add until limit, owner read-only, support view) with axe
- Skills run: engineering:architecture, code-review (3 fixed, 2 tracked), design:ux-copy (1 fixed), design:accessibility-review (1 fixed), pre-push-gatekeeper:pre-push-gatekeeper
- Gatekeeper: fail (pattern scan on env variable name; axe on a fading toast) → fixed → pass (10/10)
- Commit: 4bc428d feat(super-admin-companies): company users, user limit and read-only support view (local — Bryan pushes)
- Issues: opened [[issues#ISS-015]], [[issues#ISS-016]]
- Follow-ups: session 008 company settings; answers on ISS-009 and ISS-016

## 2026-12-09 23:10 — Company settings, branding and booking rules (session 008)
- Feature: [[company-settings]] · Session: [[2026-12-09-company-settings]] · Prompt: [[session-008-company-settings]]
- Area(s): console, member
- Type: feat + schema
- What changed: `org_settings` + two settings RPCs + `branding` bucket; General (name, colour, logo), Locale read-only, Booking rules pages; brand colour and logo applied in console, support view and member app with a 4.5:1 guard
- Files: supabase/migrations/20261209030000_org_settings.sql, supabase/tests/007_org_settings.test.sql, src/features/org-settings/**, src/lib/brand-color.ts, src/areas/console/settings/**, src/app/shell/layouts.tsx, src/app/shell/MemberShell.tsx, e2e/companies.spec.ts
- Schema/RLS: 1 table, 2 RPCs, 1 bucket, 4 storage policies; see [[schema]]
- Tests: pgTAP 25 new (189 total), Vitest 22 new (175 total), Playwright branding flow with axe
- Skills run: code-review (2 fixed), design:ux-copy (2 fixed), design:accessibility-review (2 fixed), pre-push-gatekeeper:pre-push-gatekeeper
- Gatekeeper: pass (10/10)
- Commit: 726bc1e feat(company-settings): club branding, booking rules and brand colour in both apps (local — Bryan pushes)
- Issues: none new; [[issues#ISS-003]] and [[issues#ISS-004]] defaults built, waiting for Bryan
- Follow-ups: session 009 facilities and courts

## 2026-12-09 19:30 — Facilities, courts and maintenance blocks (session 009)
- Feature: [[facilities-and-resources]] · Session: [[2026-12-09-facilities-and-courts]] · Prompt: [[session-009-facilities-and-courts]]
- Area(s): console, admin (support view)
- Type: feat + schema
- What changed: facilities, courts and blocks with RLS gated by enabled features; facility type config drives court details ([[decisions#ADR-013]]); console list + detail pages, side panels, archive/restore, block time in club time zone
- Files: supabase/migrations/20261209040000_facilities.sql, supabase/tests/008_facilities.test.sql, src/features/facilities/**, src/features/facility-types/config.ts, src/areas/console/facilities/**, src/lib/zoned-time.ts, e2e/companies.spec.ts, package.json (date-fns 4.4.0, date-fns-tz 3.2.0)
- Schema/RLS: 3 tables, 4 helpers, exclusion constraint, config check; see [[schema]]
- Tests: pgTAP 37 new (226 total), Vitest 18 new (193 total), Playwright facilities flow with axe
- Skills run: engineering:architecture (ADR-013), code-review (2 fixed), design:ux-copy, design:accessibility-review, pre-push-gatekeeper:pre-push-gatekeeper
- Gatekeeper: fail (lint in E2E) → fixed → pass (10/10)
- Commit: 49571b4 feat(facilities): facilities, courts and maintenance blocks per enabled feature (local — Bryan pushes)
- Issues: none new
- Follow-ups: session 010 hours and price rules; blocks vs bookings check in session 011

## 2026-12-09 21:00 — Opening hours, slot length and prices (session 010)
- Feature: [[pricing-and-hours]] · Session: [[2026-12-09-hours-and-prices]] · Prompt: [[session-010-hours-and-price-rules]]
- Area(s): console, shared
- Type: feat + schema
- What changed: hours, slot length and price rules with RLS; `quote_price` as the only price source ([[decisions#ADR-014]]); console hours editor and price list with gap warnings; slot generator and money helper
- Files: supabase/migrations/20261209050000_hours_and_prices.sql, supabase/tests/009_hours_and_prices.test.sql, src/features/pricing/**, src/lib/slots.ts, src/lib/money.ts, src/areas/console/facilities/**, e2e/companies.spec.ts
- Schema/RLS: 2 tables, 1 enum, 1 column, 3 RPCs, overlap trigger; see [[schema]]
- Tests: pgTAP 33 new (259 total), Vitest 18 new (211 total), Playwright hours + price step with axe
- Skills run: engineering:testing-strategy, code-review (no blocking findings, 1 follow-up), design:accessibility-review, design:ux-copy, pre-push-gatekeeper:pre-push-gatekeeper
- Gatekeeper: pass (10/10)
- Commit: 2fc2cfb feat(pricing): opening hours, slot length and server-side price rules (local — Bryan pushes)
- Issues: opened [[issues#ISS-017]]
- Follow-ups: batch quote for the booking grid (011)

## 2026-12-09 22:30 — Booking engine (session 011)
- Feature: [[court-booking]] · Session: [[2026-12-09-booking-engine]] · Prompt: [[session-011-booking-engine]]
- Area(s): shared
- Type: feat + schema
- What changed: bookings and booking groups with the no-overlap constraint; `create_booking_group` (all rules, all or nothing), `get_availability` (no names), `cancel_booking`, pending-hold expiry job ([[decisions#ADR-015]])
- Files: supabase/migrations/20261209060000_booking_engine.sql, supabase/tests/010_booking_engine.test.sql, supabase/tests/011_booking_concurrency.test.sql, src/lib/database.types.ts
- Schema/RLS: 2 tables, 1 enum, 3 RPCs, 1 trigger, 1 cron job; see [[schema]]
- Tests: pgTAP 54 new (313 total) incl. a two-connection race
- Skills run: engineering:system-design, engineering:testing-strategy, code-review (2 fixed), pre-push-gatekeeper:pre-push-gatekeeper
- Gatekeeper: pass (10/10)
- Commit: 3c42b23 feat(court-booking): booking engine (local — Bryan pushes)
- Issues: [[issues#ISS-004]] defaults built, waiting for Bryan
- Follow-ups: batch quote for the grid (012)

## 2026-12-09 23:40 — Member booking screen (session 012)
- Feature: [[court-booking]] · Session: [[2026-12-09-member-booking-grid]] · Prompt: [[session-012-member-booking-grid]]
- Area(s): member
- Type: feat + schema
- What changed: `get_booking_day` (grid in one call, [[decisions#ADR-016]]); member Book tab per the reference: date bar, court-type switch, time × court grid by part of day, cell states, keyboard navigation, selection summary
- Files: supabase/migrations/20261209070000_booking_day.sql, supabase/tests/012_booking_day.test.sql, src/features/booking/**, src/areas/member/book/**, src/lib/slots.ts, src/lib/money.ts, src/app/routes.tsx, e2e/companies.spec.ts
- Schema/RLS: 1 RPC; see [[schema]]
- Tests: pgTAP 10 new (323 total), Vitest 10 new (221 total), E2E member flow desktop + 360px with axe
- Skills run: design:design-system, design:ux-copy, code-review, design:accessibility-review (2 fixed), pre-push-gatekeeper:pre-push-gatekeeper
- Gatekeeper: pass (10/10)
- Commit: 435a9e7 feat(court-booking): member Book tab (pushed at Bryan's request; Bryan opens the PR)
- Issues: none new
- Follow-ups: checkout (013); Realtime availability

## 2026-12-10 09:30 — Review, confirm, live availability and My bookings (session 013)
- Feature: [[court-booking]] · Session: [[2026-12-10-checkout-and-my-bookings]] · Prompt: [[session-013-checkout-and-my-bookings]]
- Area(s): member, shared
- Type: feat + schema
- What changed: selection across dates → Review → Confirm (all or nothing, conflicts explained); private Realtime broadcast for availability ([[decisions#ADR-017]]); My bookings with cancel by cut-off and .ics; toasts above phone tab bar
- Files: supabase/migrations/20261210000000_checkout.sql, supabase/tests/013_checkout.test.sql, src/features/booking/**, src/areas/member/book/ReviewPage.tsx, src/areas/member/bookings/**, src/components/ui/confirm-dialog.tsx, src/components/ui/toaster.tsx, e2e/companies.spec.ts
- Schema/RLS: 2 triggers, 1 helper, 1 realtime policy, 1 RPC; see [[schema]]
- Tests: pgTAP 11 new (334 total), Vitest 7 new (228 total), E2E multi-day, race, live update, cancel by cut-off with axe
- Skills run: design:ux-copy, code-review, design:accessibility-review (4 fixed), pre-push-gatekeeper:pre-push-gatekeeper
- Gatekeeper: fail (E2E hook race from the mobile worker) → fixed → pass (10/10)
- Commit: fbd80bb feat(court-booking): review and confirm, live availability and My bookings (pushed at Bryan's request)
- Issues: [[issues#ISS-004]] built on defaults after Bryan's "ok"
- Follow-ups: archived-court bookings hidden in My bookings; staff calendar (014)

## 2026-12-10 10:00 — Staff bookings calendar, walk-ins and blocks (session 014)
- Feature: [[court-booking]] · Session: [[2026-12-10-staff-calendar]] · Prompt: [[session-014-staff-calendar]]
- Area(s): console, shared
- Type: feat + schema
- What changed: console Bookings calendar (shared grid, staff variant with names); book for a member or a walk-in (name only, non-member price); move (cancel + rebook, one transaction) and cancel; owner/admin block a time ([[decisions#ADR-018]])
- Files: supabase/migrations/20261210010000_staff_calendar.sql, supabase/tests/014_staff_calendar.test.sql, src/features/booking/staff-api.ts, src/features/booking/staff-errors.ts, src/features/booking/components/{BookingGrid,NewBookingPanel,BookingDetailPanel}.tsx, src/areas/console/bookings/**, src/app/routes.tsx, e2e/companies.spec.ts
- Schema/RLS: 1 column, 1 check, 3 RPCs, `create_booking_group` signature; see [[schema]]
- Tests: pgTAP 21 new (355 total), Vitest 8 new, E2E walk-in, move, block with axe
- Skills run: code-review, design:accessibility-review, design:ux-copy, pre-push-gatekeeper:pre-push-gatekeeper
- Gatekeeper: pass (10/10)
- Commit: 05b53cc feat(court-booking): staff bookings calendar with walk-ins, move and block (pushed after Bryan's "proceed")
- Issues: opened [[issues#ISS-018]]
- Follow-ups: move to another day; session 015 notifications

## 2026-12-10 11:30 — In-app notifications and booking reminders (session 015)
- Feature: [[notifications]] · Session: [[2026-12-10-in-app-notifications]] · Prompt: [[session-015-in-app-notifications]]
- Area(s): member, console, shared
- Type: feat + schema
- What changed: ids-only notifications for confirmed / cancelled / moved bookings and reminders (cron, 2 h ahead); bell in console and member app, live; email/SMS `Notifier` type only ([[decisions#ADR-019]])
- Files: supabase/migrations/20261210020000_notifications.sql, supabase/tests/015_notifications.test.sql, supabase/functions/_shared/notifier.ts, src/features/notifications/**, src/app/shell/{ConsoleShell,MemberShell,layouts}.tsx, src/test/setup.ts, e2e/companies.spec.ts
- Schema/RLS: 1 enum, 1 table, 3 triggers, 1 realtime policy, 2 RPCs, 1 cron job, `staff_move_booking` replaced; see [[schema]]
- Tests: pgTAP 18 new (373 total), Vitest 5 new (241 total), E2E live notification
- Skills run: design:ux-copy, code-review, design:accessibility-review (1 fixed), pre-push-gatekeeper:pre-push-gatekeeper
- Gatekeeper: fail (lint: interface → type) → fixed → pass (10/10)
- Commit: 28c0ffc feat(notifications): in-app notifications and booking reminders (pushed)
- Issues: opened [[issues#ISS-019]]
- Follow-ups: retention; email/SMS after ISS-008

## 2026-12-10 18:50 — Membership plans and memberships (session 016)
- Feature: [[memberships]] · Session: [[2026-12-10-plans-and-memberships]] · Prompt: [[session-016-plans-and-memberships]]
- Area(s): console, shared
- Type: feat + schema
- What changed: plans (4 types, sports with free hours), memberships (one at a time, assign, renew, freeze/unfreeze, cancel) via owner/admin RPCs ([[decisions#ADR-020]]); member price needs an active membership; console Members and Membership plans pages
- Files: supabase/migrations/20261210030000_memberships.sql, supabase/tests/016_memberships.test.sql (+ 009–015 test fixtures), src/features/memberships/**, src/areas/console/members/**, src/app/routes.tsx, e2e/companies.spec.ts
- Schema/RLS: 2 enums, 3 tables, 1 exclusion, 9 RPCs, 2 helpers, price audience changed; see [[schema]]
- Tests: pgTAP 35 new (408 total), Vitest 4 new (245 total), E2E sell a plan then book with axe
- Skills run: engineering:architecture (ADR-020), engineering:testing-strategy, code-review (2 fixed), design:accessibility-review, design:ux-copy, pre-push-gatekeeper:pre-push-gatekeeper
- Gatekeeper: pass (10/10)
- Commit: a0c1e64 feat(memberships): membership plans, memberships and member price (pushed)
- Issues: resolved [[issues#ISS-006]]; [[issues#ISS-017]] member price updated
- Follow-ups: session 017 member view and free hours

## 2026-12-10 21:40 — Free court hours, punch-card visits and Membership page (session 017)
- Feature: [[memberships]] · Session: [[2026-12-10-free-hours-and-membership-page]] · Prompt: [[session-017-member-membership-and-entitlements]]
- Area(s): member, shared
- Type: feat + schema
- What changed: free hours and visits used inside `create_booking_group` and given back on early cancel / club move ([[decisions#ADR-021]]); member Membership page; Review note; 7-day expiry reminder; contrast-safe button hover; local ports 573xx → 564xx
- Files: supabase/migrations/20261210040000_entitlements.sql, supabase/tests/017_entitlements.test.sql, supabase/tests/018_entitlements_concurrency.test.sql, src/areas/member/membership/**, src/features/memberships/**, src/features/notifications/**, src/areas/member/book/ReviewPage.tsx, src/components/ui/button-variants.ts, supabase/config.toml, .env.example, e2e/companies.spec.ts
- Schema/RLS: 1 enum, 1 table, 1 column, 2 private functions, 1 trigger, 2 RPCs (1 replaced), `create_booking_group` replaced, 1 cron job; see [[schema]]
- Tests: pgTAP 35 new + race (447 total), Vitest 3 new (248 total), E2E Review note + Membership page with axe
- Skills run: engineering:testing-strategy, code-review, design:accessibility-review (1 fixed), design:ux-copy, pre-push-gatekeeper:pre-push-gatekeeper
- Gatekeeper: pass (10/10)
- Commit: 5b250ed chore: local ports; 3c23407 feat(memberships): free hours (pushed)
- Issues: opened [[issues#ISS-020]]
- Follow-ups: session 018 pay at the club

## 2026-12-10 23:10 — Pay at the club: payments and refunds (session 018)
- Feature: [[payments]] · Session: [[2026-12-10-pay-at-club]] · Prompt: [[session-018-pay-at-club]]
- Area(s): console, member, shared
- Type: feat + schema
- What changed: immutable payments and refunds recorded by staff; amount owed worked out by the DB; refunds ≤ paid; moved bookings keep their payment ([[decisions#ADR-022]]); Payment section in the booking and member panels; members see paid / to pay at the club
- Files: supabase/migrations/20261210050000_payments.sql, supabase/tests/019_payments.test.sql, src/features/payments/**, src/features/booking/components/BookingDetailPanel.tsx, src/features/memberships/components/MemberPanel.tsx, src/areas/member/bookings/MyBookingsPage.tsx, src/areas/member/membership/MembershipPage.tsx, src/test/setup.ts, e2e/companies.spec.ts
- Schema/RLS: 1 enum, 2 tables, 1 column, 1 unique key, 4 RPCs, 4 private functions, immutability triggers, `staff_move_booking` replaced; see [[schema]]
- Tests: pgTAP 41 new (488 total), Vitest 4 new (252 total), E2E walk-in payment + part refund with axe
- Skills run: engineering:architecture (ADR-022), engineering:testing-strategy, code-review, design:accessibility-review, design:ux-copy, pre-push-gatekeeper:pre-push-gatekeeper
- Gatekeeper: pass (10/10)
- Commit: 2d58c52 feat(payments): pay at the club (pushed)
- Issues: [[issues#ISS-004]] note added
- Follow-ups: paid/unpaid on calendar cells; payments report (024); screenshot

## 2026-12-10 23:59 — Gym check-in at the front desk (session 020)
- Feature: [[gym-check-in]] · Session: [[2026-12-10-front-desk-check-in]] · Prompt: [[session-020-front-desk-check-in]]
- Area(s): console
- Type: feat + schema
- What changed: `check_ins` + `check_in` RPC (active membership with the gym, punch-card visit, once a club day, gym feature gate, [[decisions#ADR-023]]); phone-first Check-in page with reasons and today's list; nav item when the gym is on
- Files: supabase/migrations/20261210060000_check_ins.sql, supabase/tests/020_check_ins.test.sql, src/features/check-ins/**, src/areas/console/check-in/CheckInPage.tsx, src/app/shell/nav.ts, src/app/routes.tsx, e2e/companies.spec.ts
- Schema/RLS: 1 table, 3 RPCs, 2 private functions; see [[schema]]
- Tests: pgTAP 24 new (512 total), Vitest 3 new (255 total), E2E check-in at 360px with axe
- Skills run: design:ux-copy, code-review, design:accessibility-review, pre-push-gatekeeper:pre-push-gatekeeper
- Gatekeeper: pass (10/10)
- Commit: de088b0 feat(gym-check-in): front-desk gym check-in (pushed)
- Issues: none new
- Follow-ups: hide free hours for the gym in the plan panel; undo check-in

## 2026-12-11 01:30 — Coaches, weekly hours and lessons (session 021)
- Feature: [[coaches-and-lessons]] · Session: [[2026-12-11-coaches-and-lessons]] · Prompt: [[session-021-coaches-and-lessons]]
- Area(s): console, member, shared
- Type: feat + schema
- What changed: coaches, weekly hours and lesson types (owner/admin); a lesson books the coach and a court in one transaction at the lesson price ([[decisions#ADR-024]]); member Coaches tab (hidden with no coaches); coach "My lessons"; lesson moves refused
- Files: supabase/migrations/20261211000000_coaches_lessons.sql, supabase/tests/021_coaches_lessons.test.sql, src/features/coaches/**, src/areas/console/coaches/**, src/areas/member/coaches/**, src/areas/member/book/BookPage.tsx, src/app/routes.tsx, src/app/shell/nav.ts, src/test/setup.ts, supabase/seed.sql, e2e/**
- Schema/RLS: 3 tables, 2 columns, 1 exclusion, 1 trigger, 6 RPCs, 4 private functions, 1 bookings policy; see [[schema]]
- Tests: pgTAP 26 new (538 total), Vitest 4 new (259 total), E2E book a lesson + coach view with axe
- Skills run: engineering:code-review (2 fixed), design:accessibility-review (1 fixed), design:ux-copy (1 fixed), pre-push-gatekeeper:pre-push-gatekeeper
- Gatekeeper: pass (10/10)
- Commit: 212b6e4 feat(coaches): coaches and lessons (pushed)
- Issues: none new
- Follow-ups: coach name on bookings; front desk books lessons; move a lesson. Also planned [[session-026-backups]] (Bryan's request)

## 2026-12-11 02:40 — Classes, open plays and waitlists (session 022)
- Feature: [[classes-and-open-plays]] · Session: [[2026-12-11-classes-and-waitlists]] · Prompt: [[session-022-sessions-and-waitlists]]
- Area(s): console, member, shared
- Type: feat + schema
- What changed: sessions with capacity, weekly repeat and court hold; join/leave under a row lock, waitlist auto-promote + notification ([[decisions#ADR-025]]); console Classes & open plays; member Open plays tab
- Files: supabase/migrations/20261211010000_club_sessions.sql, supabase/tests/022_club_sessions.test.sql, supabase/tests/023_club_sessions_concurrency.test.sql, src/features/sessions/**, src/areas/console/sessions/**, src/areas/member/open-plays/**, src/features/coaches/components/BookTabs.tsx, src/features/notifications/**, src/app/**, e2e/companies.spec.ts
- Schema/RLS: 2 enums, 2 tables, 2 columns, 2 notification kinds, 6 RPCs, 2 private functions, 1 trigger, `get_my_notifications` replaced; see [[schema]]
- Tests: pgTAP 29 new (567 total) incl. a two-connection race, Vitest 3 new (262 total), E2E join/waitlist/promote with axe
- Skills run: engineering:code-review, design:accessibility-review (3 fixed), pre-push-gatekeeper:pre-push-gatekeeper
- Gatekeeper: pass (10/10)
- Commit: 83c9c9f feat(sessions): classes and open plays (local; push after Bryan's OK on the defaults)
- Issues: opened [[issues#ISS-021]]
- Follow-ups: session payments; sessions in My bookings; edit a session

## 2026-12-11 03:40 — Club feed and announcements (session 023)
- Feature: [[feed]] · Session: [[2026-12-11-club-feed]] · Prompt: [[session-023-club-feed]]
- Area(s): console, member
- Type: feat + schema
- What changed: feed posts (plain text + photo), staff roles post, owner/admin pin, archive never deletes ([[decisions#ADR-026]]); console Feed; member Feed tab
- Files: supabase/migrations/20261211020000_feed.sql, supabase/tests/024_feed.test.sql, src/features/feed/**, src/areas/console/feed/**, src/areas/member/feed/**, src/features/coaches/components/BookTabs.tsx, src/app/**, src/test/setup.ts, e2e/companies.spec.ts
- Schema/RLS: 1 table, 3 RPCs, 1 private + 1 public helper, 1 bucket, 3 storage policies; see [[schema]]
- Tests: pgTAP 16 new (583 total), Vitest 3 new (265 total), E2E post → member reads it, markup stays text, with axe
- Skills run: engineering:code-review, design:accessibility-review (via axe + manual), design:ux-copy (manual), pre-push-gatekeeper:pre-push-gatekeeper
- Gatekeeper: pass (10/10)
- Commit: 46a05f5 feat(feed) (local; push after Bryan's OK on who can post)
- Issues: none new
- Follow-ups: delete removed photos from storage

## 2026-12-11 05:10 — Company dashboard and reports (session 024)
- Feature: [[reports-and-dashboards]] · Session: [[2026-12-11-company-dashboard-and-reports]] · Prompt: [[session-024-company-dashboard-and-reports]]
- Area(s): console, shared
- Type: feat + schema
- What changed: per-club report functions with role checks, money only for owner/admin ([[decisions#ADR-027]]); console dashboard; Reports page with range, CSV export (formula-safe) and print; side menu scrolls
- Files: supabase/migrations/20261211030000_reports.sql, supabase/tests/025_reports.test.sql, src/features/reports/**, src/areas/console/ConsoleHomePage.tsx, src/areas/console/reports/**, src/app/shell/{nav,layouts,ConsoleShell}.ts(x), src/app/routes.tsx, src/index.css, e2e/companies.spec.ts
- Schema/RLS: 4 RPCs, 3 private helpers; no new tables; see [[schema]]
- Tests: pgTAP 19 new (602 total), Vitest 7 new (272 total), E2E dashboard + CSV export with axe
- Skills run: engineering:code-review (2 fixed, 1 tracked), design:accessibility-review (axe + manual), pre-push-gatekeeper:pre-push-gatekeeper
- Gatekeeper: pass (10/10)
- Commit: 6a8087f feat(reports) (local; push after Bryan's OK on who sees revenue)
- Issues: opened [[issues#ISS-022]]
- Follow-ups: payments report per method; platform dashboard (025)

## 2026-12-11 06:30 — Platform dashboard and audit log viewer (session 025)
- Feature: [[reports-and-dashboards]], [[audit-log]] · Session: [[2026-12-11-platform-dashboard-and-audit-viewer]] · Prompt: [[session-025-platform-dashboard-and-audit-viewer]]
- Area(s): admin, console
- Type: feat + schema
- What changed: super-admin platform figures; audit log viewer for super admin (all) and club owner/admin (own club), names and typed text hidden ([[decisions#ADR-028]]); milestone [[tech-debt]] list
- Files: supabase/migrations/20261211040000_platform_reports.sql, supabase/tests/026_platform_reports.test.sql, src/features/{audit,platform}/**, src/areas/admin/{AdminHomePage,AuditLogPage}.tsx, src/areas/console/settings/{AuditLogSettingsPage,ConsoleSettingsLayout}.tsx, src/app/routes.tsx, e2e/companies.spec.ts
- Schema/RLS: 2 RPCs; no new tables; see [[schema]]
- Tests: pgTAP 13 new (615 total), Vitest 3 new (275 total), E2E audit filters + owner view with axe
- Skills run: engineering:code-review, design:accessibility-review (axe + manual), engineering:tech-debt, pre-push-gatekeeper:pre-push-gatekeeper
- Gatekeeper: pass (10/10)
- Commit: d0d0b07 feat(platform) (pushed)
- Issues: none new
- Follow-ups: tech-debt phase 1 with session 026

## 2026-12-11 12:30 — Backups: download, Google Drive and schedule (session 026)
- Feature: [[backups]] · Session: [[2026-12-11-backups]] · Prompt: [[session-026-backups]]
- Area(s): admin, shared
- Type: feat + schema + security
- What changed: super-admin backups, downloaded or sent to Google Drive, for all companies or one; data-only files locked with a passphrase; secrets in Vault; pg_cron schedule (daily 03:00 Asia/Manila, keep 14); history; restore script and runbook ([[decisions#ADR-029]])
- Files: supabase/migrations/20261211050000_backups.sql, supabase/tests/027_backups.test.sql, supabase/functions/{backup-export,backup-run,google-drive-connect,google-drive-callback,_backup}/**, supabase/functions/_shared/{backup-*,google-drive,backups.test}.ts, src/features/backups/**, src/areas/admin/BackupsPage.tsx, scripts/restore-backup.mjs, README.md, supabase/config.toml, e2e/companies.spec.ts
- Schema/RLS: 2 tables + 1 private table, 6 admin RPCs, 9 service RPCs, Vault secrets, 1 cron job; see [[schema]]
- Tests: pgTAP 20 new, Vitest 12 new (287 total), E2E downloads + history with axe light/dark; restore dry run
- Skills run: engineering:code-review (manual checklist), design:accessibility-review (axe + manual), design:ux-copy (manual), pre-push-gatekeeper:pre-push-gatekeeper
- Gatekeeper: fail (pgTAP saw a passphrase left by E2E) → fixed → pass (10/10)
- Commit: 57f0929 feat(backups) (pushed)
- Issues: none new; tech-debt row 12 (in-memory backup)
- Follow-ups: connect a real Google account on staging; deploy-checklist

## 2026-12-11 16:30 — Company quick links (small change)
- Feature: [[super-admin-companies]] · Session: n/a (Bryan's request in the thread)
- Area(s): admin
- Type: feat
- What changed: "Links" button per company on `/admin/companies` with copyable member app (`/c/<slug>`) and staff console (`/app/<slug>`) links; signed-out visitors sign in first and land in that club
- Files: src/features/companies/components/CompanyLinksDialog.tsx, src/features/companies/links.ts, src/areas/admin/CompaniesPage.tsx (+ test)
- Schema/RLS: none
- Tests: Vitest 1 new
- Skills run: code-review (manual), accessibility-review (labelled copy fields, dialog focus via Radix), pre-push-gatekeeper:pre-push-gatekeeper
- Gatekeeper: pass (10/10)
- Commit: see git log (pushed on feat/backups, PR 12)
- Issues: platform subscriptions questions asked (plans, recording payments, due reminders, auto-suspend) → [[issues#ISS-005]]
- Follow-ups: subscriptions session after Bryan's answers

## 2026-12-11 17:30 — Platform subscriptions (session 027)
- Feature: [[super-admin-companies]] · Session: [[2026-12-11-platform-subscriptions]]
- Area(s): admin, console, shared
- Type: feat + schema
- What changed: platform plans; one plan per company; super admin records payments (plan price from the DB, paid until + one cycle, immutable); reminders to owners/admins 7/1/0/−1 days + console banner; overdue list with Suspend/Reactivate; auto-suspend switch (off, grace 7) ([[decisions#ADR-030]])
- Files: supabase/migrations/20261211060000_platform_subscriptions.sql, supabase/tests/028_platform_subscriptions.test.sql, supabase/tests/015_notifications.test.sql, src/features/subscriptions/**, src/areas/admin/SubscriptionsPage.tsx (+ test), src/features/notifications/**, src/app/shell/{layouts,nav}.ts(x), src/app/routes.tsx, src/test/setup.ts, e2e/companies.spec.ts
- Schema/RLS: 3 tables, 2 enums, 2 columns on notifications + 1 on organizations, 6 RPCs, 1 private job, 1 cron job, `get_my_notifications` replaced; see [[schema]]
- Tests: pgTAP 29 new, Vitest 6 new, E2E plan → payment with axe
- Skills run: code-review (manual checklist: tenancy, money from DB, immutability, RLS), accessibility-review (labels, status text + icon, banner role=status, axe), pre-push-gatekeeper:pre-push-gatekeeper
- Gatekeeper: fail (old notifications column test, E2E cleanup FK, audit count scope; one axe mid-animation flake) → fixed → pass (10/10)
- Commit: see git log on feat/platform-subscriptions (pushed)
- Issues: [[issues#ISS-005]] partly resolved
- Follow-ups: plan limits; email reminders after ISS-008; online payment after ISS-001


## 2026-12-11 17:50 — Super admin opens club links as support view (small change)
- Feature: [[super-admin-companies]] · Session: [[2026-12-11-platform-subscriptions]]
- Area(s): admin, shared
- Type: feat
- What changed: a super admin opening `/c/<slug>` or `/app/<slug>` of a club they don't belong to goes to that club's read-only support view (logged, [[decisions#ADR-011]]) instead of "no access"; Links dialog says so; E2E waits for the New company button before axe (flake fix)
- Files: src/features/support/OpenClubAsSupport.tsx (+ test), src/features/auth/guards.tsx, src/app/routes.tsx, src/features/companies/components/CompanyLinksDialog.tsx, e2e/companies.spec.ts
- Schema/RLS: none (support view rules unchanged; no club role for the super admin)
- Tests: Vitest 2 new
- Skills run: code-review (manual), accessibility-review (manual), pre-push-gatekeeper:pre-push-gatekeeper
- Gatekeeper: fail (axe caught a button mid-fade) → fixed → pass (10/10)
- Commit: see git log on feat/platform-subscriptions (pushed)
- Issues: none; write access for the super admin stays [Confirm] (ISS-005)
- Follow-ups: none

## 2026-12-11 19:30 — Club owners manage their people; coach, court and lesson limits
- Feature: [[super-admin-companies]] · Session: [[2026-12-11-club-user-management]]
- Area(s): console, admin, shared
- Type: feat + schema + security
- What changed: owner/admin of an active club add people, change roles, remove/restore access (never owners, never themselves) via the same Edge Function and RPCs; super admin sets max coaches, courts and areas, lesson types; triggers enforce them; console Staff & roles shows limits and manages people ([[decisions#ADR-031]])
- Files: supabase/migrations/20261211070000_club_user_management.sql, supabase/tests/{006,029}_*.test.sql, supabase/functions/{_shared/add-org-user*,admin-add-org-user/index}.ts, src/areas/console/settings/StaffSettingsPage.tsx, src/features/company-users/**, src/features/companies/**, src/lib/limit-errors.ts, src/features/{coaches,facilities}/api.ts, e2e/companies.spec.ts, CLAUDE.md §2.7/§5.4/§5.5/§7.1
- Schema/RLS: 3 columns, 3 triggers, 4 private + 1 public function, 5 RPCs replaced; table RLS unchanged; see [[schema]]
- Tests: pgTAP 26 new (029) + 006 updated; Vitest staff page 3, limits, handler, form; E2E owner add at a full club with axe
- Skills run: code-review (manual checklist: tenancy, owner escalation, self-change, suspended club, limit races), accessibility-review (labels, list, alerts, axe), pre-push-gatekeeper:pre-push-gatekeeper
- Gatekeeper: fail (duplicate E2E variable) → fixed → pass (10/10)
- Commit: see git log on feat/club-user-management (local; push after Bryan's ok)
- Issues: [[issues#ISS-016]] note
- Follow-ups: owner MFA [Confirm]

## 2026-12-17 04:15 — Backups brought level with the hotel app (session 029)
- Feature: [[backups]] · Session: [[2026-12-17-backups-parity]]
- Area(s): admin, shared
- Type: fix + schema
- What changed: subscriptions added to backups and restore; failed scheduled runs recorded, 3 tries per slot, page notice; connected account, folder link, Reconnect; new client ID drops the old sign-in; set-up steps say "In production" ([[decisions#ADR-032]])
- Files: supabase/migrations/20261217000000_backups_parity.sql, supabase/tests/030_backups_parity.test.sql, supabase/functions/{_shared,_backup,google-drive-callback}/**, scripts/restore-backup.mjs, src/areas/admin/BackupsPage.tsx (+ test), src/features/backups/**, e2e/companies.spec.ts
- Schema/RLS: 1 column, 1 private function, 1 trigger replaced (address kept out of the audit log), 5 functions replaced; RLS unchanged; see [[schema]]
- Tests: pgTAP 17 new (707 total), Vitest 313 total, E2E checks the all-companies file; trial restore of three files
- Skills run: engineering:code-review, design:accessibility-review, pre-push-gatekeeper:pre-push-gatekeeper
- Gatekeeper: fail (axe measured a card mid-fade) → fixed the wait → pass (10/10)
- Commit: 01cdff6 fix(backups) (local — Bryan pushes)
- Issues: opened [[issues#ISS-023]]
- Follow-ups: real Google account on staging
