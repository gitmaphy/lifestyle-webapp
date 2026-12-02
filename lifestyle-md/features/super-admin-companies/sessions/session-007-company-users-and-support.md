---
type: session-prompt
feature: super-admin-companies
session: "007"
milestone: M2
status: planned
branch: feat/super-admin-company-users
depends-on: ["006"]
tags: [type/session-prompt, feature/super-admin-companies, status/planned]
created: 2026-12-03
updated: 2026-12-03
---
# Session 007 — Super admin: add company users, enforce max users, support view

**Feature:** [[super-admin-companies]] · **Milestone:** M2 · **Branch:** `feat/super-admin-company-users` · **Depends on:** [[session-006-companies-console]]

## Prompt (paste into a new thread)
> Run **session 007 — Super admin: add company users, enforce max users, support view** of the Lifestyle Club SaaS build, as written in `lifestyle-md/features/super-admin-companies/sessions/session-007-company-users-and-support.md`.
> Follow `CLAUDE.md` (skill pipeline §8, gatekeeper §9, brain §10, end-of-task report §11). Before coding, read `lifestyle-md/memory.md`, the latest `build-log.md` entries, open items in `issues.md`, `schema.md`, the feature note and this note, and check in the build log that the sessions it depends on are done.
> Create today's dated session note from `templates/tpl-session.md` and link it from this note. Ask before deciding anything listed under *Confirm before starting*.
> Work on branch `feat/super-admin-company-users`. Commit locally only. Never push or open a PR; finish with the PR title and description for Bryan.

## Goal
Only the super admin adds users to a company, within that company's user limit; read-only support view is audited.

## Scope
- `/admin/companies/:id/users`: list users with role and status; usage bar "12 / 20 users"
- Add user side panel: email, name, role → Edge Function `admin-add-org-user` (checks super_admin, creates or finds the auth user, sends Supabase invite/magic link, inserts `org_members`)
- Deactivate / reactivate / change role (super admin only in v1)
- Limit errors from the DB trigger mapped to a clear message ("This company has reached its 20-user limit")
- Rate limit the Edge Function; no PII in logs
- Support view: open a company console read-only; each open calls `log_support_view`
- Company console `Settings → Staff & roles`: read-only list with usage, no add button

## Out of scope
- Owner-side user management (blocked by ADR-005; revisit after [[issues#ISS-009]])

## Schema / RLS
Edge Function + any RPC needed; no direct client insert into `org_members`.
Company access rules always apply ([[decisions#ADR-005]], `CLAUDE.md` §2.7): only super admin adds users, `max_users` enforced in the DB, disabled features hidden in the UI and blocked by RLS.

## UI
Usage shown as text plus bar (not colour only).

## Tests
- pgTAP: owner insert into `org_members` denied (regression)
- Function test: non-super-admin call → 403; over-limit → 409 with friendly code
- E2E: add users until the limit → next add shows the limit message; owner console has no add-user control

## Skills
- `engineering:architecture` (Edge Function auth)
- `design:ux-copy`
- `code-review`
- `design:accessibility-review`
- `pre-push-gatekeeper`

## Done when
- Limit enforced by DB and surfaced in UI; support views audited
- Gatekeeper passes; build-log, session note, feature note, [[issues]], [[memory]] and [[schema]] updated; status here set to `done`

## Confirm before starting
- [[issues#ISS-009]] (who counts toward the limit, role changes by owners)
- Email provider for invites ([[issues#ISS-008]]) — Supabase built-in email is fine for local/staging

## Runs
_Link the dated session note(s) here._

← [[session-006-companies-console]] · [[session-plan]] · [[session-008-company-settings]] →
