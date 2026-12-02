---
type: session-prompt
feature: pricing-and-hours
session: "010"
milestone: M2
status: planned
branch: feat/pricing-hours
depends-on: ["009"]
tags: [type/session-prompt, feature/pricing-and-hours, status/planned]
created: 2026-12-03
updated: 2026-12-03
---
# Session 010 — Operating hours, slot length and price rules

**Feature:** [[pricing-and-hours]] · **Milestone:** M2 · **Branch:** `feat/pricing-hours` · **Depends on:** [[session-009-facilities-and-courts]]

## Prompt (paste into a new thread)
> Run **session 010 — Operating hours, slot length and price rules** of the Lifestyle Club SaaS build, as written in `lifestyle-md/features/pricing-and-hours/sessions/session-010-hours-and-price-rules.md`.
> Follow `CLAUDE.md` (skill pipeline §8, gatekeeper §9, brain §10, end-of-task report §11). Before coding, read `lifestyle-md/memory.md`, the latest `build-log.md` entries, open items in `issues.md`, `schema.md`, the feature note and this note, and check in the build log that the sessions it depends on are done.
> Create today's dated session note from `templates/tpl-session.md` and link it from this note. Ask before deciding anything listed under *Confirm before starting*.
> Work on branch `feat/pricing-hours`. Commit locally only. Never push or open a PR; finish with the PR title and description for Bryan.

## Goal
Each facility has opening hours, a slot length and server-side prices (peak/off-peak, member/non-member).

## Scope
- `operating_hours` (org_id, facility_id, weekday, open_time, close_time), slot length on facility
- `price_rules` (org_id, facility_id, resource_id nullable, weekday set, time range, audience member/non_member, price_per_hour numeric(12,2) check ≥ 0)
- SQL function `quote_price(org_id, resource_id, during, user_id)` — the single source of price truth
- `get_facility_from_price(org_id, facility_type)` for the "from ₱265/hr" label
- Console UI: weekly hours editor, price rules table with overlap warnings
- TS slot generator in company timezone (`date-fns-tz`) for display only

## Out of scope
- Booking (011)

## Schema / RLS
Migrations + [[schema]]; price rule overlap → most specific wins (resource > facility), document in [[decisions]].
Company access rules always apply ([[decisions#ADR-005]], `CLAUDE.md` §2.7): only super admin adds users, `max_users` enforced in the DB, disabled features hidden in the UI and blocked by RLS.

## UI
Times shown "9:00 → 10:00 AM"; money via `Intl.NumberFormat` with org currency.

## Tests
- Unit: slot generation incl. DST-free Manila and a DST zone; part-of-day grouping (Early Morning/Morning/Afternoon/Evening boundaries)
- pgTAP: `quote_price` for peak/off-peak, member vs non-member, resource override; negative price rejected
- pgTAP: disabled feature → price functions deny

## Skills
- `engineering:testing-strategy`
- `code-review`
- `design:accessibility-review`
- `pre-push-gatekeeper`

## Done when
- Prices only ever computed in the DB
- Gatekeeper passes; build-log, session note, feature note, [[issues]], [[memory]] and [[schema]] updated; status here set to `done`

## Confirm before starting
- Part-of-day boundaries (e.g. Early Morning < 8:00, Morning < 12:00, Afternoon < 17:00, Evening after)

## Runs
_Link the dated session note(s) here._

← [[session-009-facilities-and-courts]] · [[session-plan]] · [[session-011-booking-engine]] →
