---
type: session-prompt
feature: classes-and-open-plays
session: "022"
milestone: M5
status: planned
branch: feat/classes-open-plays
depends-on: ["013"]
tags: [type/session-prompt, feature/classes-and-open-plays, status/planned]
created: 2026-12-03
updated: 2026-12-03
---
# Session 022 — Classes, open plays and waitlists

**Feature:** [[classes-and-open-plays]] · **Milestone:** M5 · **Branch:** `feat/classes-open-plays` · **Depends on:** [[session-013-checkout-and-my-bookings]]

## Prompt (paste into a new thread)
> Run **session 022 — Classes, open plays and waitlists** of the Lifestyle Club SaaS build, as written in `lifestyle-md/features/classes-and-open-plays/sessions/session-022-sessions-and-waitlists.md`.
> Follow `CLAUDE.md` (skill pipeline §8, gatekeeper §9, brain §10, end-of-task report §11). Before coding, read `lifestyle-md/memory.md`, the latest `build-log.md` entries, open items in `issues.md`, `schema.md`, the feature note and this note, and check in the build log that the sessions it depends on are done.
> Create today's dated session note from `templates/tpl-session.md` and link it from this note. Ask before deciding anything listed under *Confirm before starting*.
> Work on branch `feat/classes-open-plays`. Commit locally only. Never push or open a PR; finish with the PR title and description for Bryan.

## Goal
Scheduled sessions with capacity and auto-promoting waitlists (Open Plays tab).

## Scope
- `sessions` (facility, type class/clinic/open_play, during, capacity, price), `session_attendees` (status joined/waitlisted/cancelled)
- RPC `join_session` with capacity lock; leave → promote first waitlisted
- Member Open Plays tab; console schedule + attendance

## Out of scope
- none

## Schema / RLS
Migrations + RLS gated by feature.
Company access rules always apply ([[decisions#ADR-005]], `CLAUDE.md` §2.7): only super admin adds users, `max_users` enforced in the DB, disabled features hidden in the UI and blocked by RLS.

## UI
Spots left shown as text.

## Tests
- pgTAP: capacity never exceeded under concurrency; waitlist promotion order
- E2E: join, waitlist, promote

## Skills
- `code-review`
- `design:accessibility-review`
- `pre-push-gatekeeper`

## Done when
- Capacity proven in pgTAP
- Gatekeeper passes; build-log, session note, feature note, [[issues]], [[memory]] and [[schema]] updated; status here set to `done`

## Confirm before starting
- none

## Runs
_Link the dated session note(s) here._

← [[session-021-coaches-and-lessons]] · [[session-plan]] · [[session-023-club-feed]] →
