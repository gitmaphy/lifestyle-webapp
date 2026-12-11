---
type: session-prompt
feature: reports-and-dashboards
session: "025"
milestone: M6
status: planned
branch: feat/reports-platform
depends-on: ["024", "005"]
tags: [type/session-prompt, feature/reports-and-dashboards, status/planned]
created: 2026-12-03
updated: 2026-12-03
---
# Session 025 — Platform dashboard and audit log viewer

**Feature:** [[reports-and-dashboards]] · **Milestone:** M6 · **Branch:** `feat/reports-platform` · **Depends on:** [[session-024-company-dashboard-and-reports]], [[session-005-audit-log-core]]

## Prompt (paste into a new thread)
> Run **session 025 — Platform dashboard and audit log viewer** of the Lifestyle Club SaaS build, as written in `lifestyle-md/features/reports-and-dashboards/sessions/session-025-platform-dashboard-and-audit-viewer.md`.
> Follow `CLAUDE.md` (skill pipeline §8, gatekeeper §9, brain §10, end-of-task report §11). Before coding, read `lifestyle-md/memory.md`, the latest `build-log.md` entries, open items in `issues.md`, `schema.md`, the feature note and this note, and check in the build log that the sessions it depends on are done.
> Create today's dated session note from `templates/tpl-session.md` and link it from this note. Ask before deciding anything listed under *Confirm before starting*.
> Work on branch `feat/reports-platform`. Commit locally only. Never push or open a PR; finish with the PR title and description for Bryan.

## Goal
Bryan sees the whole platform and the audit trail.

## Scope
- `/admin` dashboard: active companies, users vs limits, bookings today, companies past due
- Audit log viewer (admin: all; company owner/admin: own org) with filters in URL

## Out of scope
- MRR until [[issues#ISS-005]]

## Schema / RLS
Platform aggregate RPCs (super admin only).
Company access rules always apply ([[decisions#ADR-005]], `CLAUDE.md` §2.7): only super admin adds users, `max_users` enforced in the DB, disabled features hidden in the UI and blocked by RLS.

## UI
Studio-style table, filters, no PII in URL.

## Tests
- pgTAP: aggregates denied to non-super-admin
- E2E: filter audit log

## Skills
- `code-review`
- `design:accessibility-review`
- `pre-push-gatekeeper`
- `engineering:tech-debt` (milestone end)

## Done when
- v1 feature set complete; run `engineering:deploy-checklist` before production
- Gatekeeper passes; build-log, session note, feature note, [[issues]], [[memory]] and [[schema]] updated; status here set to `done`

## Confirm before starting
- [[issues#ISS-005]]

## Runs
- [[2026-12-11-platform-dashboard-and-audit-viewer]]

← [[session-024-company-dashboard-and-reports]] · [[session-plan]]
