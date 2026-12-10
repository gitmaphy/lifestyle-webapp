---
type: session
feature: "[[memberships]]"
date: 2026-12-10
status: done
tags: [type/session, feature/memberships, area/member, area/shared]
---
# 2026-12-10 — Free court hours, punch-card visits, member Membership page (session 017)

**Feature:** [[memberships]] · **Prompt:** [[session-017-member-membership-and-entitlements]] · **Branch:** `feat/memberships-entitlements` (stacked on `feat/memberships-plans`)

## Confirm before starting
Bryan approved all six defaults (2026-12-10): free hours reset on the 1st (club month); used first, the rest at the member price; cancel before the cut-off gives them back, a late cancel or no-show keeps them used; one punch-card visit per booking; front-desk bookings use them too; expiry reminder 7 days before the end.

## Done
- Migration `20261210040000_entitlements.sql` ([[decisions#ADR-021]]): `entitlement_usage` ledger (read-only RLS, audited); `private.apply_entitlements` called by `create_booking_group` after each slot (membership row locked, free minutes off at the slot's own rate, group total = what is charged); `bookings_release_entitlements` trigger gives back on early cancel, club move or expiry; `get_my_entitlements`; `membership_expiring` notifications (daily cron, once per membership, skipped when a renewal follows); `get_my_notifications` returns plan and end date.
- Member app: Membership page `/c/:orgSlug/membership` (plan, dates, free hours left per sport, punch-card visits), nav item, Review says "Total before free hours" with free time left; bell opens Membership for reminders.
- Buttons: primary/danger hover now darkens towards the page text instead of fading, so a brand colour at exactly 4.5:1 stays readable (axe caught it on the Review page).
- Local ports moved 573xx → 564xx: Windows reserved 57253–57452 and restarting winnat needs admin rights.

![[session-017-membership-phone.png|200]]

## Tests
pgTAP 35 new + a two-connection race (447 total): partial free hour, group total, early/late cancel, club move, next month, expired membership, punch-card visit per reservation, who reads usage, reminders once. Vitest 3 new (248). E2E: Review note and Membership page with axe. Gatekeeper PASS 10/10.

## Reviews
code-review (membership row lock, definer read limited to the caller, release rules match the defaults), accessibility-review (progress bars named per sport, text beside every bar; hover contrast fixed), ux-copy (plain "1.5 hours left of 4 hours").

## Follow-ups
- Grid and Review show the price before free hours; My bookings shows what is charged.
- Phone tab bar is tight with five items at 375px ("My bookings" next to "Membership"); consider shorter labels.
- "Expire memberships" needs no job: state is worked out from dates.
