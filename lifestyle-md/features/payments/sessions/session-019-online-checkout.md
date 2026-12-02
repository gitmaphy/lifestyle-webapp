---
type: session-prompt
feature: payments
session: "019"
milestone: M4
status: planned
branch: feat/payments-online
depends-on: ["018"]
tags: [type/session-prompt, feature/payments, status/planned]
created: 2026-12-03
updated: 2026-12-03
---
# Session 019 — Online checkout and webhooks (blocked on provider)

**Feature:** [[payments]] · **Milestone:** M4 · **Branch:** `feat/payments-online` · **Depends on:** [[session-018-pay-at-club]]

## Prompt (paste into a new thread)
> Run **session 019 — Online checkout and webhooks (blocked on provider)** of the Lifestyle Club SaaS build, as written in `lifestyle-md/features/payments/sessions/session-019-online-checkout.md`.
> Follow `CLAUDE.md` (skill pipeline §8, gatekeeper §9, brain §10, end-of-task report §11). Before coding, read `lifestyle-md/memory.md`, the latest `build-log.md` entries, open items in `issues.md`, `schema.md`, the feature note and this note, and check in the build log that the sessions it depends on are done.
> Create today's dated session note from `templates/tpl-session.md` and link it from this note. Ask before deciding anything listed under *Confirm before starting*.
> Work on branch `feat/payments-online`. Commit locally only. Never push or open a PR; finish with the PR title and description for Bryan.

## Goal
Members pay online; provider webhooks confirm bookings idempotently.

## Scope
- Provider checkout session Edge Function (server-computed amount)
- Webhook Edge Function: signature verified, idempotent (unique provider event id), rate limited
- Refund flow per company rules

## Out of scope
- none

## Schema / RLS
`payment_events` table (unique provider event id).
Company access rules always apply ([[decisions#ADR-005]], `CLAUDE.md` §2.7): only super admin adds users, `max_users` enforced in the DB, disabled features hidden in the UI and blocked by RLS.

## UI
Clear pending/failed states; never trust redirect query params.

## Tests
- Function tests: bad signature rejected; replayed event ignored
- E2E with provider test mode

## Skills
- `engineering:architecture`
- `code-review`
- `pre-push-gatekeeper`
- `engineering:deploy-checklist`

## Done when
- Test-mode payments confirm bookings end to end
- Gatekeeper passes; build-log, session note, feature note, [[issues]], [[memory]] and [[schema]] updated; status here set to `done`

## Confirm before starting
- **Blocked:** [[issues#ISS-001]] provider choice

## Runs
_Link the dated session note(s) here._

← [[session-018-pay-at-club]] · [[session-plan]] · [[session-020-front-desk-check-in]] →
