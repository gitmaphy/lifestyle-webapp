---
type: schema
tags: [core]
created: 2026-12-02
updated: 2026-12-09
---
# Schema
> Update on every migration. Baseline from CLAUDE.md §5. Local stack: API 56421, DB 56422.

## Platform tables
- `profiles`, `platform_admins`, `platform_plans`, `facility_types`

## Tenant tables (all with `org_id`)
- `organizations`, `org_members`, `org_settings`
- `facilities`, `resources`, `operating_hours`, `resource_blocks`, `price_rules`
- `membership_plans`, `memberships`, `entitlements`, `entitlement_usage`
- `booking_groups`, `bookings`
- `coaches`, `coach_availability`, `sessions`, `session_attendees`
- `check_ins`, `feed_posts`, `payments`, `refunds`, `notifications`, `audit_log`

## bookings
- `during tstzrange`, `status` (pending | confirmed | cancelled | expired | no_show)
- Constraint `bookings_no_overlap` (GiST exclusion) — see [[decisions#ADR-002]]

## RPCs
- `create_booking_group(org_id, items[])`, `cancel_booking(id)`, `get_availability(org_id, facility_type, date)` (planned)

## RLS helpers
- `is_super_admin()`, `org_role(org_id)`, `is_org_member(org_id)`, `has_org_role(org_id, roles[])`, `org_is_active(org_id)`, `org_feature_enabled(org_id, facility_type)` — built in session 002

## Cron jobs
- expire unpaid pending bookings (planned), membership expiry reminders (planned)

## Migrations
- `20261203000000_extensions.sql` — `btree_gist` in schema `extensions` (session 001). pgTAP is created inside each test file's transaction, never by a migration.

- `20261203010000_tenancy_core.sql` — tenancy core (session 002), below.

## Built so far (session 002)
| Table | Key columns | Read | Write |
|---|---|---|---|
| `profiles` | id = auth user, full_name, phone, avatar_url | self; owner/admin/staff of a company where the user is **active**; super admin | self; super admin |
| `platform_admins` | user_id | self | service role / SQL only |
| `facility_types` | key (gym, tennis, pickleball), name, config, active | any signed-in user | super admin |
| `organizations` | slug, name, status, paid_until, timezone (validated), currency, max_users, seat_version | owner/admin of that company; super admin | super admin |
| `org_members` | (org_id, user_id), role, status | self; owner/admin/staff of that company; super admin | **super admin only** |
| `org_features` | (org_id, facility_type), enabled | owner/admin/staff of that company; super admin | **super admin only** |

- Staff, coaches and members get company name, status, timezone, currency, their role and **enabled features** from `my_orgs()` (no paid_until / max_users).
- Trigger `org_members_enforce_user_limit`: locks + bumps `organizations.seat_version`, counts with `private.org_counted_user_total` (ISS-009 lives there), raises `P0001` hint `org_user_limit_reached`.
- Triggers: `on_auth_user_created` (profile row), `organizations_validate_timezone`, `*_set_updated_at`.
- Helpers (definer, `search_path = ''`): `is_super_admin()` requires aal2 (MFA); `org_is_active` and `org_feature_enabled` answer only for the caller's own companies (super admin: any).
- Schema `private` is not exposed through the API.

## audit_log (session 005)
- `audit_log(id, org_id, actor_id, action insert|update|delete|support_view, entity, entity_id, changed_fields, before, after, created_at)` — ids only, no FKs.
- Trigger `private.audit_row_change(keys, redact)` on organizations, org_members, org_features, platform_admins, facility_types (skips updated_at/seat_version-only updates). Attach it to every new tenant table that holds privileged or money data.
- Append-only: `audit_log_no_update_delete`, `audit_log_no_truncate`; insert/update/delete revoked from anon, authenticated, service_role. Audited tables have `*_no_truncate` triggers.
- Actor: `auth.uid()`, else `app.actor_id` set with `set_config('app.actor_id', uuid, true)` by server code.
- `org_members` org_id/user_id cannot change (`org_members_org_id_fixed`).
- RPC `log_support_view(org_id, reason?)`: super admin + aal2; deduped per 5 minutes.
- Read: super admin all; owner/admin own company.

## Support access (ISS-014, 2026-12-09)
- Migration `20261209000000_support_access.sql`. `has_support_access(org_id)` (definer): super admin + aal2 + own `support_view` audit row for that company within 30 minutes. Partial index `audit_log_support_view_idx`.
- `profiles` read: self; owner/admin/staff of a company where the user is active; super admin with support access to a company the user belongs to. No super admin update policy.
- Rule for new tables: super admin read of people/activity data = `has_support_access(org_id)`, not `is_super_admin()` ([[decisions#ADR-011]]).

## Company admin RPCs (session 006)
- Migration `20261209010000_admin_companies.sql`. All definer, `search_path = ''`, guarded by `private.require_super_admin()` (42501), granted to authenticated only.
- `admin_list_companies()` → id, slug, name, status, paid_until, timezone, currency, max_users, users_used, enabled_features, created_at, version (latest change to the company or its features, from `private.company_version`).
- `admin_upsert_company(org_id?, name, slug, timezone, currency, max_users?, features[], expected_version?)` → id. One transaction. Slug and currency fixed after creation (22023). Stale `expected_version` → 40001.
- `admin_set_org_features(org_id, features[])`: the list is exactly what's enabled; others set `enabled = false`, never deleted; unknown key → 22023.
- `admin_set_max_users(org_id, max_users?)`: null = no limit; lowering below use removes no one (trigger blocks new users).
- `admin_set_org_status(org_id, status)`: status only, no data touched.
- `admin_list_timezones()`: names the DB accepts (UTC + Area/City).

## Company users (session 007)
- Migration `20261209020000_company_users.sql`. Definer, `search_path = ''`.
- `org_users(org_id)` → user_id, full_name, email, role, status, created_at. Owner/admin/staff of the company, or super admin with `has_support_access` (emails only to the super admin; otherwise 42501, hint `support_visit_required` for the super admin).
- `org_user_usage(org_id)` → users_used, max_users. Owner/admin or super admin.
- `admin_add_org_member(org_id, user_id, role, full_name?)`: super admin only; already a member → 23505 hint `already_member`; limit trigger → P0001 hint `org_user_limit_reached`; fills `profiles.full_name` only when empty.
- `admin_check_can_add_org_member(org_id)`: pre-check before an invite (same errors).
- `admin_set_org_member_role(org_id, user_id, role)`, `admin_set_org_member_status(org_id, user_id, status)`: super admin only; reactivation goes through the limit trigger.
- Service role only: `service_find_user_id_by_email(email)`, `service_rate_limit_hit(key, max, window_seconds)` on `private.rate_limits` (fixed window, rows older than a day removed).
- Edge Function `admin-add-org-user` ([[decisions#ADR-012]]), `verify_jwt = true`.

## org_settings (session 008)
- Migration `20261209030000_org_settings.sql`. One row per company (trigger on `organizations` insert + back-fill). Columns: brand_color (`#rrggbb` or null), logo_path (`<org_id>/logo-<ms>.(png|jpg|webp)`, own folder only), advance_days 1–365 (14), cancel_cutoff_hours 0–168 (24), max_hours_per_day 1–24 (2), multi_day_enabled (false), pending_hold_minutes 5–60 (10). Defaults [Confirm ISS-004].
- RLS: select for members of the company and the super admin; no insert/update/delete grants. Audited (`org_settings_audit`).
- `update_org_branding(org_id, name, brand_color?, logo_path?, expected_version)` and `update_org_booking_rules(org_id, …, expected_version)` → new version. Owner/admin of an active company (42501, hint `org_inactive` when suspended); stale version → 40001 hint `settings_changed`.
- Storage bucket `branding`: public, 1 MB, PNG/JPEG/WebP. Policies select/insert/update/delete via `public.can_manage_branding_object(name)` (owner/admin of the active company named by the first folder).

## facilities, resources, resource_blocks (session 009)
- Migration `20261209040000_facilities.sql`. `facility_types.config` now required shape ([[decisions#ADR-013]]), check `facility_type_config_valid`.
- `facilities` (id, org_id, facility_type, name 1–80, location ≤160, active). FK `(org_id, facility_type)` → `org_features`. Type and company fixed after creation.
- `resources` (id, org_id, facility_id, name 1–60, attributes jsonb, sort_order, active). FK `(facility_id, org_id)` → facilities. Unique active name per facility (case-insensitive). Attributes checked by trigger against the type config.
- `resource_blocks` (id, org_id, resource_id, during tstzrange bounded and non-empty, reason 1–120, created_by). FK `(resource_id, org_id)` → resources. **Exclusion `resource_blocks_no_overlap`** (resource_id =, during &&).
- Helpers (definer): `facility_readable(facility_id)`, `facility_manageable(org_id, type)`, `facility_manageable_by_id(facility_id)` (also requires active facility), `resource_manageable(resource_id)`.
- RLS: select — super admin always; company members while the feature is enabled (archived facilities/courts only for owner/admin/staff); blocks for owner/admin/staff only. Insert/update facilities and courts, insert/delete blocks — owner/admin of an active club with the feature on. No deletes of facilities or courts (column grants). All three audited.

## Opening hours and prices (session 010)
- Migration `20261209050000_hours_and_prices.sql`. `facilities.slot_minutes` in (30, 60, 90, 120), default 60.
- `operating_hours` (id, org_id, facility_id, weekday 1–7 ISO, open_time, close_time > open_time, 24:00 = midnight). Unique (facility_id, weekday); no row = closed.
- enum `price_audience` (member, non_member). `price_rules` (id, org_id, facility_id, resource_id null = all courts, weekdays smallint[] ⊆ 1–7, start_time, end_time, audience, price_per_hour numeric(12,2) ≥ 0, label ≤ 40). Trigger `check_price_rule`: court in the same facility; no same-level overlap for the same audience (23P01, hint price_overlap), locks the facility row.
- RLS: select with `facility_readable`; insert/update/delete with `facility_manageable_by_id`. Audited.
- RPCs: `quote_price(org_id, resource_id, during tstzrange, user_id default null) → numeric` ([[decisions#ADR-014]]; errors 22023 hints invalid_range / unavailable / outside_hours / no_price; 42501 quoting for others unless owner/admin/staff). `get_facility_from_price(org_id, facility_type) → numeric | null` (caller's audience, feature gate). `set_facility_hours(facility_id, slot_minutes, hours jsonb)` (security invoker, replaces the week).

## Bookings (session 011)
- Migration `20261209060000_booking_engine.sql`; extension pg_cron.
- enum `booking_status` (pending, confirmed, cancelled, expired).
- `booking_groups` (id, org_id, user_id, created_by, total numeric(12,2), currency, created_at).
- `bookings` (id, org_id, booking_group_id, resource_id, user_id, during tstzrange, status, price numeric(12,2) ≥ 0, currency, hold_expires_at (required when pending), created_by, cancelled_at, cancelled_by). FKs `(booking_group_id, org_id)`, `(resource_id, org_id)`. **Exclusion `bookings_no_overlap`** (resource_id =, during &&) where status in (pending, confirmed).
- RLS: select own (active member) or owner/admin/staff with the facility readable, or support visit. No insert/update/delete grants. Audited.
- Trigger `resource_blocks_check_free`: a block can't be added or moved over active bookings (locks the court row).
- RPCs: `create_booking_group(org_id, items jsonb, user_id default null) → uuid` ([[decisions#ADR-015]]); `get_availability(org_id, facility_type, date) → (resource_id, during, status)`; `cancel_booking(id)`. Private `expire_pending_bookings()`; cron `expire-pending-bookings` every minute.

## Booking grid (session 012)
- Migration `20261209070000_booking_day.sql`. RPC `get_booking_day(org_id, facility_type, date) → (resource_id, resource_name, facility_id, facility_name, starts_at, ends_at, price, state)`; state in available / booked / blocked / past / unavailable; member of the club and feature on, else 42501 ([[decisions#ADR-016]]).

## Checkout (session 013)
- Migration `20261210000000_checkout.sql`. Triggers `bookings_broadcast`, `resource_blocks_broadcast` → `private.broadcast_availability()`; helper `can_read_availability_topic(topic)`; policy `availability_broadcast_read` on `realtime.messages` ([[decisions#ADR-017]]). RPC `get_my_bookings(org_id)` (invoker, own rows, `can_cancel`).

## Staff calendar (session 014)
- Migration `20261210010000_staff_calendar.sql`. `booking_groups.user_id` and `bookings.user_id` nullable; `booking_groups.guest_name text` (1–80) with check `booking_groups_member_or_guest` (exactly one of user_id / guest_name).
- `create_booking_group(org_id, items, p_user_id default null, p_guest_name default null)`: booking for others or walk-ins needs owner/admin/staff (42501); walk-ins priced as non-member, no daily limit ([[decisions#ADR-018]]).
- `staff_get_booking_day(org_id, facility_type, date)` → grid + `booking_id, booked_for, walk_in, block_reason` (staff only). `staff_find_members(org_id, query)` (2–80 chars, active members, 20 max). `staff_move_booking(booking_id, resource_id, start, end)` (cancel + rebook, one transaction).

## Notifications (session 015)
- Migration `20261210020000_notifications.sql`. Enum `notification_kind` (booking_confirmed, booking_cancelled, booking_moved, booking_reminder). Table `notifications (id, org_id, user_id, kind, booking_group_id, booking_id, created_at, read_at)` — ids only; RLS select own rows; no insert/update/delete grants. Unique reminder per booking.
- Triggers `bookings_notify_created` (statement, one per group), `bookings_notify_status`, `notifications_broadcast` (private topic `notifications:<user_id>`, policy `notifications_broadcast_read`). `staff_move_booking` replaced (one moved notification).
- RPCs `get_my_notifications(org_id?, limit)` (invoker), `mark_notifications_read(org_id, ids?)`. Cron `booking-reminders` every 5 min → `private.send_booking_reminders(p_now)` ([[decisions#ADR-019]]).

## Memberships (session 016)
- Enums `membership_plan_kind` (monthly, annual, day_pass, punch_card), `membership_status` (active, frozen, cancelled).
- `membership_plans` (org_id, name, kind, price numeric(12,2), currency, visits + valid_days for punch cards, description, active). `membership_plan_features` (plan_id, org_id, facility_type → org_features, free_hours). `memberships` (org_id, user_id → org_members, plan_id, starts_on, ends_on, status, frozen_on, visits_left, price, currency, created_by, cancelled_*); exclusion `memberships_no_overlap` per person (not cancelled). Audit triggers on all three.
- RLS: select only. Plans: staff roles, active plans for members, a member's own plan, support visit. Memberships: own rows, staff roles, support visit. No direct writes.
- RPCs (owner/admin, active club): `save_membership_plan`, `set_membership_plan_active`, `assign_membership`, `renew_membership`, `freeze_membership`, `unfreeze_membership`, `cancel_membership`. Read: `staff_list_members` (staff roles or support), `get_member_memberships`.
- `public.has_active_membership` (internal); `private.price_audience_for` = member only with an active membership; `get_facility_from_price` shows staff the member price.

## Entitlements (session 017)
- Enum `entitlement_kind` (hours, visit). `entitlement_usage` (org_id, membership_id, user_id, facility_type, kind, period_start = club month for hours / club day for visits, booking_group_id, booking_id for hours, minutes, released_at). One hours row per booking; one open visit per membership + reservation + day. RLS select: own rows, owner/admin/staff, support visit; no direct writes; audited.
- `private.apply_entitlements(booking_id)` (called by `create_booking_group`, locks the membership row) and trigger `bookings_release_entitlements` (early cancel, club move, expiry give back).
- `get_my_entitlements(org_id)` (definer, caller's own rows). Notifications: kind `membership_expiring`, column `membership_id` (one per membership), cron `membership-expiry-reminders` daily 01:00 UTC; `get_my_notifications` adds `plan_name`, `ends_on`.

## Payments (session 018)
- Enum `payment_method` (cash, card, ewallet, bank_transfer). `booking_groups.payment_group_id` (defaults to its own id; a group created by a staff move joins the old one's). `memberships` unique (id, org_id).
- `payments` (org_id, booking_group_id = payment group root | membership_id, user_id null for walk-ins, amount numeric(12,2) > 0, currency, method, reference ≤ 80, recorded_by, created_at). `refunds` (org_id, payment_id, amount > 0, currency, reason 1–200, recorded_by). Both: no update ever, delete only when the company is gone, no truncate, audited. RLS select: owner/admin/staff, support visit, member's own (refunds follow their payment).
- RPCs: `record_payment(amount, method, booking_id | membership_id, reference)` owner/admin/staff, active club, amount must equal what is owed; `record_refund(payment_id, amount, reason)` owner/admin, ≤ what is left; `get_payment_states(org_id, booking_ids[], membership_ids[])` → amount_due, paid, refunded, state (unpaid, part_paid, paid, refund_due, nothing_due); `get_payment_history(booking_id | membership_id)` staff/support only.

## Platform and audit viewer (session 025)
- `platform_overview()`: super admin (MFA) only; per company status, paid_until, past_due, users_active, max_users, enabled_features, bookings_today.
- `get_audit_log(org?, entity?, action?, since?, until?, before_id?, limit ≤ 200)`: security invoker (audit_log RLS), newest first, keyset by id; before/after without names, contact details and typed text.

## Reports (session 024)
- `report_today(org)`: today's bookings, open/used court hours, gym check-ins, active and ending memberships, unpaid reservations; money (owed, revenue today / 30 d / previous 30 d) null for front desk.
- `report_courts(org, from, to)`: per court open hours, used hours (bookings + blocks inside opening hours), bookings, booked value (money: owner/admin/support).
- `report_revenue(org, from, to)`: per club day and category (sport or membership): paid, refunded, net, payments. Owner/admin/support.
- `report_memberships(org, from, to)`: per plan active today, ending in 30 days, sold in range. Owner/admin/support.
- Private: `require_report_access(org, money)`, `open_hours(org, from, to)`, `overlap_hours(a, b)`. Ranges up to 366 days (22023 `bad_range`).

## Feed (session 023)
- `feed_posts` (org_id, author_id, title?, body 1–5000 plain text, image_path in the club's folder of bucket `feed`, image_alt, pinned, archived_at). RLS select: support; members see live posts, staff roles also archived. No direct writes; audited.
- RPCs: `save_feed_post(org, body, title?, image_path?, image_alt?, post_id?)` (owner/admin/staff; staff edit only own; photo needs a description), `set_feed_post_state(post, pinned?, archived?)` (pin: owner/admin; archive: owner/admin any, staff own), `get_feed(org, include_archived, limit)` (invoker, pinned first, author first name).
- Storage: public bucket `feed` (2 MB, PNG/WebP); insert/select/delete only via `can_write_feed_object(name)` (staff roles of the folder's club, active club).

## Classes and open plays (session 022)
- Enums `club_session_kind` (class, clinic, open_play), `attendee_status` (joined, waitlisted, cancelled); notification kinds `waitlist_promoted`, `session_cancelled`; `notifications.club_session_id`.
- `club_sessions` (org_id, facility_id, resource_id?, kind, title, description, during, capacity 1–200, price numeric(12,2), currency, series_id, cancelled_at). `resource_blocks.club_session_id` (unique; delete refused unless the session is cancelled). `session_attendees` (session_id, user_id → org_members, status, joined_at, promoted_at, cancelled_at; one active row per person). RLS select only: sessions for members when the facility is readable; attendees for staff roles or own row. Audited.
- RPCs: `staff_create_session(…, p_weeks)` (owner/admin, holds the court each week), `staff_cancel_session`, `get_sessions(org, from, days)` (counts, my status and place; no names), `join_session`, `leave_session` (cut-off for places, promotes first waitlisted), `staff_session_attendees` (staff, support). Private: `lock_open_session`, `keep_session_block`.

## Coaches and lessons (session 021)
- `coaches` (org_id, user_id → org_members, display_name, bio, facility_types[], active; unique per person per club), `coach_availability` (weekday 1–7, start_time, end_time), `lesson_types` (facility_type → org_features, name, minutes 30–240 step 30, price numeric(12,2) incl. court, currency, active). RLS select only: support, staff roles, own coach row, members see active; lesson types gated by the sport being on. Audited.
- `bookings.coach_id`, `bookings.lesson_type_id` (both or neither); exclusion `bookings_coach_no_overlap` (coach_id, during) for active bookings; policy `bookings_coach_select` (a coach reads own lessons); trigger `bookings_no_lesson_move` refuses staff moves of lessons.
- RPCs: `save_coach`, `set_coach_availability`, `save_lesson_type` (owner/admin, active club), `get_lesson_times(org, coach, lesson_type, date)` (start, end, first free court; no names), `book_lesson(org, coach, lesson_type, resource, start, user?)`, `coach_my_lessons(org, from, days)`. Private: `require_coach_editor`, `coach_is_current`, `coach_available`, `no_lesson_move`.

## Check-ins (session 020)
- `check_ins` (org_id, user_id, membership_id, check_in_date = club day, checked_in_at, checked_in_by); unique (org_id, user_id, check_in_date); FKs to org_members and memberships (cascade). RLS select: support visit; or gym on and (owner/admin/staff or own). No direct writes; audited.
- RPCs: `check_in(org_id, user_id)` (owner/admin/staff, active club, gym on; locks the membership; punch card visits_left − 1; hint = refusal reason), `staff_check_in_status(org_id, user_id)` (plan, ends_on, visits_left, checked_in_at, reason), `staff_check_ins_today(org_id)`. Reasons: not_member, no_membership, not_started, expired, frozen, no_gym, no_visits, already_today.

## Backups (session 026)
Platform-global (no `org_id`, super admin only): [[decisions#ADR-029]].
- `backup_settings` (one row): schedule on/off, `frequency` daily/weekly, `weekday`, `time_of_day`, `timezone` (default 03:00 Asia/Manila), `keep_count` (14), `scope_org_id` (null = all), `per_company_files`, `folder_name`, `google_client_id`, `drive_connected`, `drive_folder_id`, `drive_account_email` (session 029, kept out of the audit log), `run_url`. RLS select: `is_super_admin()`; no write policies (RPCs only). Audited.
- `backup_runs`: started/finished, `started_by`, `kind` manual/scheduled, `target` download/drive, `org_id`, `status` running/succeeded/failed, `file_name`, `size_bytes`, `row_count`, `error` (short code). RLS select super admin. Audited.
- `private.backup_oauth_states` (state, PKCE verifier, user, return origin; 10 minutes, one use).
- Vault secrets `lifestyle_backup_passphrase`, `lifestyle_google_client_secret`, `lifestyle_google_refresh_token`, `lifestyle_backup_cron_secret` via `private.set_backup_secret` / `private.get_backup_secret` (no API role can read).
- Super admin RPCs: `admin_backup_check`, `admin_get_backup_settings` (shows only whether secrets are set), `admin_save_backup_schedule`, `admin_save_drive_settings`, `admin_set_backup_secret` (passphrase ≥ 12, client secret; audited without the value), `admin_disconnect_drive`.
- Service-role RPCs (Edge Functions only): `service_backup_secret`, `service_backup_settings`, `service_backup_users` (ids + emails), `service_backup_run_start/finish`, `service_oauth_state_save/take`, `service_drive_connected`, `service_drive_folder`.
- Cron `backup-tick` every 15 min → `private.backup_tick()` (closes runs stuck > 30 min; `private.backup_slot_open` allows up to 3 tries per slot, none after a success; posts to `run_url` with `x-backup-secret` when due, slot from `private.backup_latest_slot`).
- Edge Functions: `backup-export` (JWT), `google-drive-connect` (JWT), `backup-run` (cron secret), `google-drive-callback` (one-time state).

## Platform subscriptions (session 027)
[[decisions#ADR-030]]. Platform-global tables (no `org_id`) except payments.
- `platform_plans`: name (unique, any case), description, `price numeric(12,2)` ≥ 0, `currency`, `billing_cycle` enum monthly/quarterly/annual, `active`. RLS select super admin only. Audited.
- `organizations.platform_plan_id` → `platform_plans` (restrict).
- `platform_billing_settings` (one row): `auto_suspend` (false), `grace_days` (7, 0–90). RLS select super admin. Audited.
- `platform_payments`: org_id (cascade only if the company is deleted by the DB owner), plan_id, amount, currency, `method` enum (bank_transfer, cash, e_wallet, card, other), reference, paid_on, period_from/to. Immutable (`private.money_rows_are_immutable`), audited. RLS select: super admin, or owner/admin of that company.
- `notifications` + `due_on date`, `days_left smallint`; kind `subscription_due`; one per person, company, due date and step (unique index).
- RPCs (super admin, MFA): `admin_upsert_platform_plan`, `admin_set_company_plan`, `admin_record_platform_payment` (returns new paid_until), `admin_save_billing_settings`, `admin_billing_overview`. Owner/admin: `get_my_subscription(org_id)`. `get_my_notifications` replaced (adds due_on, days_left; subscription rows only while still owner/admin).
- Cron `platform-billing-tick` daily 01:00 UTC → `private.platform_billing_tick()` (reminders at 7, 1, 0, −1 days; auto-suspend when on).

## Club user management and limits (2026-12-11)
[[decisions#ADR-031]]. Migration `20261211070000_club_user_management.sql`.
- `organizations.max_coaches`, `max_courts` (all active resources), `max_lesson_types`: integer 1–100,000 or null (no limit); written only by `admin_upsert_company` (new trailing params `p_max_coaches`, `p_max_courts`, `p_max_lesson_types`).
- Triggers `coaches_enforce_limit`, `resources_enforce_limit`, `lesson_types_enforce_limit` → `private.enforce_org_item_limit(kind)`: on a new or restored active row, lock the company row and refuse at the limit (`P0001`, hint `org_coach_limit_reached` / `org_court_limit_reached` / `org_lesson_type_limit_reached`). Counts via `private.org_item_count`.
- `org_limits(org_id)` → (kind users|coaches|courts|lesson_types, used, max): owner/admin or super admin.
- `admin_list_companies()` adds max/used for coaches, courts, lesson types.
- `private.require_org_user_manager(org_id)`: super admin (MFA) → true; owner/admin of an active club → false; else 42501 (hint `org_inactive` when suspended). `private.check_club_side_change`: club side can't touch owners (hint `owner_role_super_admin_only`) or their own row (hint `own_membership`).
- `admin_add_org_member`, `admin_set_org_member_role`, `admin_set_org_member_status` replaced to use them; `admin_check_can_add_org_member(org_id, role default null)` replaces the one-argument version. `org_members` table RLS unchanged (direct writes super admin only).
