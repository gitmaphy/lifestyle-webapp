---
type: session-prompt
feature: payments
session: "018"
milestone: M4
status: planned
branch: feat/payments-pay-at-club
depends-on: ["013", "016"]
tags: [type/session-prompt, feature/payments, status/planned]
created: 2026-12-03
updated: 2026-12-03
---
# Session 018 — Pay-at-club payments and manual mark-as-paid

**Feature:** [[payments]] · **Milestone:** M4 · **Branch:** `feat/payments-pay-at-club` · **Depends on:** [[session-013-checkout-and-my-bookings]], [[session-016-plans-and-memberships]]

## Prompt (paste into a new thread)
> Run **session 018 — Pay-at-club payments and manual mark-as-paid** of the Lifestyle Club SaaS build, as written in `lifestyle-md/features/payments/sessions/session-018-pay-at-club.md`.
> Follow `CLAUDE.md` (skill pipeline §8, gatekeeper §9, brain §10, end-of-task report §11). Before coding, read `lifestyle-md/memory.md`, the latest `build-log.md` entries, open items in `issues.md`, `schema.md`, the feature note and this note, and check in the build log that the sessions it depends on are done.
> Create today's dated session note from `templates/tpl-session.md` and link it from this note. Ask before deciding anything listed under *Confirm before starting*.
> Work on branch `feat/payments-pay-at-club`. Commit locally only. Never push or open a PR; finish with the PR title and description for Bryan.

## Goal
A v1 money trail without a provider: staff record payments; immutable rows.

## Scope
- `payments` (org_id, amount numeric(12,2), currency, method, booking_group_id / membership_id, recorded_by), `refunds` — immutable, corrections as new rows
- Staff mark booking group / membership as paid (RPC); member sees own payments
- Pending-hold rules aligned with pay-at-club ([[issues#ISS-004]])

## Out of scope
- Online checkout (019)

## Schema / RLS
Migrations + RLS + audit; no update/delete on payments.
Company access rules always apply ([[decisions#ADR-005]], `CLAUDE.md` §2.7): only super admin adds users, `max_users` enforced in the DB, disabled features hidden in the UI and blocked by RLS.

## UI
Confirmation dialog for every money action.

## Tests
- pgTAP: payments immutable; member cannot insert; amounts must equal DB quote
- E2E: mark paid → booking confirmed

## Skills
- `engineering:architecture`
- `code-review`
- `design:accessibility-review`
- `pre-push-gatekeeper`

## Done when
- Money rules (CLAUDE.md §5.3) proven
- Gatekeeper passes; build-log, session note, feature note, [[issues]], [[memory]] and [[schema]] updated; status here set to `done`

## Confirm before starting
- [[issues#ISS-001]] is v1 pay-at-club only? Who can record payments ([Confirm] staff)?

## Runs
_Link the dated session note(s) here._

← [[session-017-member-membership-and-entitlements]] · [[session-plan]] · [[session-019-online-checkout]] →
