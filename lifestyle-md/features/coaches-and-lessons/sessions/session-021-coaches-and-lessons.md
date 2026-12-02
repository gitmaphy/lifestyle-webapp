---
type: session-prompt
feature: coaches-and-lessons
session: "021"
milestone: M5
status: planned
branch: feat/coaches-lessons
depends-on: ["013"]
tags: [type/session-prompt, feature/coaches-and-lessons, status/planned]
created: 2026-12-03
updated: 2026-12-03
---
# Session 021 — Coaches, availability and lesson booking

**Feature:** [[coaches-and-lessons]] · **Milestone:** M5 · **Branch:** `feat/coaches-lessons` · **Depends on:** [[session-013-checkout-and-my-bookings]]

## Prompt (paste into a new thread)
> Run **session 021 — Coaches, availability and lesson booking** of the Lifestyle Club SaaS build, as written in `lifestyle-md/features/coaches-and-lessons/sessions/session-021-coaches-and-lessons.md`.
> Follow `CLAUDE.md` (skill pipeline §8, gatekeeper §9, brain §10, end-of-task report §11). Before coding, read `lifestyle-md/memory.md`, the latest `build-log.md` entries, open items in `issues.md`, `schema.md`, the feature note and this note, and check in the build log that the sessions it depends on are done.
> Create today's dated session note from `templates/tpl-session.md` and link it from this note. Ask before deciding anything listed under *Confirm before starting*.
> Work on branch `feat/coaches-lessons`. Commit locally only. Never push or open a PR; finish with the PR title and description for Bryan.

## Goal
Members book lessons with coaches; no coach double-booking.

## Scope
- `coaches` (linked org_member with role coach), `coach_availability`, `lesson_types` (price)
- Lesson booking via booking RPC extension; exclusion constraint on coach time
- Member Coaches tab; console coach management; coach sees own lessons

## Out of scope
- none

## Schema / RLS
Migrations + RLS (coach reads own lessons/students).
Company access rules always apply ([[decisions#ADR-005]], `CLAUDE.md` §2.7): only super admin adds users, `max_users` enforced in the DB, disabled features hidden in the UI and blocked by RLS.

## UI
Coaches tab hidden when no coaches.

## Tests
- pgTAP: coach double-booking prevented; coach cannot see other coaches' students
- E2E: book a lesson

## Skills
- `code-review`
- `design:accessibility-review`
- `pre-push-gatekeeper`

## Done when
- Lesson + court booked atomically if both needed
- Gatekeeper passes; build-log, session note, feature note, [[issues]], [[memory]] and [[schema]] updated; status here set to `done`

## Confirm before starting
- Does a lesson also reserve a court?

## Runs
_Link the dated session note(s) here._

← [[session-020-front-desk-check-in]] · [[session-plan]] · [[session-022-sessions-and-waitlists]] →
