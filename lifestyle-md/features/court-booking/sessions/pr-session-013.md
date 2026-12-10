---
type: pr-text
feature: court-booking
session: "013"
status: ready
tags: [type/pr, feature/court-booking]
created: 2026-12-10
updated: 2026-12-10
---
# PR text — session 013

**Base:** `feat/court-booking-grid` (session 012). Merge 011, then 012, then retarget this PR to `main` · **Branch:** `feat/court-booking-checkout`

**Title:** feat(court-booking): review and confirm, live availability and My bookings (session 013)

## Summary
Members can now finish a booking. They pick slots across several dates (when the club allows it), review them, and confirm in one step. The grid updates live when someone else books. A new My bookings page lists upcoming and past bookings, lets members cancel before the club's cut-off, and adds a booking to their calendar. Payment is at the club until online payments arrive (session 019).

## Booking defaults used (ISS-004, built on Bryan's "ok"; please confirm)
1. Bookings are confirmed straight away and paid at the club.
2. Multi-day bookings are all or nothing.
3. Members cancel up to the cut-off (24 h by default), staff any time, no refunds yet.
4. The daily limit counts all courts and sports together.
5. Owners, admins and front desk can book for members (no UI for that yet).

## Changes
- **Selection** is kept across dates and court types for the browser tab (courts and times only, no personal data). The sticky bar now has **Continue**.
- **Review** (`/c/:orgSlug/book/review`): slots grouped by date with prices from the database, total, remove buttons, and a "Pay at the club" note.
- **Confirm** calls `create_booking_group` once. There is no optimistic update and double submits are blocked. If a slot was just taken, the member is told which court and time, the slot is removed, and nothing is booked.
- **Live availability** (ADR-017): booking and block changes are broadcast on a private Realtime topic per club with only the court and times. Only that club's members can listen. Grids reload on each message; the 60-second refresh stays as a fallback.
- **My bookings** (`/c/:orgSlug/bookings`): upcoming, then past and cancelled; status shown as text and icon; cancel with a confirmation ("Keep booking" / "Cancel booking") until the cut-off, then "Too late to cancel online. Contact the club."; add to calendar (.ics).
- Toasts sit above the phone tab bar and have a 24 px close button.
- E2E: the companies file's set-up and clean-up hooks now run on desktop only (the mobile worker was removing test members during the desktop run).

## Migrations
- `supabase/migrations/20261210000000_checkout.sql`

## Tests
- pgTAP: 11 new (334 in total): messages carry no names, private topic, only club members may listen, My bookings shows only your own, cut-off flag.
- Vitest: 7 new plus .ics (228 in total): review totals, single submit, conflict handling, cancel and refused cancel, empty states.
- Playwright: multi-day booking, two browsers confirming the same slot (exactly one wins, the other is told), live update without reload, cancel before and after the cut-off, axe on desktop and 360px.
- Gatekeeper: PASS 10/10.

## Screenshots
- Review (desktop): `lifestyle-md/attachments/session-013-review-desktop.png`
- My bookings (360px phone): `lifestyle-md/attachments/session-013-my-bookings-phone.png`

## Known follow-ups
- A booking on a court that was later archived drops out of My bookings (the court is hidden from members).
- Availability messages still go out for a feature the super admin turned off (court and time only, no names).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
