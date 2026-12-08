---
type: session-prompt
feature: audit-log
session: "005"
milestone: M1
status: done
branch: feat/audit-log-core
depends-on: ["002"]
tags: [type/session-prompt, feature/audit-log, status/done]
created: 2026-12-03
updated: 2026-12-03
---
# Session 005 — Append-only audit log

**Feature:** [[audit-log]] · **Milestone:** M1 · **Branch:** `feat/audit-log-core` · **Depends on:** [[session-002-tenancy-core-schema]]

## Prompt (paste into a new thread)
> Run **session 005 — Append-only audit log** of the Lifestyle Club SaaS build, as written in `lifestyle-md/features/audit-log/sessions/session-005-audit-log-core.md`.
> Follow `CLAUDE.md` (skill pipeline §8, gatekeeper §9, brain §10, end-of-task report §11). Before coding, read `lifestyle-md/memory.md`, the latest `build-log.md` entries, open items in `issues.md`, `schema.md`, the feature note and this note, and check in the build log that the sessions it depends on are done.
> Create today's dated session note from `templates/tpl-session.md` and link it from this note. Ask before deciding anything listed under *Confirm before starting*.
> Work on branch `feat/audit-log-core`. Commit locally only. Never push or open a PR; finish with the PR title and description for Bryan.

## Goal
Every privileged change (company status, features, max users, org members, later money and bookings) is recorded append-only.

## Scope
- `audit_log` (id, org_id nullable for platform events, actor_id, action, entity, entity_id, before jsonb, after jsonb, created_at) — no PII beyond ids
- Generic trigger function `audit_row_change()`; attach to `organizations`, `org_members`, `org_features`
- RLS: insert only via trigger/definer functions; no update/delete for anyone (revoke + policy); select: super_admin all, owner/admin own org
- `log_support_view(org_id)` RPC for support access (used in 007)

## Out of scope
- Viewer UI (025)

## Schema / RLS
Migration + [[schema]] update. Redact sensitive columns in `before/after`.
Company access rules always apply ([[decisions#ADR-005]], `CLAUDE.md` §2.7): only super admin adds users, `max_users` enforced in the DB, disabled features hidden in the UI and blocked by RLS.

## UI
None.

## Tests
- pgTAP: change to `max_users` writes one audit row with actor
- pgTAP: nobody (incl. super_admin via API) can update/delete audit rows
- pgTAP: owner reads own org's audit rows only

## Skills
- `code-review`
- `pre-push-gatekeeper`

## Done when
- Triggers attached and tested
- Gatekeeper passes; build-log, session note, feature note, [[issues]], [[memory]] and [[schema]] updated; status here set to `done`

## Confirm before starting
- Retention period for audit rows (RA 10173)

## Runs
- [[2026-12-09-audit-log-core]] — done, gatekeeper 9/9, commit `ee2cc07`

← [[session-004-tokens-and-shells]] · [[session-plan]] · [[session-006-companies-console]] →
