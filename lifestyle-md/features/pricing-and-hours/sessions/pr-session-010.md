---
type: pr-text
feature: pricing-and-hours
session: "010"
status: ready
tags: [type/pr, feature/pricing-and-hours]
created: 2026-12-09
updated: 2026-12-09
---
# PR text — session 010

**Base:** `main` · **Branch:** `feat/pricing-hours`

**Title:** feat(pricing): opening hours, slot length and server-side price rules (session 010)

## Summary
Clubs can now set opening hours, a booking slot length and prices for each facility. Prices can differ for peak and off-peak times, for members and non-members, and for a single court. Prices are worked out only in the database, so the app can never charge a price it calculated itself. The console warns when open times have no price, because members can't book those times.

## Changes
- `facilities.slot_minutes`: 30, 60, 90 or 120 minutes, default 60.
- `operating_hours`: one opening time and one closing time per day, and closing at midnight is supported. Saving replaces the whole week in one step (`set_facility_hours`).
- `price_rules`:
  - set per facility or per court, by day of the week, time range, and member or non-member;
  - prices stored as `numeric(12,2)` and never negative;
  - two prices at the same level that overlap are refused;
  - a court's own price beats the facility price (ADR-014).
- `quote_price(org, court, time range, user)` is the only place a price is worked out:
  - each minute is charged at the rate for that time;
  - it refuses closed or unpriced times, courts that aren't available, and ranges over 24 hours;
  - members can only get a quote for themselves or a guest.
- `get_facility_from_price` provides the "from ₱/hr" label.
- Row-level security follows the facility: members can read, while owners and admins of an active club with the feature on can make changes. Every change is recorded in the audit log.
- Console: an Opening hours card with the number of slots per day, a Prices card with warnings for unpriced times and an add/edit/delete panel, and the "from" price on the feature page.
- Shared: a slot generator in the club's time zone that handles daylight-saving changes and groups slots by part of the day, plus a money formatting helper.

## Migrations
- `supabase/migrations/20261209050000_hours_and_prices.sql`

## Tests
- pgTAP: 33 new tests (259 in total). Vitest: 211. Playwright: the owner sets opening hours and a ₱265 price, then sees it in the price list and on the feature page. Axe checks run on every step.
- Gatekeeper: PASS 10/10.

## Screenshots needed
- Opening hours card (owner and staff views)
- Prices card with the gap warning
- Add price panel, on desktop and at 360px

## Open questions (ISS-017)
- Part-of-day boundaries: built as 8:00 AM, noon and 5:00 PM.
- Who pays the member price: built as anyone with an active role at the club.
- Times with no price: built as not bookable.
- Bookings that cross peak and off-peak: built so each minute is charged at its own rate.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
