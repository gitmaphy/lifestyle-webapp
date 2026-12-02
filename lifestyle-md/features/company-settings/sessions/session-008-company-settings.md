---
type: session-prompt
feature: company-settings
session: "008"
milestone: M2
status: planned
branch: feat/company-settings
depends-on: ["006"]
tags: [type/session-prompt, feature/company-settings, status/planned]
created: 2026-12-03
updated: 2026-12-03
---
# Session 008 — Company settings, branding and booking rules

**Feature:** [[company-settings]] · **Milestone:** M2 · **Branch:** `feat/company-settings` · **Depends on:** [[session-006-companies-console]]

## Prompt (paste into a new thread)
> Run **session 008 — Company settings, branding and booking rules** of the Lifestyle Club SaaS build, as written in `lifestyle-md/features/company-settings/sessions/session-008-company-settings.md`.
> Follow `CLAUDE.md` (skill pipeline §8, gatekeeper §9, brain §10, end-of-task report §11). Before coding, read `lifestyle-md/memory.md`, the latest `build-log.md` entries, open items in `issues.md`, `schema.md`, the feature note and this note, and check in the build log that the sessions it depends on are done.
> Create today's dated session note from `templates/tpl-session.md` and link it from this note. Ask before deciding anything listed under *Confirm before starting*.
> Work on branch `feat/company-settings`. Commit locally only. Never push or open a PR; finish with the PR title and description for Bryan.

## Goal
Owners/admins configure their club: branding, locale and booking rules.

## Scope
- `org_settings` (org_id, advance_days, cancel_cutoff_hours, max_hours_per_day, multi_day_enabled, pending_hold_minutes, …)
- `/app/:orgSlug/settings`: General (name, logo, primary colour), Locale (timezone, currency — read-only if super admin owns it), Booking rules
- Logo upload to public `branding` bucket (type checked by content, size limit, EXIF stripped)
- Brand colour applied through `--color-primary` with a contrast check (reject colours that fail 4.5:1 on white text, or auto-pick text colour)

## Out of scope
- Adding staff (super admin only)

## Schema / RLS
`org_settings` + RLS (owner/admin write, staff read, member read of public fields only).
Company access rules always apply ([[decisions#ADR-005]], `CLAUDE.md` §2.7): only super admin adds users, `max_users` enforced in the DB, disabled features hidden in the UI and blocked by RLS.

## UI
Side-panel style forms; save disabled while pending; toasts.

## Tests
- pgTAP: staff cannot update settings; other org cannot read
- Component: colour contrast guard
- E2E: change brand colour → member app reflects it

## Skills
- `design:ux-copy`
- `code-review`
- `design:accessibility-review`
- `pre-push-gatekeeper`

## Done when
- Settings saved and applied in both console and member app
- Gatekeeper passes; build-log, session note, feature note, [[issues]], [[memory]] and [[schema]] updated; status here set to `done`

## Confirm before starting
- [[issues#ISS-003]] currency/timezone choices
- [[issues#ISS-004]] defaults for cut-off and hold minutes

## Runs
_Link the dated session note(s) here._

← [[session-007-company-users-and-support]] · [[session-plan]] · [[session-009-facilities-and-courts]] →
