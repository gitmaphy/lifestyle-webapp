---
type: session
feature: "[[pricing-and-hours]]"
date: 2026-12-09
status: done
tags: [type/session, feature/pricing-and-hours, area/console]
---
# 2026-12-09 — Opening hours, slot length and prices (session 010)

**Feature:** [[pricing-and-hours]] · **Prompt:** [[session-010-hours-and-price-rules]] · **Branch:** `feat/pricing-hours` (from `main` with 009)

## Goal
Each facility has opening hours, a slot length and prices computed only in the database.

## Done
- **Migration** `20261209050000_hours_and_prices.sql`: `facilities.slot_minutes` (30/60/90/120, default 60); `operating_hours` (one range per day, ISO weekday 1=Mon, 24:00 = midnight); `price_rules` (facility or court, weekdays, time range, member/non_member, `numeric(12,2) >= 0`, optional name). Same-level overlaps refused by a trigger that locks the facility; a court price beats the facility price ([[decisions#ADR-014]]).
- `quote_price(org, court, range, user)`: per-minute pricing at each time's rate, in the club time zone; refuses ranges > 24 h, closed time, unpriced time, unavailable courts; members quote for themselves or guests, owner/admin/staff for anyone. `get_facility_from_price` for "from ₱/hr". `set_facility_hours` saves the week atomically (runs as the caller, RLS applies).
- **Console** (facility page): Opening hours card (slot length, day rows with slot counts, read-only list for staff), Prices card (table, warnings for open times without a price, add/edit/delete panel). Feature page shows "From ₱265.00 an hour."
- **Shared**: `src/lib/slots.ts` (slot generator, part-of-day grouping, DST-safe), `src/lib/money.ts`.

## Tests
- pgTAP `009_hours_and_prices` (33): hours RPC, slot length check, one row per day, peak/off-peak/non-member, split across bands, court override and its days, before opening, > 24 h, unpriced time refused (never free), member can't quote for others, staff can, staff can't edit, from-price, other club, disabled feature, audit.
- Vitest 18 new (211 total): slots incl. New York spring-forward, part-of-day boundaries, midnight, gaps, formatting, money, hours and price UI.
- Playwright: owner opens all days, sees the gap warning, adds ₱265 all day, sees it in the table and "From ₱265.00 an hour" (axe each step).

## Reviews
- code-review: no blocking findings; follow-up — the booking grid (011) needs a batch quote, not 1 call per cell.
- accessibility-review: day checkboxes named "Open on Monday"; errors linked to inputs and named by day; warning has a heading + icon; axe clean.
- ux-copy: "Some open times have no price, so they can’t be booked"; midnight hint.
- Gatekeeper PASS 10/10 first run.

## Open (asked 2026-12-09, defaults built) — [[issues#ISS-017]]
Part-of-day boundaries 8/12/17; member price = any active role; unpriced time not bookable; per-minute split across bands.

## Next step
[[session-011-booking-engine]].
