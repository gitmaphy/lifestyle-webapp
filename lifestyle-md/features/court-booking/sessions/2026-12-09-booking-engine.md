---
type: session
feature: "[[court-booking]]"
date: 2026-12-09
status: done
tags: [type/session, feature/court-booking, area/shared]
---
# 2026-12-09 — Booking engine (session 011)

**Feature:** [[court-booking]] · **Prompt:** [[session-011-booking-engine]] · **Branch:** `feat/court-booking-engine` (from `main` with 010)

## Goal
Correct, atomic, double-booking-proof bookings in the database before any booking UI.

## Done
- Migration `20261209060000_booking_engine.sql`: `booking_status` enum, `booking_groups`, `bookings` with `bookings_no_overlap` exclusion constraint ([[decisions#ADR-002]]).
- `create_booking_group(org, items, user)`: one transaction, all or nothing ([[decisions#ADR-015]]). Checks club active, caller and booker are active members, only owner/admin/staff book for others, court + facility active and feature on, not started, within advance days, on the slot grid, not blocked, priced and open (`quote_price`), multi-day setting, daily hour limit. Error hints: slot_taken, blocked, in_past, beyond_window, not_slot_aligned, outside_hours, no_price, multi_day_off, over_daily_limit, unavailable.
- Concurrency: per-person advisory lock (daily limit), court rows locked in id order (blocks lock them too), exclusion constraint as last line.
- `get_availability(org, type, date)`: resource_id, during, status (booked/blocked) only.
- `cancel_booking(id)`: own booking before `cancel_cutoff_hours`, owner/admin/staff any time; no refunds.
- Blocks can't be added or moved over active bookings. pg_cron `expire-pending-bookings` every minute.
- RLS: members read own bookings, owner/admin/staff the club's (feature gate), super admin during a support visit; no direct writes. Audited.

## Tests
- pgTAP `010_booking_engine` (49): price/status/booker from the DB, booking for others, every rule, nothing kept on failure, multi-day all-or-nothing, privacy, other club, cancel rules, disabled feature, suspended club, expiry, cron job, audit.
- pgTAP `011_booking_concurrency` (5): two connections book the same slot, exactly one wins.
- Total 313 pass. Gatekeeper PASS 10/10.

## Reviews
- system-design: locks + exclusion constraint; one booking group per person at a time.
- code-review: 2 fixed (court lock limited to the club; block update over bookings refused). Noted: a member can still cancel a booking while its feature is off (harmless, staff UI later).

## Open — [[issues#ISS-004]] (asked 2026-12-09, defaults built)
Confirmed straight away (pay at club, holds later); all-or-nothing; member cancel up to cut-off, staff after, no refunds; daily limit across all sports; staff book for members.

## Next step
[[session-012-member-booking-grid]] (needs a batch price for the grid).
