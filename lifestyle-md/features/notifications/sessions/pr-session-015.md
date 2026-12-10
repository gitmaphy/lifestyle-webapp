---
type: pr-text
feature: notifications
session: "015"
status: ready
tags: [type/pr, feature/notifications]
created: 2026-12-10
updated: 2026-12-10
---
# PR text — session 015

**Base:** `feat/court-booking-staff` (session 014). Merge 011 → 014 first, then retarget to `main` · **Branch:** `feat/notifications-in-app`

**Title:** feat(notifications): in-app notifications and booking reminders (session 015)

## Summary
Members (and staff, for their own bookings) get a bell with notifications: booking confirmed, cancelled (it says when the club did it), moved by the club, and a reminder before the booking starts. New ones arrive live. Notifications store ids only; the text is built when you read it, so no names, prices or contact details sit in the table or in previews. Email/SMS is an interface only until a provider is chosen.

## Defaults to confirm (ISS-019)
- Reminder 2 hours before the start, only for bookings made at least 2 hours ahead.
- Members are also told about their own cancellations.

## Changes
- Migration `20261210020000_notifications.sql`: `notifications` table + RLS (own rows, no direct writes), booking triggers, `staff_move_booking` sends one "moved" notification, cron `booking-reminders` (every 5 min), private Realtime topic `notifications:<user_id>`, `get_my_notifications`, `mark_notifications_read`.
- `src/features/notifications/**`: API, hooks, wording, `NotificationsBell` in console and member top bars.
- `supabase/functions/_shared/notifier.ts`: `Notifier` type + no-op.

## Tests
- pgTAP 18 new (373 total) incl. reminders with time travel; Vitest 5 new (241 total); E2E booking notification arrives live.
- `npm run pre-push-gatekeeper`: PASS 10/10.

## Screenshot
![[session-015-bell-phone.png]]

🤖 Generated with [Claude Code](https://claude.com/claude-code)
