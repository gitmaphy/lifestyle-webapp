---
type: session-prompt
feature: court-booking
session: "014"
milestone: M3
status: planned
branch: feat/court-booking-staff
depends-on: ["013"]
tags: [type/session-prompt, feature/court-booking, status/planned]
created: 2026-12-03
updated: 2026-12-03
---
# Session 014 — Staff bookings calendar, walk-ins and blocks

**Feature:** [[court-booking]] · **Milestone:** M3 · **Branch:** `feat/court-booking-staff` · **Depends on:** [[session-013-checkout-and-my-bookings]]

## Prompt (paste into a new thread)
> Run **session 014 — Staff bookings calendar, walk-ins and blocks** of the Lifestyle Club SaaS build, as written in `lifestyle-md/features/court-booking/sessions/session-014-staff-calendar.md`.
> Follow `CLAUDE.md` (skill pipeline §8, gatekeeper §9, brain §10, end-of-task report §11). Before coding, read `lifestyle-md/memory.md`, the latest `build-log.md` entries, open items in `issues.md`, `schema.md`, the feature note and this note, and check in the build log that the sessions it depends on are done.
> Create today's dated session note from `templates/tpl-session.md` and link it from this note. Ask before deciding anything listed under *Confirm before starting*.
> Work on branch `feat/court-booking-staff`. Commit locally only. Never push or open a PR; finish with the PR title and description for Bryan.

## Goal
Front desk runs the courts from the console grid, also on a phone.

## Scope
- Console `/app/:orgSlug/bookings`: same grid component, dense variant, member name visible to staff
- Click empty cell → create walk-in / booking for a member (staff RPC variant with same checks)
- Cancel / move booking (move = cancel + create in one RPC transaction)
- Block a slot (maintenance) from the grid

## Out of scope
- Drag to move ([Confirm] CLAUDE.md §6.1)

## Schema / RLS
RPCs `staff_create_booking`, `staff_move_booking`; audit rows for each.
Company access rules always apply ([[decisions#ADR-005]], `CLAUDE.md` §2.7): only super admin adds users, `max_users` enforced in the DB, disabled features hidden in the UI and blocked by RLS.

## UI
Works at 360px; keyboard parity with drag (if drag added later).

## Tests
- pgTAP: member cannot call staff RPCs; staff of org B cannot touch org A
- E2E: walk-in booking, move, block

## Skills
- `code-review`
- `design:accessibility-review`
- `pre-push-gatekeeper`

## Done when
- Staff and member grids share one component
- Gatekeeper passes; build-log, session note, feature note, [[issues]], [[memory]] and [[schema]] updated; status here set to `done`

## Confirm before starting
- Drag-to-move wanted?

## Runs
_Link the dated session note(s) here._

← [[session-013-checkout-and-my-bookings]] · [[session-plan]] · [[session-015-in-app-notifications]] →
