---
type: session
feature: "[[court-booking]]"
date: 2026-12-10
status: done
tags: [type/session, feature/court-booking, area/member]
---
# 2026-12-10 — Review, confirm, live availability and My bookings (session 013)

**Feature:** [[court-booking]] · **Prompt:** [[session-013-checkout-and-my-bookings]] · **Branch:** `feat/court-booking-checkout` (stacked on `feat/court-booking-grid`)

## Confirm before starting
[[issues#ISS-004]]: Bryan replied "ok" / "start now the next session" to the five suggested defaults. Built with them; still flagged as defaults in the PR.

## Done
- Migration `20261210000000_checkout.sql`: booking/block triggers broadcast `{resource_id, starts_at, ends_at}` on private topic `availability:<org_id>` (Realtime broadcast, members of the club only, never who); `get_my_bookings(org)` with `can_cancel` ([[decisions#ADR-017]]).
- Selection store (`src/features/booking/selection.ts`, `useSyncExternalStore`, sessionStorage, courts and times only) — no Zustand dependency needed.
- `/c/:orgSlug/book/review`: slots by date, total, pay-at-club note, Confirm (one request, no optimistic update); conflicts name the court and time, remove it, nothing booked.
- `/c/:orgSlug/bookings`: upcoming / past and cancelled, cancel before the cut-off (confirmation "Keep booking"/"Cancel booking"), add to calendar (.ics), "Pay at the club".
- Toasts sit above the phone tab bar; 24 px close button (WCAG 2.5.8). E2E companies hooks run on desktop only (mobile worker removed members mid-run).

![[session-013-review-desktop.png|400]] ![[session-013-my-bookings-phone.png|160]]

## Tests
pgTAP 11 (334 total), Vitest 7 + .ics (228 total), E2E multi-day, two-browser race (exactly one wins), live update without reload, cancel before/after cut-off, axe desktop + 360px. Live updates also checked by hand: member receives, other club refused. Gatekeeper PASS 10/10.

## Reviews
ux-copy, code-review, accessibility-review: calendar button name contains its visible text (2.5.3), "Past" not "Played", softer price note, live-update failure falls back quietly.

## Follow-ups
Bookings on an archived court drop out of My bookings (RLS hides the court); broadcast still fires for a disabled feature (court + time only). Next: [[session-014-staff-calendar]].
