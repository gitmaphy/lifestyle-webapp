---
type: session-prompt
feature: court-booking
session: "011"
milestone: M3
status: planned
branch: feat/court-booking-engine
depends-on: ["008", "010"]
tags: [type/session-prompt, feature/court-booking, status/planned]
created: 2026-12-03
updated: 2026-12-03
---
# Session 011 — Booking engine: schema, RPCs and concurrency

**Feature:** [[court-booking]] · **Milestone:** M3 · **Branch:** `feat/court-booking-engine` · **Depends on:** [[session-008-company-settings]], [[session-010-hours-and-price-rules]]

## Prompt (paste into a new thread)
> Run **session 011 — Booking engine: schema, RPCs and concurrency** of the Lifestyle Club SaaS build, as written in `lifestyle-md/features/court-booking/sessions/session-011-booking-engine.md`.
> Follow `CLAUDE.md` (skill pipeline §8, gatekeeper §9, brain §10, end-of-task report §11). Before coding, read `lifestyle-md/memory.md`, the latest `build-log.md` entries, open items in `issues.md`, `schema.md`, the feature note and this note, and check in the build log that the sessions it depends on are done.
> Create today's dated session note from `templates/tpl-session.md` and link it from this note. Ask before deciding anything listed under *Confirm before starting*.
> Work on branch `feat/court-booking-engine`. Commit locally only. Never push or open a PR; finish with the PR title and description for Bryan.

## Goal
Correct, atomic, double-booking-proof bookings in the database before any booking UI.

## Scope
- `booking_groups`, `bookings` (org_id, resource_id, booking_group_id, user_id, during tstzrange, status, price numeric(12,2), currency)
- Exclusion constraint `bookings_no_overlap` (ADR-002)
- RPC `create_booking_group(org_id, items[])`: one transaction — membership/eligibility, feature enabled, org active, advance window, max hours/day, operating hours, blocks, price via `quote_price`, insert all or fail all
- RPC `get_availability(org_id, facility_type, date)` → resource_id, during, status only (no names)
- RPC `cancel_booking(id)` with cut-off rule
- pg_cron job expiring unpaid `pending` bookings after `pending_hold_minutes`

## Out of scope
- UI (012–014)
- Payments (018)

## Schema / RLS
Migrations + [[schema]] + [[decisions]] for all-or-nothing rule.
Company access rules always apply ([[decisions#ADR-005]], `CLAUDE.md` §2.7): only super admin adds users, `max_users` enforced in the DB, disabled features hidden in the UI and blocked by RLS.

## UI
None.

## Tests
- pgTAP: two concurrent bookings of the same slot → exactly one succeeds
- pgTAP: client-supplied price/status/user_id ignored
- pgTAP: member sees availability without names; cannot read others' bookings
- pgTAP: blocked slot, outside hours, beyond advance window, over max hours, disabled feature, suspended org → each rejected
- pgTAP: multi-day group with one taken slot → nothing inserted
- pgTAP: cron expiry frees the slot

## Skills
- `engineering:system-design`
- `engineering:testing-strategy`
- `code-review`
- `pre-push-gatekeeper`

## Done when
- All booking rules proven by pgTAP
- Gatekeeper passes; build-log, session note, feature note, [[issues]], [[memory]] and [[schema]] updated; status here set to `done`

## Confirm before starting
- [[issues#ISS-004]] all-or-nothing, hold minutes, cancellation/refund rules — **do not build cancellation refunds until answered**

## Runs
_Link the dated session note(s) here._

← [[session-010-hours-and-price-rules]] · [[session-plan]] · [[session-012-member-booking-grid]] →
