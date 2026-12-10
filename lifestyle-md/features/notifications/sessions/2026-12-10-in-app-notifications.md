---
type: session
feature: "[[notifications]]"
date: 2026-12-10
status: done
tags: [type/session, feature/notifications, area/shared]
---
# 2026-12-10 — In-app notifications and booking reminders (session 015)

**Feature:** [[notifications]] · **Prompt:** [[session-015-in-app-notifications]] · **Branch:** `feat/notifications-in-app` (stacked on `feat/court-booking-staff`)

## Confirm before starting
- [[issues#ISS-008]] provider: out of scope; only the adapter type is built.
- Reminder time [Confirm [[issues#ISS-019]]]: built 2 hours before the start, only for bookings made at least 2 hours ahead.
- Bryan said "proceed to next session" after the walk-in question; taken as go-ahead on [[issues#ISS-018]] defaults (still flagged).

## Done
- Migration `20261210020000_notifications.sql` ([[decisions#ADR-019]]): `notifications` (ids only, own rows, no direct writes), triggers for confirmed (one per reservation), cancelled (by staff or member), moved (one notification from `staff_move_booking`); walk-ins none; reminder job every 5 min (`private.send_booking_reminders(p_now)`); private broadcast `notifications:<user_id>`; `get_my_notifications`, `mark_notifications_read`.
- `NotificationsBell` in the club console and member app (admin shell has none): unread count, list, mark one or all read, polite live announcement; opens My bookings / the staff calendar.
- `supabase/functions/_shared/notifier.ts`: `Notifier` type + no-op; rules for previews without personal data.

![[session-015-bell-phone.png|200]]

## Tests
pgTAP 18 (373 total) incl. time-travel reminders, own rows only, no direct writes, ids-only columns. Vitest 5 (241 total). E2E: a two-slot booking arrives live in the bell as one notification. Gatekeeper PASS 10/10.

## Reviews
code-review (definer functions pinned, read through RLS, idempotent reminders), accessibility-review (dark-theme badge contrast fixed; items have full labels; axe runs with the menu closed because Radix hides the page while it's open), ux-copy ("The club cancelled your booking", "Starts at 9:00 AM").

## Follow-ups
- Notification retention (delete after N days) with [[issues#ISS-013]].
- Email/SMS once [[issues#ISS-008]] is answered.
