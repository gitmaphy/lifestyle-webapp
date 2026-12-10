---
type: session
feature: "[[court-booking]]"
date: 2026-12-10
status: done
tags: [type/session, feature/court-booking, area/console]
---
# 2026-12-10 — Staff bookings calendar, walk-ins and blocks (session 014)

**Feature:** [[court-booking]] · **Prompt:** [[session-014-staff-calendar]] · **Branch:** `feat/court-booking-staff` (stacked on `feat/court-booking-checkout`)

## Confirm before starting
- Drag to move: Bryan said "ok" to the suggestion; built without drag (move from the booking panel; keyboard and touch first).
- Walk-ins [Confirm [[issues#ISS-018]]]: built as suggested — name only, non-member price, staff only see the name, usual rules except the member daily limit. Branch not pushed until Bryan answers.

## Done
- Migration `20261210010000_staff_calendar.sql`: `booking_groups.guest_name` (member or guest, never both), `create_booking_group(..., p_user_id, p_guest_name)` (walk-ins staff only), `staff_get_booking_day`, `staff_find_members`, `staff_move_booking` (cancel + rebook in one transaction) ([[decisions#ADR-018]]).
- `/app/:orgSlug/bookings`: shared `BookingGrid` in a dense staff variant (names, block reasons, no prices), live updates, 30 days back, court filter on phones.
- Free time → side panel: book for a member (search by name/email) or a walk-in (name); owner/admin can block the time with a reason.
- Booking → side panel: move to another free court/time the same day (re-priced) or cancel with confirmation.

![[session-014-staff-desktop.png|400]] ![[session-014-walkin-phone.png|160]]

## Tests
pgTAP 21 (355 total): walk-in, member booking by staff, blank/both names, daily limit skipped, non-member price, members refused walk-ins/staff grid/search, other club refused grid and move, move onto a taken slot keeps the original. Vitest 8 (236 total). E2E walk-in at the non-member price, move, block, axe desktop + 360px. Gatekeeper PASS 10/10.

## Reviews
code-review (staff-only checks in every RPC, move is atomic, no names to members), accessibility-review (staff cells have full accessible names incl. who booked; radio groups with legends; 44px targets), ux-copy (errors say "This time…" and "Nothing changed.").

## Follow-ups
- Move to another day (today: same day only).
- Members page (session 016) can link to a member's bookings.
