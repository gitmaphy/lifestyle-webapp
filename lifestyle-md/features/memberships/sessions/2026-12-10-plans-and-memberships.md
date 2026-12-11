---
type: session
feature: "[[memberships]]"
date: 2026-12-10
status: done
tags: [type/session, feature/memberships, area/console]
---
# 2026-12-10 — Membership plans and memberships (session 016)

**Feature:** [[memberships]] · **Prompt:** [[session-016-plans-and-memberships]] · **Branch:** `feat/memberships-plans` (stacked on `feat/notifications-in-app`)

## Confirm before starting
Bryan said "ok" (2026-12-10) to the defaults in [[issues#ISS-006]]: plan types monthly, annual, day pass, punch card; per-sport access plus free court hours a month (class credits later); member price only with an active membership; freeze adds the frozen days to the end date; one price per plan, no proration or refunds until session 018.

## Done
- Migration `20261210030000_memberships.sql` ([[decisions#ADR-020]]): `membership_plans`, `membership_plan_features`, `memberships` (one at a time per person: exclusion constraint on the date range), audit trail, read-only RLS (staff read, members read their own, support visit read).
- RPCs (owner/admin of an active club): `save_membership_plan` (type fixed after creation, only enabled sports), `set_membership_plan_active`, `assign_membership`, `renew_membership`, `freeze_membership`, `unfreeze_membership` (end date and later memberships move by the frozen days), `cancel_membership`; `staff_list_members`, `get_member_memberships`.
- `private.price_audience_for` now: member price only with an active, running, not-frozen membership with visits left. Console "From ₱X an hour" shows the member price to staff.
- Console: Members page (state filter in the URL, side panel to sell, renew, freeze, unfreeze, cancel with confirmation) and Membership plans page (add, edit, archive, restore). Front desk read-only.

![[session-016-plans-desktop.png|400]] ![[session-016-member-phone.png|200]]

## Tests
pgTAP 35 new (408 total); existing booking tests now give test members a membership. Vitest 4 new (245 total). E2E: owner adds a plan and sells it to the member before the booking flow; axe on both panels. Gatekeeper PASS 10/10.

## Reviews
code-review (2 fixed: deleting a company was blocked by plan links, now cascades; console "from" price vanished for staff without a membership). accessibility-review (state badges icon + text, labelled filter and fields, axe clean). ux-copy (database errors written for people; cancel dialog says no refund here).

## Problems
- An E2E text check matched the bell's live announcement too ("Booking cancelled"); made it exact.

## Next
[[session-017-member-membership-and-entitlements]]: member view of their plan and using free hours in bookings.
