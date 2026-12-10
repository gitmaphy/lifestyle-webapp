---
type: session-prompt
feature: reports-and-dashboards
session: "024"
milestone: M6
status: planned
branch: feat/reports-company
depends-on: ["018", "020"]
tags: [type/session-prompt, feature/reports-and-dashboards, status/planned]
created: 2026-12-03
updated: 2026-12-03
---
# Session 024 — Company dashboard and reports

**Feature:** [[reports-and-dashboards]] · **Milestone:** M6 · **Branch:** `feat/reports-company` · **Depends on:** [[session-018-pay-at-club]], [[session-020-front-desk-check-in]]

## Prompt (paste into a new thread)
> Run **session 024 — Company dashboard and reports** of the Lifestyle Club SaaS build, as written in `lifestyle-md/features/reports-and-dashboards/sessions/session-024-company-dashboard-and-reports.md`.
> Follow `CLAUDE.md` (skill pipeline §8, gatekeeper §9, brain §10, end-of-task report §11). Before coding, read `lifestyle-md/memory.md`, the latest `build-log.md` entries, open items in `issues.md`, `schema.md`, the feature note and this note, and check in the build log that the sessions it depends on are done.
> Create today's dated session note from `templates/tpl-session.md` and link it from this note. Ask before deciding anything listed under *Confirm before starting*.
> Work on branch `feat/reports-company`. Commit locally only. Never push or open a PR; finish with the PR title and description for Bryan.

## Goal
Clubs see today at a glance and export reports.

## Scope
- Company dashboard: today's bookings, utilisation, check-ins, active/expiring memberships, revenue, pending payments
- Reports: utilisation by resource, revenue by feature/resource, memberships; CSV export; print CSS
- Only enabled features appear

## Out of scope
- none

## Schema / RLS
Reporting views/RPCs, org-scoped, security invoker where possible.
Company access rules always apply ([[decisions#ADR-005]], `CLAUDE.md` §2.7): only super admin adds users, `max_users` enforced in the DB, disabled features hidden in the UI and blocked by RLS.

## UI
Charts accessible (table fallback); works at 360px.

## Tests
- pgTAP: report RPCs org-scoped
- Unit: CSV escaping (formula injection)
- E2E: export CSV

## Skills
- `code-review`
- `design:accessibility-review`
- `pre-push-gatekeeper`

## Done when
- Numbers reconcile with payments table
- Gatekeeper passes; build-log, session note, feature note, [[issues]], [[memory]] and [[schema]] updated; status here set to `done`

## Confirm before starting
- [Confirm] which roles see revenue (CLAUDE.md §5.4)

## Runs
- [[2026-12-11-company-dashboard-and-reports]]

← [[session-023-club-feed]] · [[session-plan]] · [[session-025-platform-dashboard-and-audit-viewer]] →
