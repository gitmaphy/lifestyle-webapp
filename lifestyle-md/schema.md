---
type: schema
tags: [core]
created: 2026-12-02
updated: 2026-12-03
---
# Schema
> Update on every migration. Baseline from CLAUDE.md §5. Local stack: API 57321, DB 57322.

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
- `is_super_admin()`, `org_role(org_id)`, `is_org_member(org_id)`, `has_org_role(org_id, roles[])`, `org_is_active(org_id)`

## Cron jobs
- expire unpaid pending bookings (planned), membership expiry reminders (planned)

## Migrations
- `20261203000000_extensions.sql` — `btree_gist` in schema `extensions` (session 001). pgTAP is created inside each test file's transaction, never by a migration.

## Company access (ADR-005, planned for session 002)
- `organizations.max_users` (super admin only) + trigger `enforce_org_user_limit` on `org_members`
- `org_features(org_id, facility_type, enabled)` (super admin only) + helper `org_feature_enabled()`
- `org_members` insert/update/delete: super admin only
