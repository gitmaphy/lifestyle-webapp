---
type: session-prompt
feature: facilities-and-resources
session: "009"
milestone: M2
status: planned
branch: feat/facilities-resources
depends-on: ["006"]
tags: [type/session-prompt, feature/facilities-and-resources, status/planned]
created: 2026-12-03
updated: 2026-12-03
---
# Session 009 — Facilities, courts and maintenance blocks

**Feature:** [[facilities-and-resources]] · **Milestone:** M2 · **Branch:** `feat/facilities-resources` · **Depends on:** [[session-006-companies-console]]

## Prompt (paste into a new thread)
> Run **session 009 — Facilities, courts and maintenance blocks** of the Lifestyle Club SaaS build, as written in `lifestyle-md/features/facilities-and-resources/sessions/session-009-facilities-and-courts.md`.
> Follow `CLAUDE.md` (skill pipeline §8, gatekeeper §9, brain §10, end-of-task report §11). Before coding, read `lifestyle-md/memory.md`, the latest `build-log.md` entries, open items in `issues.md`, `schema.md`, the feature note and this note, and check in the build log that the sessions it depends on are done.
> Create today's dated session note from `templates/tpl-session.md` and link it from this note. Ask before deciding anything listed under *Confirm before starting*.
> Work on branch `feat/facilities-resources`. Commit locally only. Never push or open a PR; finish with the PR title and description for Bryan.

## Goal
Clubs set up their facilities (only for enabled features) and the courts/studios inside them.

## Scope
- `facilities` (org_id, facility_type, name, location, active), `resources` (org_id, facility_id, name, attributes jsonb: surface, indoor/outdoor), `resource_blocks` (org_id, resource_id, during tstzrange, reason)
- RLS gated by `org_feature_enabled(org_id, facility_type)` for all non-super-admin access
- Console: Facilities list → facility detail with Courts table; create/edit in side panel; archive (soft delete)
- Maintenance blocks: add/remove block on a court for a time range
- Only enabled features offered when creating a facility

## Out of scope
- Hours and prices (010)

## Schema / RLS
Migration + [[schema]]. Exclusion constraint on `resource_blocks` (resource_id, during) to stop overlapping blocks.
Company access rules always apply ([[decisions#ADR-005]], `CLAUDE.md` §2.7): only super admin adds users, `max_users` enforced in the DB, disabled features hidden in the UI and blocked by RLS.

## UI
Dense tables; empty state "Add your first court".

## Tests
- pgTAP: facility of a disabled feature is invisible and unwritable for owner/staff/member; visible to super_admin
- pgTAP: cross-org denial
- E2E: create Pickleball facility with 4 courts; disable pickleball as super admin → facility disappears from console; re-enable → returns unchanged

## Skills
- `engineering:architecture` (facility type extensibility)
- `code-review`
- `design:accessibility-review`
- `pre-push-gatekeeper`

## Done when
- Adding a new facility type needs only a `facility_types` row + config
- Gatekeeper passes; build-log, session note, feature note, [[issues]], [[memory]] and [[schema]] updated; status here set to `done`

## Confirm before starting
- none

## Runs
_Link the dated session note(s) here._

← [[session-008-company-settings]] · [[session-plan]] · [[session-010-hours-and-price-rules]] →
