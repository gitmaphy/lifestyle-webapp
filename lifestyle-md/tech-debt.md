---
type: note
status: active
tags: [type/tech-debt]
created: 2026-12-11
updated: 2026-12-11
---
# Tech debt — v1 milestone end (after session 025)
Priority = (Impact + Risk) × (6 − Effort). Back to [[Home]] · [[issues]]

| # | Item | Type | I | R | E | Priority | Plan |
|---|---|---|---|---|---|---|---|
| 1 | `e2e/companies.spec.ts` is one serial, order-dependent spec (12 tests); one failure hides the rest, single tests can't run alone | Test | 4 | 4 | 3 | 24 | Split per feature with own seed fixtures (fixture helper per club) |
| 2 | No hosted staging/production, backups or restore runbook yet ([[issues#ISS-010]], [[session-026-backups]]) | Infra | 3 | 5 | 3 | 24 | Session 026 + `deploy-checklist` before production |
| 3 | Session places can't be paid in the app ([[issues#ISS-021]]) | Code | 3 | 4 | 3 | 21 | Payment subject for session places after [Confirm] |
| 4 | Removed/archived feed photos stay in storage | Code | 2 | 3 | 2 | 20 | Delete on replace; nightly sweep of orphans |
| 5 | `BookTabs` lives in `features/coaches` but serves Book/Coaches/Open plays/Feed | Code | 2 | 1 | 1 | 15 | Move to `features/booking/components` |
| 6 | Dashboard "owed" scans all history ([[issues#ISS-022]]) | Perf | 2 | 2 | 2 | 16 | Window to 90 days |
| 7 | RPCs replaced in later migrations (`create_booking_group`, `staff_move_booking`, `get_my_notifications`): the current body is only in the latest migration | Docs | 2 | 2 | 1 | 20 | [[schema]] names the migration holding each current body |
| 8 | Supabase CLI 2.102 (3.6 available) | Dependency | 2 | 2 | 2 | 16 | Upgrade in a chore branch, re-run gatekeeper |
| 9 | Bundle not split ([[issues#ISS-012]]) | Perf | 2 | 2 | 2 | 16 | Lazy routes per area |
| 10 | Invite/limit race ([[issues#ISS-015]]), tab bar at 375px ([[issues#ISS-020]]) | Code | 1 | 2 | 2 | 12 | With the next related session |
| 11 | React 19 ([[issues#ISS-011]]) | Dependency | 1 | 1 | 4 | 4 | After v1 launch |
| 12 | Backup built in memory ([[decisions#ADR-029]]) | Architecture | 2 | 3 | 3 | 15 | Stream per table to Drive (resumable upload) when a backup nears the Edge Function memory limit |

**Phase 1 (with session 026):** 2, 4, 7. **Phase 2 (before production):** 1, 3, 6, 8. **Later:** 5, 9, 10, 11.
