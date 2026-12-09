---
type: pr-text
feature: court-booking
session: "011"
status: ready
tags: [type/pr, feature/court-booking]
created: 2026-12-09
updated: 2026-12-09
---
# PR text — session 011

**Base:** `main` · **Branch:** `feat/court-booking-engine`

**Title:** feat(court-booking): booking engine with database-enforced no double booking (session 011)

## Summary
This adds the booking engine, in the database only. A court can never be booked twice for the same time, because the database itself refuses it, even when two people book at the same moment. Every booking is checked and priced by the database in a single step. A booking of several slots either goes through in full or not at all. There is no UI yet: the member booking screen comes in session 012.

## Changes
- `booking_groups` and `bookings`:
  - time ranges, prices as `numeric(12,2)` with currency, and a status;
  - exclusion constraint `bookings_no_overlap` on active bookings per court (ADR-002).
- `create_booking_group(org, items, user)` works in one transaction and is all or nothing (ADR-015). It checks that:
  - the club is active, and the person booking is an active member;
  - only owners, admins and front desk book for someone else;
  - the feature is on and the court is active;
  - the slot hasn't started and is within the advance window;
  - the slot fits the slot grid and isn't blocked;
  - the club is open and the time has a price (`quote_price`);
  - the multi-day setting allows it, and the daily hour limit isn't exceeded.

  Price, status and who the booking is for never come from the app.
- Locking: one booking at a time per person, and courts are locked in a fixed order. The exclusion constraint is the last line of defence.
- `get_availability(org, type, date)` returns taken and blocked times, never who booked them.
- `cancel_booking(id)`: members can cancel their own booking until the club's cut-off; owners, admins and front desk can cancel any time. There are no refunds yet.
- Maintenance blocks can't be added on top of bookings, or moved onto them.
- A pg_cron job expires unpaid holds every minute. It's ready for online payment, but bookings are confirmed straight away for now.
- Row-level security:
  - members read their own bookings, and staff read the club's, while the feature is on;
  - the super admin reads them only during a support visit;
  - nobody writes to the tables directly, only through the functions;
  - every change is audited.

## Migrations
- `supabase/migrations/20261209060000_booking_engine.sql` (enables pg_cron)

## Tests
- pgTAP: 49 rule tests, plus a race test that uses two real connections: two members book the same slot at once, and exactly one wins. 313 tests in total.
- Gatekeeper: PASS 10/10.

## Screenshots needed
- None (database only).

## Open questions (ISS-004, defaults built)
- Bookings are confirmed straight away (pay at the club).
- All or nothing: if one slot fails, nothing is booked.
- Members can cancel up to the cut-off and staff any time; no refunds.
- The daily limit counts every court and sport together.
- Staff can book for members.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
