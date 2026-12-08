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
