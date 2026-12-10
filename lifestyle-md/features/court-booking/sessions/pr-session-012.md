---
type: pr-text
feature: court-booking
session: "012"
status: ready
tags: [type/pr, feature/court-booking]
created: 2026-12-09
updated: 2026-12-09
---
# PR text — session 012

**Base:** `feat/court-booking-engine` (session 011). Merge 011 first, then retarget this PR to `main` · **Branch:** `feat/court-booking-grid`

**Title:** feat(court-booking): member Book tab with the time × court grid (session 012)

## Summary
Members now have a Book tab that follows the reference layout. It shows a date header with a Today pill, a switch between court types with a "from ₱/hr" price, and a time × court grid grouped into Early Morning, Morning, Afternoon and Evening. Members can see which slots are booked or blocked, and can select slots on any court. Checkout comes in session 013.

## Changes
- `get_booking_day(org, type, date)` returns the whole day's grid in one database call (ADR-016):
  - it covers every slot on every active court;
  - each slot has the member's own price, worked out by the database, and a state (available, booked, blocked, past or not bookable);
  - it never says who booked a slot.
- `/c/:orgSlug/book`:
  - **Date header:** prev / picker / next, limited to today through the advance window. The date and court type are kept in the URL.
  - **Court-type switch:** one option per enabled feature, each with its "from" price.
  - **Grid:**
    - a sticky time column shows each time range and its price;
    - there is one column per court;
    - every cell state has text or an icon as well as a colour;
    - cells have names such as "Court 2, 9:00 to 10:00 AM, ₱265, available";
    - arrow keys, Home and End move between cells (roving tabindex), and Enter or Space selects.
  - **Selection summary bar:** shows the number of slots and the total.
  - Members select one day at a time unless the club allows multi-day booking.
  - The grid refreshes every minute and when the tab regains focus. If someone else takes a selected slot, it is removed and the member is told.
- **Phones:** the grid scrolls sideways with the time column fixed. When there are more than two courts, a court filter appears. Focused cells are never hidden under the fixed column or the summary bar.

## Migrations
- `supabase/migrations/20261209070000_booking_day.sql`

## Tests
- pgTAP: 10 new (323 in total). Vitest: 10 new (221 in total).
- Playwright: a member browses dates, switches court type and selects slots with the mouse and keyboard, on desktop and on a 360px phone. Axe checks run on each step.
- Gatekeeper: PASS 10/10.

## Screenshots
- Desktop: `lifestyle-md/attachments/session-012-book-desktop.png`
- Phone (360px): `lifestyle-md/attachments/session-012-book-phone.png`

## Notes
- Only the Book tab exists so far. Coaches, Open Plays and Feed will appear when those sessions are built.
- Availability refreshes every minute for now. Realtime updates are planned for later.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
