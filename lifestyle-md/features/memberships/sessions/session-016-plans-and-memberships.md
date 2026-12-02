---
type: session-prompt
feature: memberships
session: "016"
milestone: M4
status: planned
branch: feat/memberships-plans
depends-on: ["011"]
tags: [type/session-prompt, feature/memberships, status/planned]
created: 2026-12-03
updated: 2026-12-03
---
# Session 016 — Membership plans and member subscriptions (console)

**Feature:** [[memberships]] · **Milestone:** M4 · **Branch:** `feat/memberships-plans` · **Depends on:** [[session-011-booking-engine]]

## Prompt (paste into a new thread)
> Run **session 016 — Membership plans and member subscriptions (console)** of the Lifestyle Club SaaS build, as written in `lifestyle-md/features/memberships/sessions/session-016-plans-and-memberships.md`.
> Follow `CLAUDE.md` (skill pipeline §8, gatekeeper §9, brain §10, end-of-task report §11). Before coding, read `lifestyle-md/memory.md`, the latest `build-log.md` entries, open items in `issues.md`, `schema.md`, the feature note and this note, and check in the build log that the sessions it depends on are done.
> Create today's dated session note from `templates/tpl-session.md` and link it from this note. Ask before deciding anything listed under *Confirm before starting*.
> Work on branch `feat/memberships-plans`. Commit locally only. Never push or open a PR; finish with the PR title and description for Bryan.

## Goal
Clubs define plans and assign them to members; entitlements per feature.

## Scope
- `membership_plans` (type, duration, price, features covered), `memberships` (user, plan, start/end, status), `entitlements` (plan → feature, free hours / credits)
- Console: plans CRUD; member list with status filter; assign / renew / freeze / cancel (confirmation)
- Plans may only cover enabled features

## Out of scope
- Member self-service (017)
- Payment collection (018)

## Schema / RLS
Migrations + RLS + audit triggers.
Company access rules always apply ([[decisions#ADR-005]], `CLAUDE.md` §2.7): only super admin adds users, `max_users` enforced in the DB, disabled features hidden in the UI and blocked by RLS.

## UI
Studio table; side panels.

## Tests
- pgTAP: member sees own membership only; staff of org reads; cross-org denied
- Component: plan form
- E2E: assign plan to member

## Skills
- `engineering:architecture`
- `code-review`
- `design:accessibility-review`
- `pre-push-gatekeeper`

## Done when
- Plans and memberships manageable end to end
- Gatekeeper passes; build-log, session note, feature note, [[issues]], [[memory]] and [[schema]] updated; status here set to `done`

## Confirm before starting
- [[issues#ISS-006]] plan types and entitlements

## Runs
_Link the dated session note(s) here._

← [[session-015-in-app-notifications]] · [[session-plan]] · [[session-017-member-membership-and-entitlements]] →
