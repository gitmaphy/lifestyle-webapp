---
type: session-prompt
feature: court-booking
session: "012"
milestone: M3
status: planned
branch: feat/court-booking-grid
depends-on: ["011", "004"]
tags: [type/session-prompt, feature/court-booking, status/planned]
created: 2026-12-03
updated: 2026-12-03
---
# Session 012 — Member booking screen (reference layout)

**Feature:** [[court-booking]] · **Milestone:** M3 · **Branch:** `feat/court-booking-grid` · **Depends on:** [[session-011-booking-engine]], [[session-004-tokens-and-shells]]

## Prompt (paste into a new thread)
> Run **session 012 — Member booking screen (reference layout)** of the Lifestyle Club SaaS build, as written in `lifestyle-md/features/court-booking/sessions/session-012-member-booking-grid.md`.
> Follow `CLAUDE.md` (skill pipeline §8, gatekeeper §9, brain §10, end-of-task report §11). Before coding, read `lifestyle-md/memory.md`, the latest `build-log.md` entries, open items in `issues.md`, `schema.md`, the feature note and this note, and check in the build log that the sessions it depends on are done.
> Create today's dated session note from `templates/tpl-session.md` and link it from this note. Ask before deciding anything listed under *Confirm before starting*.
> Work on branch `feat/court-booking-grid`. Commit locally only. Never push or open a PR; finish with the PR title and description for Bryan.

## Goal
The member Book tab matching ![[court-booking-reference.png|200]] and CLAUDE.md §6.2.

## Scope
- Tabs Book · Coaches · Open Plays · Feed (`tablist`, hide tabs for disabled/unused features)
- Multi-day banner when enabled; date header with Today pill, prev / picker / next limited to the advance window
- Court-type segmented switch from enabled facility types with "from ₱X/hr"
- Time × court grid: sticky time column with range + price, column per court, part-of-day group rows
- Cell states available / selected / booked / blocked / past with text + icon; roving tabindex arrow-key navigation; accessible names
- Mobile: horizontal scroll with sticky time column; per-court list fallback under ~360px; ≥44px targets

## Out of scope
- Checkout and multi-day cart (013)

## Schema / RLS
None (uses `get_availability`, `get_facility_from_price`).
Company access rules always apply ([[decisions#ADR-005]], `CLAUDE.md` §2.7): only super admin adds users, `max_users` enforced in the DB, disabled features hidden in the UI and blocked by RLS.

## UI
Follow reference exactly; skeleton while loading; empty state when no courts.

## Tests
- Component: cell states and accessible names; arrow-key navigation; date limits
- E2E: browse dates, switch court type, select cells (mobile + desktop viewports)
- Axe scan in Playwright on the Book tab

## Skills
- `design:design-system`
- `design:ux-copy`
- `code-review`
- `design:accessibility-review`
- `pre-push-gatekeeper`

## Done when
- Visual match with the reference reviewed by Bryan (screenshots in PR)
- Gatekeeper passes; build-log, session note, feature note, [[issues]], [[memory]] and [[schema]] updated; status here set to `done`

## Confirm before starting
- none

## Runs
_Link the dated session note(s) here._

← [[session-011-booking-engine]] · [[session-plan]] · [[session-013-checkout-and-my-bookings]] →
