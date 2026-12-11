---
type: memory
tags: [core]
created: 2026-12-02
updated: 2026-12-02
---
# Memory — Lifestyle Club SaaS
> Living summary. Revise sections in place; don't append duplicates. See [[Home]].

## Overview
Multi-tenant SaaS for clubs. Super Admin (Bryan) manages many companies; each company runs lifestyle features (Gym, Tennis, Pickleball; extensible) with memberships and online booking. Member app tabs: Book, Coaches, Open Plays, Feed.

## Tech Stack
React 18.3 + TS 5.9 (strict), Vite 8, React Router 7, Tailwind v4 + shadcn/ui, TanStack Query, RHF + Zod 4, Supabase (Postgres, Auth, RLS, Storage, Edge Functions, pg_cron, Realtime), Vercel. Versions pinned exactly ([[decisions#ADR-006]]). Local Supabase on ports 564xx (API 56421, DB 56422; moved from 573xx on 2026-12-10 because Windows reserved that range) via `npm run db:start`. Quality gate: `npm run pre-push-gatekeeper` (9 checks, no skips).

## Tenancy & Roles
One deployment + one Supabase project (plus staging). `org_id` on every tenant table and RLS policy from migration 1. Platform role `super_admin`; company roles owner/admin/staff/coach/member [Confirm].
**ADR-005:** only super admin adds users to a company (no self-signup, no owner invites; Auth signups disabled); `organizations.max_users` enforced by a DB trigger; super admin enables features per company via `org_features`, disabled = hidden in UI + blocked by RLS, never deleted. Open details: [[issues#ISS-009]].

## Company Subscription Model
`organizations.status` + `paid_until`; suspended = read-only + neutral page, never data loss. Platform pricing [Confirm].

## Architecture & Schema (summary)
See [[schema]]. Built: tenancy core (session 002): profiles, platform_admins, facility_types, organizations, org_members, org_features, `my_orgs()` RPC, user-limit trigger. Super admin needs MFA (aal2) in the DB. Session 005: append-only `audit_log` + `log_support_view()` (attach `private.audit_row_change` to new privileged tables; server code sets `app.actor_id`). ISS-014 fix: super admin reads company people only with `has_support_access(org_id)` (logged support visit, 30 min) ([[decisions#ADR-011]]). Session 006: company writes only via `admin_*` RPCs; slug and currency fixed after creation; edit version token refuses stale saves. Session 007: users added only via Edge Function `admin-add-org-user` (caller JWT; service role only for lookup/invite/rate limit, [[decisions#ADR-012]]); support view at `/admin/companies/:id/support`; run `npm run functions:serve` locally. Session 008: `org_settings` (branding + booking rules, owner/admin via RPCs), `branding` bucket, `BrandScope` applies the brand colour with a 4.5:1 guard. Session 009: `facilities`, `resources`, `resource_blocks` (no overlapping blocks), RLS gated by `org_feature_enabled`; `facility_types.config` describes courts and their details ([[decisions#ADR-013]]); club-time helpers in `src/lib/zoned-time.ts` (date-fns-tz). Session 010: `operating_hours`, `price_rules`, `slot_minutes`; `quote_price` is the only price source (per minute, court beats facility, unpriced = not bookable, [[decisions#ADR-014]]); slot generator `src/lib/slots.ts`. Session 011: `bookings` + `booking_groups`, exclusion `bookings_no_overlap`; bookings only via `create_booking_group` (all or nothing, confirmed at once until payments, [[decisions#ADR-015]]); `get_availability` has no names; `cancel_booking`; cron expires pending holds. Session 012: `get_booking_day` gives the member grid in one call ([[decisions#ADR-016]]); Book tab at `/c/:orgSlug/book` (`src/features/booking`). Session 013: Review/confirm, private Realtime broadcast `availability:<org_id>` ([[decisions#ADR-017]]), `get_my_bookings`, My bookings with cancel and .ics. Session 014: staff calendar `/app/:orgSlug/bookings` (`staff_*` RPCs, walk-ins by name in `booking_groups.guest_name`, move = cancel + rebook, [[decisions#ADR-018]]). Session 020: `check_ins` (one per member per club day) via `check_in` RPC (staff roles, gym on, membership locked, punch card visit used; refusal reason in the error hint); console `/app/:orgSlug/check-in` ([[decisions#ADR-023]]). Session 018: `payments`/`refunds` immutable (trigger), recorded only via `record_payment` (owner/admin/staff, exact amount owed from the DB, row lock) and `record_refund` (owner/admin, reason, ≤ left); `booking_groups.payment_group_id` keeps a moved booking with its payment; `get_payment_states`, `get_payment_history` ([[decisions#ADR-022]]); Payment section in console panels; `src/test/setup.ts` mocks the payments API. Session 017: `entitlement_usage` ledger; free hours (per sport, club month) and punch-card visits used inside `create_booking_group` (membership row locked), given back on early cancel / club move ([[decisions#ADR-021]]); member Membership page; 7-day expiry reminder. Session 016: `membership_plans`, `membership_plan_features`, `memberships` (one at a time per person, owner/admin RPCs, freeze adds days, [[decisions#ADR-020]]); member price only with an active membership; console Members + Membership plans pages; pgTAP fixtures give test members a membership. Session 025: `platform_overview()` (super admin, MFA) on `/admin`; `get_audit_log()` (invoker, RLS; hides names and typed text) at `/admin/audit-log` and club Settings → Audit log ([[decisions#ADR-028]]). Session 024: report functions `report_today/courts/revenue/memberships` (role check first, money only owner/admin/support; revenue = payments − refunds by club day), console dashboard + `/app/:orgSlug/reports` with CSV/print ([[decisions#ADR-027]]). Session 023: `feed_posts` (plain text, no HTML; photo in public `feed` bucket under the club folder), staff roles post, owner/admin pin; console + member Feed ([[decisions#ADR-026]]). Session 022: `club_sessions` + `session_attendees`; join/leave under a session row lock, waitlist auto-promote with notification, court held by a tied block ([[decisions#ADR-025]]); console Classes & open plays, member Open plays tab. Session 021: `coaches`, `coach_availability`, `lesson_types`; a lesson = court booking + `coach_id` via `book_lesson` (all or nothing, coach exclusion, lesson price, no free hours), `coach_my_lessons`; console/member Coaches pages ([[decisions#ADR-024]]). Session 026: backups ([[decisions#ADR-029]]): `backup_settings`/`backup_runs` (super admin only), secrets in Vault (write-only), encrypted data-only files (`.lcbackup`, AES-GCM + passphrase) from Edge Function `backup-export`; Google Drive via `drive.file` OAuth (PKCE) and `google-drive-connect/callback`; pg_cron `backup-tick` + pg_net → `backup-run`; `/admin/backups`; restore via `scripts/restore-backup.mjs` (staging first). Session 015: `notifications` (ids only, text built at read time), bell in console + member top bars, reminder cron, private topic `notifications:<user_id>` ([[decisions#ADR-019]]); shared test setup mocks the notifications API.

## Booking & Money Rules
Price computed server-side from `price_rules`. Money `numeric(12,2)`, currency per company (default PHP [Confirm]). Timezone per company (default Asia/Manila [Confirm]). v1 is pay at the club: staff record payments, owner/admin refunds, immutable rows ([[decisions#ADR-022]]). Online payment provider [Confirm] (ISS-001).

## Security & Data Privacy
RLS default deny, org-scoped helpers, members never see who booked a slot. Auth: email + password only, sign-ups off, MFA (TOTP) enforced for super admin in the DB and UI, per-device sign-out, generic auth errors. Local test accounts in `supabase/seed.sql` (incl. `ops@` second super admin and club-less `e2e-owner@`/`e2e-member@` for the companies E2E). RA 10173 [Confirm jurisdiction]. MFA for super_admin (+ owners [Confirm]).

## UI/Theme
Consoles: Supabase Studio-style (icon rail, contextual sidebar, ⌘K, dense tables), light/dark/system toggle. Look: soft analytics dashboards (white rounded cards, KPI trend pills, blue `#2563EB` primary + amber/ink/green chart palette) per ![[ui-ref-dashboard-blue.png|250]]; forms/settings/detail pages copy the Supabase Studio settings pattern ![[ui-ref-settings-form-supabase.png|250]]. Tokens in `CLAUDE.md` §6.6, patterns §6.7–6.8 ([[decisions#ADR-009]]). Built in session 004: tokens in `src/index.css`, light default ([[decisions#ADR-010]]), shells in `src/app/shell`, kit in `src/components/ui` (KPI, trend pill, charts with data tables, settings panels, DataTable, SidePanel), preview at `/ui-kit` in test builds. Member booking follows ![[court-booking-reference.png|250]] — see [[court-booking]].

## Conventions
Conventional Commits; branches `feat/<feature>-<short>`; migrations only; regenerate types after each migration.
**Bryan pushes and opens every PR. Claude commits locally only and hands over PR text.**

## Features (status)
[[platform-foundation]] in progress (sessions 001 and 002 done). [[auth-and-roles]] in progress (session 003 done: sign-in, MFA for super admin, role routing). [[design-system-and-theme]] in progress (session 004 done: tokens, light/dark theme, console + member shells, kits). [[audit-log]] done (sessions 005, 025). [[super-admin-companies]] in progress (sessions 006–007 done: companies, features, max users, suspend/archive, company users, support view, read-only Staff & roles). [[company-settings]] in progress (session 008 done: branding, logo, booking rules, locale read-only). [[facilities-and-resources]] in progress (session 009 done: facilities, courts, blocks). [[pricing-and-hours]] in progress (session 010 done). [[court-booking]] in progress (sessions 011 engine, 012 Book tab, 013 checkout and My bookings, 014 staff calendar done). [[notifications]] in progress (session 015 in-app done). [[memberships]] in progress (sessions 016–017 done). [[payments]] in progress (session 018 pay at the club done; 019 online checkout blocked on ISS-001). [[gym-check-in]] done (session 020). [[coaches-and-lessons]] core done (session 021). [[classes-and-open-plays]] core done (session 022). [[feed]] core done (session 023). [[reports-and-dashboards]] done (sessions 024–025). Milestone tech debt: [[tech-debt]]. [[backups]] done (session 026; real Google account test pending). Everything else planned. Build order: [[session-plan]].

## Decisions (short)
- [[decisions#ADR-001]] Single multi-tenant deployment with org_id everywhere.
- [[decisions#ADR-002]] DB exclusion constraint prevents double-booking.
- [[decisions#ADR-003]] Bryan owns push/PR on every build.
- [[decisions#ADR-004]] Studio-style consoles, light/dark tokens.
- [[decisions#ADR-005]] Super admin controls company users, user limits, enabled features.
- [[decisions#ADR-006]] Toolchain pinned for React 18; local ports 564xx (were 573xx).
- [[decisions#ADR-008]] Non-admin roles read companies via `my_orgs()`; super admin needs MFA; private schema for internals.
- [[decisions#ADR-009]] Dashboard look (white cards, trend pills, blue + amber charts) and Studio settings pattern for forms.
- [[decisions#ADR-010]] Light theme by default; `/ui-kit` preview only in test builds.
- [[decisions#ADR-011]] Support visits gate super admin reads of company people; company slug and currency fixed.
- [[decisions#ADR-012]] Add-user Edge Function forwards the caller's JWT; service role only for lookup, invite, rate limit.
- [[decisions#ADR-013]] Facility types describe their resources in config; new type = catalogue row.
- [[decisions#ADR-014]] Prices only from `quote_price`: per minute, most specific rule wins, unpriced time not bookable.
- [[decisions#ADR-015]] Bookings in one transaction, all or nothing; locks + exclusion constraint.
- [[decisions#ADR-016]] Booking grid from one DB call (`get_booking_day`).
- [[decisions#ADR-017]] Live availability via private Realtime broadcast (no names).
- [[decisions#ADR-019]] Notifications store ids only; reminders by cron.
- [[decisions#ADR-020]] One membership at a time; owner/admin RPCs; member price needs an active membership.
- [[decisions#ADR-021]] Free hours/visits used in the booking transaction; ledger with give-backs.
- [[decisions#ADR-022]] Pay at the club: immutable payments/refunds, amount owed from the DB, refunds ≤ paid.
- [[decisions#ADR-023]] Gym check-in once per club day, decided in the DB.
- [[decisions#ADR-024]] Lessons are court bookings with a coach; one transaction, coach exclusion.
- [[decisions#ADR-025]] Session places under a row lock; waitlist auto-promotes; courts held by blocks.
- [[decisions#ADR-026]] Feed posts are plain text with safe links; photos re-encoded, public bucket.
- [[decisions#ADR-027]] Reports from per-club functions with a role check; money from payments minus refunds.
- [[decisions#ADR-028]] Platform figures super-admin only; audit viewer through RLS, typed text hidden.
- [[decisions#ADR-029]] Backups: encrypted data-only files, super admin only, secrets in Vault, Drive `drive.file`, pg_cron schedule, restore by script on staging first.
- [[decisions#ADR-018]] Walk-ins by name only (non-member price); staff move = cancel + rebook in one transaction.

## Known Issues
See [[issues]]. Open questions ISS-001…009; ISS-010 hosted projects not created; ISS-011 React 19 upgrade later; ISS-012 bundle split later; ISS-013 audit retention [Confirm]. ISS-014 resolved 2026-12-09. ISS-015 invite/limit race (low); ISS-016 last owner can be demoted [Confirm]; ISS-017 pricing defaults [Confirm]; ISS-018 walk-in rules [Confirm]; ISS-019 reminder timing (2 h, ok'd). ISS-006 resolved 2026-12-10. ISS-020 member tab bar tight at 375px. ISS-021 session payments not recordable yet [Confirm]. ISS-022 dashboard owed scan grows with history (low).

## Next Steps
1. 2026-12-11 check: origin/main stops at session 014 (PR #8); branches 015–026 are pushed but not merged (Bryan thought they were). PR #9 merged 021 into `feat/gym-check-in` (stack 015–021 not yet in main, 2026-12-11). 022 on `feat/classes-open-plays` from that branch. Sessions 001–010 on main. 011 (`feat/court-booking-engine`), 012 (`feat/court-booking-grid`) and 013 (`feat/court-booking-checkout`) pushed as a stack; 014 (`feat/court-booking-staff`) and 015 (`feat/notifications-in-app`) 016 (`feat/memberships-plans`), 017 (`feat/memberships-entitlements`) 018 (`feat/payments-pay-at-club`) 020 (`feat/gym-check-in`) and 021 (`feat/coaches-lessons`) pushed. Bryan opens the PRs and merges in order.
2. Confirm: console default theme ([[decisions#ADR-010]]), ISS-009 (members count toward max users?), ISS-016 (protect last owner?), ISS-017 (parts of day, member price, unpriced time, peak split), ISS-003 (who changes time zone/currency), ISS-004 (booking-rule defaults: built 14 d / 24 h / 2 h / multi-day off / 10 min; booking status, all-or-nothing, cancel, daily limit, booking for others), owner MFA, ISS-013 audit retention.
3. All 26 planned sessions built (019 waits for the payment provider, ISS-001). 026 on `feat/backups` (stacked on `feat/reports-platform`). Next: merge the stack, follow [[deploy-checklist]], create hosted projects (ISS-010), connect a real Google account on staging for backups.

## My Preferences & Corrections
- Bryan pushes and creates the PR on each build.
- Premium, mobile-first, accessible UI; subtle transform/opacity animations; respect reduced motion.
- 2026-12-03: after each session, Claude pushes the branch and sends the PR link; Bryan merges (never Claude).
- 2026-12-10: Bryan answered "ok" to the ISS-004 booking defaults and said to start session 013; treat as go-ahead, keep flagged as defaults.
- 2026-12-10: Bryan said "ok" to ISS-006/016 defaults: plan types monthly, annual, day pass, punch card; per-sport access + free court hours/month (class credits later); member price only with an active membership; freeze adds frozen days to the end date; one price per plan, no proration/refunds until 018. Also ok to ISS-019 (2 h reminder).
- 2026-12-10: Bryan approved all six session 017 defaults: free hours reset on the 1st (club month); free hours used first, rest at member price; cancel before cut-off gives them back, late cancel/no-show uses them; one punch-card visit per booking; front-desk bookings use them too; expiry reminder 7 days before the end.
- 2026-12-10: Bryan said "approve them all" to the six session 018 payment defaults (relayed by the coordinator): pay at the club only; owner/admin/front desk record payments, owner/admin refunds; methods cash, card at desk, e-wallet, bank transfer + optional reference; full amount only; bookings stay confirmed at once with paid/unpaid shown; payments and refunds immutable, refunds ≤ paid.
- 2026-12-10: Bryan said "yes" to the four session 020 check-in defaults: find member by name/email (no QR); active membership that includes the gym (frozen/expired/cancelled refused with reason); punch card uses one visit per check-in; one check-in per member per club day.
- 2026-12-11: Bryan said "ok to take all four" session 026 backup defaults: passphrase-locked files; super admin only; daily 03:00 Asia/Manila, keep 14; data only (no photos/logos).
- 2026-12-10: Bryan asked for a Backups page like his other app: download now, scheduled backups to Google Drive (OAuth setup, folder, schedule, retention, history, manual restore), choice of all companies or one; free Vercel and Supabase plans only (Edge Functions + pg_cron). Planned as session 026 ([[session-026-backups]]), the final session.
- 2026-12-11: Bryan said "please proceed to next session" while the four session 024 report defaults were pending; taken as go-ahead (same as 2026-12-10 precedent): owner/admin see money, reports, CSV; front desk counts only, no amounts; coaches neither; revenue = payments − refunds by club day; court use = booked or held / open hours; reports default last 30 days, range ≤ 1 year.
- 2026-12-11: Bryan said "approve them all" to the five session 023 feed defaults: owner/admin/front desk post, coaches and members read; owner/admin pin and archive any, front desk only their own; plain text with links + one photo (no formatting); photos JPG/PNG/WebP ≤ 5 MB, location removed; no notification for new posts.
- 2026-12-11: Bryan said "ok" to the six session 022 defaults (owner/admin schedule, weekly repeat; one price per person paid at the club; any active member joins; full → waitlist, first in line moves in automatically + notified; leaving follows the cut-off; a session on a court holds it) and to logging session payments as ISS-021 for later.
- 2026-12-11: Bryan said "yes" to the five session 021 defaults: a lesson also books a court (both in one step, all or nothing); coaches are org members with the coach role (super admin adds them), owner/admin set profile, weekly availability and lesson types; one price per lesson type incl. court time, paid at the club; coaches see only their own lessons and students, no booking/changes in v1; lesson cancel follows the club cut-off.
- 2026-12-10: Bryan said "proceed to next session" after the walk-in question; taken as go-ahead on ISS-018 defaults.
- 2026-12-10: Bryan said "ok" to no drag-to-move on the staff calendar (move from the booking panel).
- 2026-12-09: Bryan asked Claude to push each finished session branch and keep running the next sessions in order until a limit; stop and ask on [Confirm], auth, permissions or money.
- 2026-12-03: only the super admin adds company users, sets each company's max users, and chooses each company's features (ADR-005).
- 2026-12-03: dashboards follow the three analytics references (colours and card style); forms and settings copy Supabase Studio's settings layout (ADR-009).
