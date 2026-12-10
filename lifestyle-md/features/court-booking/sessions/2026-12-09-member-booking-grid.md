---
type: session
feature: "[[court-booking]]"
date: 2026-12-09
status: done
tags: [type/session, feature/court-booking, area/member]
---
# 2026-12-09 — Member booking screen (session 012)

**Feature:** [[court-booking]] · **Prompt:** [[session-012-member-booking-grid]] · **Branch:** `feat/court-booking-grid` (stacked on `feat/court-booking-engine`)

## Goal
The member Book tab matching ![[court-booking-reference.png|200]].

## Done
- Migration `20261209070000_booking_day.sql`: `get_booking_day(org, type, date)` — the grid in one call (batch quote, [[decisions#ADR-016]]).
- `/c/:orgSlug/book` (`src/areas/member/book/BookPage.tsx`), `src/features/booking/**`: date bar (Today pill, prev/picker/next inside the advance window, date + type in the URL), court-type switch with from-price, grid (sticky time column with range + lowest price, part-of-day groups, cell states with text/icon), roving tabindex, selection summary bar, refetch every minute and on focus with "was just taken" removal, court filter on phones.
- Tabs: only Book for now; Coaches, Open Plays and Feed appear when their sessions are built.

![[session-012-book-desktop.png|400]] ![[session-012-book-phone.png|160]]

## Tests
pgTAP 10 (323 total), Vitest 10 new (221 total), E2E member flow desktop + 360px with axe. Gatekeeper PASS 10/10.

## Reviews
- design-system: tokens only; selected = primary, booked = muted, blocked = warning-soft + lock icon.
- ux-copy: "Not bookable", "Closed", "was just taken, so we removed it", "Multi-day booking is on".
- accessibility-review: 2 fixed (focused cell kept clear of the sticky column and summary bar — WCAG 2.4.11; date picker fallback).
- code-review: no blocking findings. Follow-ups: Realtime instead of 60 s refresh (013/014); natural sort for "Court 10".

## Next step
[[session-013-checkout-and-my-bookings]].
