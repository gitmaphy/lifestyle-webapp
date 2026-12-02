---
type: session-prompt
feature: court-booking
session: "013"
milestone: M3
status: planned
branch: feat/court-booking-checkout
depends-on: ["012"]
tags: [type/session-prompt, feature/court-booking, status/planned]
created: 2026-12-03
updated: 2026-12-03
---
# Session 013 — Multi-day cart, confirm, live availability and My Bookings

**Feature:** [[court-booking]] · **Milestone:** M3 · **Branch:** `feat/court-booking-checkout` · **Depends on:** [[session-012-member-booking-grid]]

## Prompt (paste into a new thread)
> Run **session 013 — Multi-day cart, confirm, live availability and My Bookings** of the Lifestyle Club SaaS build, as written in `lifestyle-md/features/court-booking/sessions/session-013-checkout-and-my-bookings.md`.
> Follow `CLAUDE.md` (skill pipeline §8, gatekeeper §9, brain §10, end-of-task report §11). Before coding, read `lifestyle-md/memory.md`, the latest `build-log.md` entries, open items in `issues.md`, `schema.md`, the feature note and this note, and check in the build log that the sessions it depends on are done.
> Create today's dated session note from `templates/tpl-session.md` and link it from this note. Ask before deciding anything listed under *Confirm before starting*.
> Work on branch `feat/court-booking-checkout`. Commit locally only. Never push or open a PR; finish with the PR title and description for Bryan.

## Goal
Members complete a booking across several dates, see live changes and manage their bookings.

## Scope
- Selection store (Zustand) across dates; sticky summary bar (count, dates, total quote from DB) → Review → Confirm
- Confirm calls `create_booking_group`; conflict error → deselect taken cells and explain
- Realtime availability: booked cells update; selected-then-taken cell deselected with a message (aria-live)
- My Bookings: upcoming / past, cancel within rules (confirmation dialog), add to calendar (.ics)
- Pay-at-club status shown until payments land (018)

## Out of scope
- Online payment (019)

## Schema / RLS
Realtime publication for `get_availability` source (expose only safe columns, or broadcast via trigger).
Company access rules always apply ([[decisions#ADR-005]], `CLAUDE.md` §2.7): only super admin adds users, `max_users` enforced in the DB, disabled features hidden in the UI and blocked by RLS.

## UI
No optimistic booking; disable confirm while pending; prevent double submit.

## Tests
- Component: summary totals, conflict handling
- E2E: multi-day booking happy path; two browsers race for one slot → loser sees message; cancel before/after cut-off

## Skills
- `design:ux-copy`
- `code-review`
- `design:accessibility-review`
- `pre-push-gatekeeper`

## Done when
- Critical E2E flows green: book, multi-day, cancel, race
- Gatekeeper passes; build-log, session note, feature note, [[issues]], [[memory]] and [[schema]] updated; status here set to `done`

## Confirm before starting
- [[issues#ISS-004]]

## Runs
_Link the dated session note(s) here._

← [[session-012-member-booking-grid]] · [[session-plan]] · [[session-014-staff-calendar]] →
