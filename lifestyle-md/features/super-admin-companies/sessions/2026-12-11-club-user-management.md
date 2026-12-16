---
type: session
status: done
tags: [type/session, feature/super-admin-companies, area/console, area/admin]
feature: super-admin-companies
created: 2026-12-11
updated: 2026-12-11
---
# 2026-12-11 — Club owners manage their people, with limits

## Goal
Bryan: move adding people and coaches to the club owner, and let the super admin limit people, coaches, lessons and courts per company.

## Done
- [[decisions#ADR-031]]: owner/admin of an active club add people, change roles and remove/restore access through the same Edge Function and RPCs; never owners, never themselves. Super admin still manages owners.
- New limits per company (coaches, courts and areas, lesson types) in the company editor; enforced by triggers with a row lock; `org_limits()` for the club.
- Console Staff & roles: Club limits panel, Add person (no Owner role), Edit for non-owners except yourself. Coaches panel help points to Staff & roles. Limit errors explained on courts, coaches and lesson types.
- Tests: pgTAP 029 (26) + 006 updated; Vitest staff page (3), limit messages, handler, company form; E2E owner adds at a full club → limit message.

## Decisions
Defaults posted to Bryan (five points); built on them, waiting for his "ok" before push. "Lessons" read as lesson types.

## Problems
None.

## Next
Owner MFA [Confirm]; email for added people still uses the Supabase invite.
