---
type: session-prompt
feature: gym-check-in
session: "020"
milestone: M4
status: planned
branch: feat/gym-check-in
depends-on: ["016"]
tags: [type/session-prompt, feature/gym-check-in, status/planned]
created: 2026-12-03
updated: 2026-12-03
---
# Session 020 — Gym front-desk check-in

**Feature:** [[gym-check-in]] · **Milestone:** M4 · **Branch:** `feat/gym-check-in` · **Depends on:** [[session-016-plans-and-memberships]]

## Prompt (paste into a new thread)
> Run **session 020 — Gym front-desk check-in** of the Lifestyle Club SaaS build, as written in `lifestyle-md/features/gym-check-in/sessions/session-020-front-desk-check-in.md`.
> Follow `CLAUDE.md` (skill pipeline §8, gatekeeper §9, brain §10, end-of-task report §11). Before coding, read `lifestyle-md/memory.md`, the latest `build-log.md` entries, open items in `issues.md`, `schema.md`, the feature note and this note, and check in the build log that the sessions it depends on are done.
> Create today's dated session note from `templates/tpl-session.md` and link it from this note. Ask before deciding anything listed under *Confirm before starting*.
> Work on branch `feat/gym-check-in`. Commit locally only. Never push or open a PR; finish with the PR title and description for Bryan.

## Goal
Front desk checks members into the gym against active memberships.

## Scope
- `check_ins` (org_id, user_id, facility_id, checked_in_at, by)
- RPC `check_in(org_id, member_id)` validates active membership with gym entitlement and gym feature enabled
- Console check-in screen (phone-first): search member, result card, check-in button; today's count

## Out of scope
- QR codes ([Confirm])

## Schema / RLS
Migration + RLS gated by gym feature.
Company access rules always apply ([[decisions#ADR-005]], `CLAUDE.md` §2.7): only super admin adds users, `max_users` enforced in the DB, disabled features hidden in the UI and blocked by RLS.

## UI
Large targets; success/failure announced.

## Tests
- pgTAP: gym disabled → check-in denied; expired membership → denied
- E2E: check in at 360px

## Skills
- `design:ux-copy`
- `code-review`
- `design:accessibility-review`
- `pre-push-gatekeeper`

## Done when
- Check-in works on a phone
- Gatekeeper passes; build-log, session note, feature note, [[issues]], [[memory]] and [[schema]] updated; status here set to `done`

## Confirm before starting
- Member lookup by QR code?

## Runs
_Link the dated session note(s) here._

← [[session-019-online-checkout]] · [[session-plan]] · [[session-021-coaches-and-lessons]] →
