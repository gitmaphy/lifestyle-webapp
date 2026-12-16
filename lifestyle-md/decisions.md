---
type: decisions
tags: [core, type/decision]
created: 2026-12-02
updated: 2026-12-03
---
# Decisions
> Short ADR-style entries. Template: [[tpl-decision]].

## ADR-031
**2026-12-11 — Club owners and admins manage their people; super admin sets more limits**
- Context: Bryan asked to move adding people (and coaches) to the club owner, with limits set by the super admin for people, coaches, lessons and courts. Replaces item 1 of [[decisions#ADR-005]] (only super admin adds users); items 2 and 3 (user limit, features) stay.
- Decision: the add-person Edge Function and the member RPCs accept the super admin (MFA) or an owner/admin of an active club (`private.require_org_user_manager`). Club-side callers can't give or change the owner role, can't change an owner's role or access, and can't change their own row (`private.check_club_side_change`); the pre-check gets the role so no invite is sent for a refused owner. Table RLS on `org_members` stays super-admin only. New nullable limits `max_coaches`, `max_courts` (all active resources), `max_lesson_types`, written only in `admin_upsert_company`; triggers lock the company row and refuse a new or restored active row at the limit (hints `org_<kind>_limit_reached`); `org_limits()` shows used / max to owner/admin and the super admin.
- Consequences: a club can't take itself over (owners stay with the super admin), which also covers [[issues#ISS-016]] from the club side. Owners have no MFA yet ([Confirm], CLAUDE.md §7.1); account-exists is visible to a club owner adding an email that already has an account (rate limited, 30 per 10 min). Lowering a limit removes nothing.

## ADR-030
**2026-12-11 — Platform subscriptions: plans, hand-recorded payments, reminders, optional auto-suspend**
- Context: session 027; Bryan said "ok" to the four defaults ([[issues#ISS-005]]).
- Decision: platform-global `platform_plans` (price, currency, monthly / every 3 months / yearly); one plan per company (`organizations.platform_plan_id`). Only the super admin records payments, through `admin_record_platform_payment`: the amount and currency come from the plan in the database, the company row is locked, and paid_until moves one cycle from the day after the old paid_until (or from the payment day when never paid). `platform_payments` are immutable and audited. A daily pg_cron job (09:00 Manila) sends owners/admins an in-app reminder 7 days before, 1 day before, on the due day and the day after (ids + due date only), and suspends overdue companies after the grace period only when the super admin turns auto-suspend on (off by default, grace 7 days). Suspension never deletes. Owners/admins see a console banner from 7 days before via `get_my_subscription`.
- Consequences: no online payment and no email until a provider is chosen ([[issues#ISS-001]], [[issues#ISS-008]]); a wrong payment is corrected by setting paid_until in the company's Edit panel (both changes in the audit log); plans are never deleted, only made unavailable.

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
- Decision: (1) [changed by [[decisions#ADR-031]]: owner/admin also add people, never owners] only `super_admin` creates `org_members` rows (no self-signup, no owner invites); (2) `organizations.max_users` set by `super_admin`, enforced by a DB trigger that locks the org row and rejects inserts/reactivations over the limit; (3) `org_features(org_id, facility_type, enabled)` written by `super_admin` only, checked by `org_feature_enabled()` in RLS and booking/check-in RPCs; disabled features are hidden in the UI and blocked in the DB, never deleted.
- Consequence: company consoles show users read-only with usage "x / max"; every feature table's RLS carries a feature check; pgTAP must cover owner-cannot-add-user, limit under concurrency, and disabled-feature denial. Open details in [[issues#ISS-009]]. See `CLAUDE.md` §2.7.

## ADR-006
**2026-12-03 — Toolchain versions and local ports**
- Context: CLAUDE.md fixes React 18; several current packages need React 19 or cap their peers.
- Decision: React 18.3.1 + React Router 7.18.7 (v8 needs React 19), TypeScript 5.9.3 (typescript-eslint needs < 6.1), ESLint 9.39.5 (jsx-a11y supports up to 9), Vite 8, Vitest 5, Tailwind v4 (`@tailwindcss/vite`), Zod 4, eslint-plugin-react-hooks 5.2.0 (v7 pulls a broken Babel release). All versions pinned exactly. Local Supabase on ports 573xx because other local projects hold the defaults and Windows reserves most of 58xxx. Update 2026-12-10: moved to 564xx after Windows reserved 57253–57452.
- Consequence: plan React 19 + Router 8 as one upgrade later ([[issues#ISS-011]]).

## ADR-008
**2026-12-03 — Company row visibility, MFA-gated super admin, private schema**
- Context: CLAUDE.md §5.4 gives the company record to owner/admin only, but every role needs its company name, role and enabled features for routing and hiding features.
- Decision: `organizations` and `org_features` tables are readable by owner/admin (+ staff for features) and super admin; everyone else uses `my_orgs()` which returns only safe fields. `is_super_admin()` is true only for an aal2 (MFA) session. `org_is_active` / `org_feature_enabled` answer only for the caller's own companies. Internal helpers live in schema `private`. The user-limit trigger also bumps `seat_version` so the limit holds at any isolation level.
- Consequence: the frontend reads companies through `my_orgs()`; super admin must enrol TOTP before anything in `/admin` works.

## ADR-009
**2026-12-03 — Dashboard visual language and Studio settings pattern**
- Context: Bryan chose three analytics dashboards as the look for consoles, and the Supabase Studio settings page as the pattern for forms and detail pages.
- Decision: soft light canvas + white rounded cards, slim icon rail, top bar with search/bell/avatar, KPI cards with green-up/red-down trend pills, line/bar/donut/progress charts. Default brand `--primary` blue `#2563EB` (dark `#6B93F7`) with a 6-colour chart palette led by blue + amber; per-company brand colour overrides `--primary`/`--chart-1` after a contrast check. Forms, settings and detail pages use grouped secondary nav, centred 768px column, bordered panels with label/help left and control right, Save per panel, Danger zone last. Court-booking layout (§6.2) unchanged.
- Consequence: session 004 builds the token set, a dashboard kit and a settings kit; all later console screens reuse them. Spec: `CLAUDE.md` §6.6–6.8; references in `attachments/ui-ref-*.png`. Extends [[decisions#ADR-004]].

## ADR-010
**2026-12-03 — Light theme by default; component preview only in test builds**
- Context: CLAUDE.md §6.1 left the console default theme open; every approved reference is light. A component preview is needed for visual and accessibility checks without shipping sample data.
- Decision: light is the default in every area (user can switch to dark or system; saved per device). `/ui-kit` exists only in builds made with `VITE_ENABLE_UI_KIT=true` (Playwright), never in production. Charts are decorative to assistive tech; each has a "View data" table.
- Consequence: switching the default is one constant (`src/lib/theme.ts`) plus `public/theme-init.js`. Saving the theme to the user profile comes with the profile screen.

## ADR-011
**2026-12-09 — Support visits gate company data; company identity is fixed**
- Context: ISS-014. CLAUDE.md §2.1 says every support view is written to `audit_log` and there is no silent impersonation, but RLS let the super admin read company tables directly. Session 006 also needed rules for editing companies.
- Decision: platform records the super admin manages (organizations, org_features, org_members, audit_log) stay readable. Anything about a company's people or activity uses `has_support_access(org_id)`: super admin + MFA + a `support_view` row they logged for that company in the last 30 minutes. Support is read-only: no super admin update policy on other users' data. Company writes go only through `admin_*` RPCs. A company's web address (slug) and currency can't change after creation; edits carry a version token and a stale save is refused.
- Consequence: every new tenant table with people or activity data (members, bookings, payments, check-ins…) uses `has_support_access(org_id)` for super admin reads. The support view (session 007) calls `log_support_view` when opened. Changing a slug or currency later needs a reviewed migration.

## ADR-012
**2026-12-09 — Adding company users: Edge Function with the caller's JWT**
- Context: ADR-005 says only the super admin adds users. Creating or inviting an auth account needs the service role, but permission checks, the user-limit trigger and the audit actor must stay in Postgres.
- Options: (A) Edge Function using only the service role and checking permissions in TypeScript; (B) Edge Function forwarding the caller's JWT to definer RPCs, service role only for what needs it; (C) DB-only RPC (cannot send invites).
- Decision: B. `admin-add-org-user` calls `admin_check_can_add_org_member` and `admin_add_org_member` as the caller (super admin + MFA, limit trigger, audit actor = the admin). The service role is used only for `service_find_user_id_by_email`, `auth.admin.inviteUserByEmail` and `service_rate_limit_hit`. Role and access changes are plain RPCs. Handler logic is a runtime-agnostic module tested in Vitest.
- Consequence: future privileged functions follow the same split. Known gap [[issues#ISS-015]].

## ADR-013
**2026-12-09 — Facility types describe their resources in config**
- Context: CLAUDE.md §1 says adding Badminton or Padel must be data + config, not a rewrite. Courts, studios and gym areas have different names and details.
- Options: (A) one table per type; (B) fixed columns on `resources` for every known detail; (C) `facility_types.config` jsonb describing the resource noun and its details, with `resources.attributes` jsonb checked against it.
- Decision: C. Config = `{resource: {singular, plural}, attributes: [{key, label, type: select|boolean, options?}]}`, validated by a check constraint; a trigger rejects court details the type doesn't define. The app parses the same shape with Zod and builds the court form from it. Facilities reference `org_features (org_id, facility_type)`; RLS gates all company access on `org_feature_enabled`; disabling hides, never deletes.
- Consequence: a new type is one `facility_types` row (super admin) plus enabling it per club; it uses the generic court icon until it gets its own. Details that need maths (e.g. capacity) will need a new attribute type and a migration.

## ADR-014
**2026-12-09 — Prices: per-minute, most specific rule wins, unpriced time can't be booked**
- Context: session 010 needs one price source. Rules can overlap (court vs facility), bookings can cross peak and off-peak, and open time can be left unpriced.
- Decision: `quote_price` in Postgres is the only price source. Price = sum over each minute of the rate that applies to it (court rule first, then facility rule), rounded to 2 decimals at the end. Two rules at the same level (same court or both facility-wide) for the same audience may not overlap (trigger, facility row locked). Open time with no price, or closed time, is refused — never free. Member price for anyone with an active role at the club until memberships exist [Confirm [[issues#ISS-017]]].
- Consequence: the booking RPC (011) calls `quote_price` per item; the grid needs a batch variant. Changing hours or prices never touches existing bookings (they store their price).

## ADR-015
**2026-12-09 — Booking engine: one transaction, all or nothing, locks plus exclusion constraint**
- Context: session 011. Bookings must never overlap, prices must come from the database, and a multi-day reservation must not half-succeed.
- Decision: bookings only via `create_booking_group` (security definer). Each group is all or nothing [Confirm [[issues#ISS-004]]]. Concurrency: a per-person advisory lock serialises one person's bookings (daily limit), court rows are locked in id order (resource_blocks inserts lock them too), and `bookings_no_overlap` refuses any overlap that still slips through. Until online payment exists bookings are `confirmed` at once (pay at the club); `pending` holds with `hold_expires_at` and a pg_cron expiry job are ready for session 018. Members cancel their own booking before the cut-off; staff any time; no refunds yet.
- Consequence: the grid needs a batch quote (session 012). Payment work only switches new bookings to `pending`.

## ADR-016
**2026-12-09 — The booking grid comes from one database call**
- Context: session 012. A day has up to ~24 slots × N courts; one price call per cell is slow and would let the client assemble prices.
- Decision: `get_booking_day(org, type, date)` builds slots from opening hours and slot length in the club time zone, prices each with `quote_price` for the caller, and returns a state per cell (available, booked, blocked, past, unavailable). No names. The client only groups and displays; prices are display-only and recomputed by `create_booking_group`.
- Consequence: grid and booking agree on slots and prices. Live updates: refetch every minute and on focus now; Realtime later.

## ADR-017
**2026-12-10 — Live availability via private Realtime broadcast**
- Context: session 013. Members must see taken slots live without learning who booked.
- Decision: triggers on `bookings` and `resource_blocks` call `realtime.send` on private topic `availability:<org_id>` with court and times only; a `realtime.messages` policy lets active club members read it (`can_read_availability_topic`). Clients refetch `get_booking_day` on each message; 60 s refresh stays as fallback. Not postgres_changes, because that would stream booking rows.
- Consequence: no names leave the database; one message per changed booking; the client never trusts the payload beyond "something changed".

## ADR-018
**2026-12-10 — Staff calendar: walk-ins by name, move = cancel + rebook**
- Context: session 014. Front desk books for members and people without accounts, and moves bookings.
- Decision: `booking_groups` holds either a member (`user_id`) or a walk-in (`guest_name`, 1–80 chars), never both. Only owner/admin/staff can book for others. Walk-ins pay the non-member price from `quote_price` and skip the member daily limit; every other rule applies [Confirm [[issues#ISS-018]]]. Names appear only in staff RPCs (`staff_get_booking_day`). Moving runs `cancel_booking` + `create_booking_group` in one transaction, so a failed move leaves the original booking. No drag to move.
- Consequence: no personal data beyond a name for walk-ins (RA 10173). The price is recomputed on move; payments (018) will need to carry a payment over to the new booking.

## ADR-019
**2026-12-10 — Notifications hold ids only; text is built at read time**
- Context: session 015. Notifications must never leak personal data (CLAUDE.md §7.2) and must disappear with the booking's access (feature off, member removed).
- Decision: `notifications` stores kind + booking/group ids. `get_my_notifications` runs as the caller and joins bookings and courts through RLS. Rows are written only by triggers and definer functions; one per reservation; a staff move writes one "moved" row. Reminders come from a pg_cron job (every 5 min, 2 hours ahead [Confirm [[issues#ISS-019]]]), idempotent via a unique index. Live updates use a payload-free private broadcast per person. Email/SMS will read the same rows through a `Notifier` adapter.
- Consequence: no stale personal data in notifications; changing wording needs no migration. Retention to decide with [[issues#ISS-013]].

## ADR-020
**2026-12-10 — Memberships: one at a time per person, changes only through owner/admin RPCs, member price needs one**
- Context: session 016. Bryan approved the [[issues#ISS-006]] defaults.
- Decision: plans have a fixed type (monthly, annual, day pass, punch card) and list the sports they include with free hours a month. A person has at most one membership on any date (exclusion constraint); renewing starts the day after. Freeze applies to running monthly/annual memberships; unfreezing adds the frozen days to the end and moves later memberships. The price and currency are copied onto each membership. Only an active, running, unfrozen membership with visits left gives the member court price; staff consoles show the member price as the "from" price.
- Consequences: clubs must sell memberships before members see member prices. Payments, proration and refunds come in session 018; free-hour use in session 017.

## ADR-021
**2026-12-10 — Free hours and punch-card visits are used inside the booking transaction**
- Context: session 017; Bryan approved the six defaults.
- Decision: a usage ledger (`entitlement_usage`) rather than counters, so give-backs are a `released_at` and history stays. `create_booking_group` calls `private.apply_entitlements` for each slot after insert; it locks the membership row so concurrent bookings (member and front desk) can't use the same minutes, takes free minutes off at the slot's own price, and the reservation total is what is charged. A status trigger gives back on a cancel before the cut-off, a club move or an expired hold; late cancels keep usage. Free hours are per sport per club month (booking's month); a punch card uses one visit per reservation per club day.
- Consequences: grid and Review show prices before free hours (Review says so); refunds and payments in 018.

## ADR-022
**2026-12-10 — Pay at the club: immutable payments, amount owed worked out by the database**
- Context: session 018; Bryan approved the six defaults (pay at the club only, full amount, refunds ≤ paid, immutable rows).
- Decision: payments attach to a reservation's payment group or a membership. The amount owed = active bookings in the payment group (or the membership price unless cancelled) minus payments plus refunds; `record_payment` only accepts exactly that amount (the screen's figure is checked, never trusted) and locks the reservation/membership row so two desks can't both record it. Refunds lock the payment row and are capped at what is left. Rows are immutable by trigger (even for the database owner) except when the company itself is deleted. A staff move puts the new group in the old group's payment group so a paid reservation stays paid. Bookings remain confirmed at once (no pending holds) until online payment exists.
- Consequences: corrections are refunds plus a new payment; cancelling after paying shows "refund due" for owner/admin to act on; online checkout (019) can add provider payments as more rows of the same table.

## ADR-032
**2026-12-17 — Backups: every table covered by a test, failures always recorded, connected account shown**
- Context: session 029; Bryan asked for the same Google backup as his Hotel Management System. Extends [[decisions#ADR-029]].
- Decision: a unit test compares the backup list with the migrations, so a new table must be backed up or left out on purpose. A run is recorded before Google is called, and a slot gets up to 3 tries. The connected address comes from Drive's own `about` call, so the scope stays `drive.file`; it is super-admin only and kept out of the audit log. A new client ID drops the old sign-in. The Google app must be published ("In production"): in Testing, Google ends the sign-in after 7 days.
- Consequences: backup files made before this change lack the subscription tables; take a new one after deploying.

## ADR-029
**2026-12-11 — Backups: encrypted data-only files, super admin only, Drive via the app's own OAuth client, schedule by pg_cron**
- Context: session 026; Supabase Free has no downloadable backups or PITR (CLAUDE.md §7.7). Bryan's answers (2026-12-11): passphrase yes, super admin only, daily 03:00 Asia/Manila keep 14, data only.
- Decision: Edge Function `backup-export` checks the caller with their own JWT (`admin_backup_check`, MFA through `is_super_admin()`) before the service role reads anything; it pages through every public table (company backups filter by `org_id`) plus sign-in ids/emails (no password hashes) into one JSON document with a manifest, gzips it and encrypts it with AES-256-GCM (PBKDF2-SHA-256, 600k iterations). The passphrase, Google client secret, refresh token and cron secret live in **Vault**; the page can only replace them. Google Drive uses the `drive.file` scope (the app sees only what it created), OAuth code flow with one-time state + PKCE, return address checked against `ALLOWED_ORIGINS`. pg_cron runs `private.backup_tick()` every 15 minutes; when a slot (daily/weekly at a time in a chosen time zone) has no scheduled run, pg_net posts to `backup-run` with the cron secret; runs stuck for 30 minutes are marked failed. Drive keeps the newest N files per folder; older ones go to the Drive trash. Restore is never from the app: `scripts/restore-backup.mjs` writes a one-transaction `restore.sql` for a fresh staging project first.
- Consequences: a lost passphrase means unreadable backups; changing it leaves old files on the old one. The whole backup is built in memory, fine for v1 sizes but must move to streaming per table if a backup nears the Edge Function memory limit ([[tech-debt]]). "Use an existing Drive folder" means one the app created (scope limit). Photos and logos are not backed up.

## ADR-028
**2026-12-11 — Platform figures are super-admin aggregates; the audit viewer reads through RLS and hides typed text**
- Context: session 025.
- Decision: `platform_overview()` (security definer, `is_super_admin()` so MFA is required) returns per-company counts only: status, paid until / past due, active users vs `max_users`, enabled features, bookings today in each club's own day. `get_audit_log()` is security invoker, so the existing `audit_log` RLS decides (super admin all; owner/admin own club; others none); it never returns names, contact details or typed text (`guest_name`, `full_name`, `body`, `reference`, `reason`, …). Filters in the URL are ids and keys only. MRR stays out until [[issues#ISS-005]].
- Consequences: the audit details show ids and settings, not people's words; a new personal or free-text column must be added to the hidden list.

## ADR-027
**2026-12-11 — Reports come from per-club functions with a role check; money from payments only**
- Context: session 024; dashboards and reports must stay inside a club and money must reconcile.
- Decision: four `security definer` report functions (`report_today`, `report_courts`, `report_revenue`, `report_memberships`) check the caller's role first (owner/admin, front desk for counts, support visits) and return money columns only to owner/admin/support. Revenue is payments minus refunds on the club day recorded, each reservation payment under the sport of its highest-priced booking, so totals equal the tables. Court use counts bookings and blocks inside opening hours of enabled sports. CSV is built in the browser with formula-safe cells.
- Consequences: no materialised views (fine for v1 sizes); [Confirm] who sees revenue (defaults in [[2026-12-11-company-dashboard-and-reports]]).

## ADR-026
**2026-12-11 — Feed posts are plain text, not HTML**
- Context: session 023; the prompt suggested sanitised rich text with DOMPurify.
- Decision: store and render posts as plain text. Paragraphs and line breaks are kept and only http(s) addresses become links (`rel="noopener noreferrer nofollow"`). React escapes everything else, so there is no HTML to sanitise and no new dependency. Photos are re-encoded in the browser and stored in a public bucket under the club's folder; writes are allowed only by staff roles of that club. Posts are archived, never deleted.
- Consequences: no bold or headings in posts; rich text later would need DOMPurify and a new review.

## ADR-025
**2026-12-11 — Session places counted under a row lock; courts held by blocks**
- Context: session 022 (defaults [Confirm] with Bryan).
- Decision: `join_session` and `leave_session` lock the `club_sessions` row, so places are counted one caller at a time and never exceed capacity; a leaver's place goes to the oldest waitlisted row (joined_at, id) in the same transaction, with a notification. A session on a court inserts a `resource_blocks` row tied to it, so the existing block checks keep court bookings off that time; the hold goes only when the session is cancelled. Members see counts and their own place; names only through a staff RPC.
- Consequences: session payments and showing sessions in My bookings are follow-ups ([[issues#ISS-021]]).

## ADR-024
**2026-12-11 — Lessons ride on the court booking**
- Context: session 021; Bryan approved the five defaults.
- Decision: a lesson is a court booking with `coach_id` and `lesson_type_id`. `book_lesson` calls `create_booking_group` (every court rule, court exclusion constraint) and then sets the coach and the lesson type's price in the same transaction; a second exclusion constraint stops a coach teaching two lessons at once. Lessons don't use free court hours or punch-card visits. Cancel, payments, notifications and reminders work unchanged. Coaches read their students' names only through `coach_my_lessons`. A staff move is refused for lessons until it can keep the coach.
- Consequences: one booking path to maintain; group lessons and moving lessons need follow-up work.

## ADR-023
**2026-12-10 — Gym check-in: one per club day, decided in the database**
- Context: session 020; Bryan approved the four defaults.
- Decision: `check_in` re-checks eligibility after locking the membership row, uses a punch-card visit in the same transaction, and a unique (org, member, club day) constraint makes "once a day" hold even for two desks at once. Refusals return a reason code the UI turns into plain words. Check-ins are per club (not per gym facility). Disabling the gym hides check-ins and blocks new ones; nothing is deleted.
- Consequences: no undo yet; QR lookup can call the same RPC later.
