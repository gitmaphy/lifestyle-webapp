---
type: session-prompt
feature: memberships
session: "017"
milestone: M4
status: planned
branch: feat/memberships-entitlements
depends-on: ["016"]
tags: [type/session-prompt, feature/memberships, status/planned]
created: 2026-12-03
updated: 2026-12-03
---
# Session 017 — Member membership view and entitlement use in bookings

**Feature:** [[memberships]] · **Milestone:** M4 · **Branch:** `feat/memberships-entitlements` · **Depends on:** [[session-016-plans-and-memberships]]

## Prompt (paste into a new thread)
> Run **session 017 — Member membership view and entitlement use in bookings** of the Lifestyle Club SaaS build, as written in `lifestyle-md/features/memberships/sessions/session-017-member-membership-and-entitlements.md`.
> Follow `CLAUDE.md` (skill pipeline §8, gatekeeper §9, brain §10, end-of-task report §11). Before coding, read `lifestyle-md/memory.md`, the latest `build-log.md` entries, open items in `issues.md`, `schema.md`, the feature note and this note, and check in the build log that the sessions it depends on are done.
> Create today's dated session note from `templates/tpl-session.md` and link it from this note. Ask before deciding anything listed under *Confirm before starting*.
> Work on branch `feat/memberships-entitlements`. Commit locally only. Never push or open a PR; finish with the PR title and description for Bryan.

## Goal
Members see their plan; free hours/credits are consumed atomically by the booking RPC.

## Scope
- Member `/c/:orgSlug/membership`: plan, dates, entitlements left
- `entitlement_usage`; `create_booking_group` consumes entitlements in the same transaction and prices accordingly
- pg_cron: expire memberships; expiry reminders (notifications)

## Out of scope
- Renew/upgrade payments (019)

## Schema / RLS
Update booking RPC; [[schema]].
Company access rules always apply ([[decisions#ADR-005]], `CLAUDE.md` §2.7): only super admin adds users, `max_users` enforced in the DB, disabled features hidden in the UI and blocked by RLS.

## UI
Plain wording ("2 free court hours left this month").

## Tests
- pgTAP: concurrent bookings cannot over-consume entitlements
- pgTAP: expired membership → member price

## Skills
- `engineering:testing-strategy`
- `code-review`
- `design:accessibility-review`
- `pre-push-gatekeeper`

## Done when
- Entitlement maths proven in pgTAP
- Gatekeeper passes; build-log, session note, feature note, [[issues]], [[memory]] and [[schema]] updated; status here set to `done`

## Confirm before starting
- [[issues#ISS-006]]

## Runs
_Link the dated session note(s) here._

← [[session-016-plans-and-memberships]] · [[session-plan]] · [[session-018-pay-at-club]] →
