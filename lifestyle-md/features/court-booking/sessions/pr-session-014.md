---
type: pr-text
feature: court-booking
session: "014"
status: ready
tags: [type/pr, feature/court-booking]
created: 2026-12-10
updated: 2026-12-10
---
# PR text — session 014

**Base:** `feat/court-booking-checkout` (session 013). Merge 011 → 012 → 013 first, then retarget this PR to `main` · **Branch:** `feat/court-booking-staff`

**Title:** feat(court-booking): staff bookings calendar with walk-ins, move and block (session 014)

## Summary
Front desk gets a Bookings calendar in the club console. It uses the same time × court grid as members, in a denser version that shows who booked each time. Staff click a free time to book it for a member or a walk-in, click a booking to move or cancel it, and owners/admins can block a time for maintenance. Updates live.

## Walk-ins (built as suggested, please confirm — ISS-018)
1. Only the walk-in's name is stored (no account, no phone or email).
2. They pay the non-member price; time without a non-member price can't be booked.
3. Only staff see the name; members see "Booked".
4. Usual rules apply (hours, advance window, blocks, no overlaps) except the member daily limit.

## Changes
- Migration `20261210010000_staff_calendar.sql`: `booking_groups.guest_name` + member-or-guest check; `create_booking_group` gains `p_user_id`/`p_guest_name` (staff only for others); `staff_get_booking_day`, `staff_find_members`, `staff_move_booking` (cancel + rebook in one transaction).
- `/app/:orgSlug/bookings`: staff variant of `BookingGrid`, new booking panel (member search / walk-in / block), booking panel (move / cancel).
- No drag-to-move (Bryan's "ok"): move is in the booking panel.

## Tests
- pgTAP 21 new (355 total), incl. members and other clubs refused, move onto a taken slot changes nothing.
- Vitest 8 new; E2E walk-in at the non-member price, move, block with axe on desktop and 360px.
- `npm run pre-push-gatekeeper`: PASS 10/10.

## Screenshots
![[session-014-staff-desktop.png]] ![[session-014-walkin-phone.png]]

🤖 Generated with [Claude Code](https://claude.com/claude-code)
