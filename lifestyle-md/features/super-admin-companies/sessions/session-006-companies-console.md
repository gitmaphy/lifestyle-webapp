---
type: session-prompt
feature: super-admin-companies
session: "006"
milestone: M2
status: done
branch: feat/super-admin-companies
depends-on: ["003", "004", "005"]
tags: [type/session-prompt, feature/super-admin-companies, status/done]
created: 2026-12-03
updated: 2026-12-09
---
# Session 006 — Super admin: companies, features and user limits

**Feature:** [[super-admin-companies]] · **Milestone:** M2 · **Branch:** `feat/super-admin-companies` · **Depends on:** [[session-003-auth-and-routing]], [[session-004-tokens-and-shells]], [[session-005-audit-log-core]]

## Prompt (paste into a new thread)
> Run **session 006 — Super admin: companies, features and user limits** of the Lifestyle Club SaaS build, as written in `lifestyle-md/features/super-admin-companies/sessions/session-006-companies-console.md`.
> Follow `CLAUDE.md` (skill pipeline §8, gatekeeper §9, brain §10, end-of-task report §11). Before coding, read `lifestyle-md/memory.md`, the latest `build-log.md` entries, open items in `issues.md`, `schema.md`, the feature note and this note, and check in the build log that the sessions it depends on are done.
> Create today's dated session note from `templates/tpl-session.md` and link it from this note. Ask before deciding anything listed under *Confirm before starting*.
> Work on branch `feat/super-admin-companies`. Commit locally only. Never push or open a PR; finish with the PR title and description for Bryan.

## Goal
Bryan can create and manage companies from `/admin`, including which lifestyle features each company has and its max users.

## Scope
- `/admin/companies`: Studio-style table (name, slug, status, features, users used / max, paid_until), search, filter by status
- Create / edit in side panel: name, slug (validated, unique), timezone, currency, `max_users`, enabled features (checkbox per `facility_types` row)
- Suspend / reactivate / archive with confirmation dialog; no data change on suspend
- Server writes through security definer RPCs (`admin_upsert_company`, `admin_set_org_features`, `admin_set_max_users`, `admin_set_org_status`) that check `is_super_admin()`
- Disabled features: verify they disappear from the company console nav (placeholder nav from 004)

## Out of scope
- Adding users (007)
- Platform plans/pricing ([[issues#ISS-005]])

## Schema / RLS
RPCs above; audit triggers from 005 record each change.
Company access rules always apply ([[decisions#ADR-005]], `CLAUDE.md` §2.7): only super admin adds users, `max_users` enforced in the DB, disabled features hidden in the UI and blocked by RLS.

## UI
Zod schemas shared with RPC input validation; lowering `max_users` below current usage shows a warning, never removes users.

## Tests
- Component: create form validation, features checklist, suspend confirmation
- pgTAP: each admin RPC denies non-super-admin
- E2E: create company with tennis only → company console shows tennis, hides gym/pickleball; suspend → member sees unavailable page

## Skills
- `design:ux-copy`
- `code-review`
- `design:accessibility-review`
- `pre-push-gatekeeper`

## Done when
- Company CRUD, features and limits work end to end; audit rows written
- Gatekeeper passes; build-log, session note, feature note, [[issues]], [[memory]] and [[schema]] updated; status here set to `done`

## Confirm before starting
- [[issues#ISS-005]] platform plans (skip plan picker until answered)

## Runs
- [[2026-12-09-companies-console]] — done (also closed [[issues#ISS-014]] first)

← [[session-005-audit-log-core]] · [[session-plan]] · [[session-007-company-users-and-support]] →
