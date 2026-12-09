---
type: session
feature: "[[facilities-and-resources]]"
date: 2026-12-09
status: done
tags: [type/session, feature/facilities-and-resources, area/console]
---
# 2026-12-09 — Facilities, courts and maintenance blocks (session 009)

**Feature:** [[facilities-and-resources]] · **Prompt:** [[session-009-facilities-and-courts]] · **Branch:** `feat/facilities-resources` (from `main` after PR #6)

## Goal
Clubs set up facilities for their enabled features and the courts inside them, and block courts for maintenance.

## Done
- **Migration** `20261209040000_facilities.sql`: `facilities`, `resources`, `resource_blocks` (all with `org_id`). Facility FK `(org_id, facility_type)` → `org_features`, so a facility exists only for a feature the club has. Courts and blocks must be in the same company as their facility (composite FKs). Exclusion constraint: no overlapping blocks on one court. Audited; no deletes of facilities or courts (archive).
- **RLS**: helpers `facility_readable`, `facility_manageable`, `facility_manageable_by_id`, `resource_manageable`. Company users see nothing while the feature is off; super admin still sees it (platform config). Owner/admin of an active club write; staff and coaches read; members see active facilities and courts only; block reasons are owner/admin/staff only. Courts and blocks of an archived facility are frozen.
- **Extensibility ([[decisions#ADR-013]])**: `facility_types.config` holds the resource noun and details (select options, yes/no), validated by a check constraint; court details validated by a trigger against it. Gym = Areas, Tennis/Pickleball = Courts with Surface + Indoor.
- **Console**: `/facilities/:type` list (add facility, empty state), `/facilities/:type/:id` detail (courts table, add/edit/archive/restore, upcoming blocks with Block time and Remove). Times entered and shown in the club time zone (`date-fns-tz`).

## Tests
- pgTAP `008_facilities` (37): owner creates; attribute validation; duplicate names; feature the club doesn't have; other company; overlapping/back-to-back/empty blocks; no type change; no deletes; audit; staff read-only; members don't see blocks or archived courts; cross-company; feature off hides for owner/member, super admin still sees; re-enable restores; suspended read-only; archived facility frozen; catalogue config checks.
- Vitest 18 new (193 total): config, range parsing, club time, list/detail pages.
- Playwright: super admin enables Pickleball, owner adds a hall with 4 courts and a block, feature off hides it, on again restores it unchanged; axe on each step.

## Reviews
- code-review: archived facilities weren't frozen in the database (fixed + test); suspension not tested (added).
- accessibility-review: row actions keep the visible word in their names; status as text + icon; axe clean.
- ux-copy: plain labels ("Block time", "Add your first court"); reason hint says members don't see it.
- Gatekeeper: lint fail (number in template string in E2E) → fixed → PASS 10/10.

## Notes
- Blocks vs existing bookings is checked when bookings arrive ([[session-011-booking-engine]] RPC).
- After `supabase db reset` the edge runtime can break (InvalidWorkerCreation); restart `npm run functions:serve`.

## Next step
[[session-010-hours-and-price-rules]].
