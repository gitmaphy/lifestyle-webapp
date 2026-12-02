---
type: session-prompt
feature: notifications
session: "015"
milestone: M3
status: planned
branch: feat/notifications-in-app
depends-on: ["013"]
tags: [type/session-prompt, feature/notifications, status/planned]
created: 2026-12-03
updated: 2026-12-03
---
# Session 015 — In-app notifications and booking reminders

**Feature:** [[notifications]] · **Milestone:** M3 · **Branch:** `feat/notifications-in-app` · **Depends on:** [[session-013-checkout-and-my-bookings]]

## Prompt (paste into a new thread)
> Run **session 015 — In-app notifications and booking reminders** of the Lifestyle Club SaaS build, as written in `lifestyle-md/features/notifications/sessions/session-015-in-app-notifications.md`.
> Follow `CLAUDE.md` (skill pipeline §8, gatekeeper §9, brain §10, end-of-task report §11). Before coding, read `lifestyle-md/memory.md`, the latest `build-log.md` entries, open items in `issues.md`, `schema.md`, the feature note and this note, and check in the build log that the sessions it depends on are done.
> Create today's dated session note from `templates/tpl-session.md` and link it from this note. Ask before deciding anything listed under *Confirm before starting*.
> Work on branch `feat/notifications-in-app`. Commit locally only. Never push or open a PR; finish with the PR title and description for Bryan.

## Goal
Members and staff are told about bookings without exposing personal data.

## Scope
- `notifications` (org_id, user_id, kind, payload ids only, read_at)
- Bell + list in both shells; mark read
- Triggers: booking confirmed / cancelled; pg_cron reminder N hours before
- Email/SMS adapter interface only (provider pending)

## Out of scope
- Email/SMS sending ([[issues#ISS-008]])

## Schema / RLS
Table + RLS (own rows only) + cron job.
Company access rules always apply ([[decisions#ADR-005]], `CLAUDE.md` §2.7): only super admin adds users, `max_users` enforced in the DB, disabled features hidden in the UI and blocked by RLS.

## UI
No PII in previews; aria-live for new items.

## Tests
- pgTAP: user reads only own notifications
- E2E: booking creates a notification

## Skills
- `design:ux-copy`
- `code-review`
- `design:accessibility-review`
- `pre-push-gatekeeper`

## Done when
- Reminder job tested with time travel
- Gatekeeper passes; build-log, session note, feature note, [[issues]], [[memory]] and [[schema]] updated; status here set to `done`

## Confirm before starting
- [[issues#ISS-008]] provider

## Runs
_Link the dated session note(s) here._

← [[session-014-staff-calendar]] · [[session-plan]] · [[session-016-plans-and-memberships]] →
