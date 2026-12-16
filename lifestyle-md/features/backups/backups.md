---
type: feature
feature: backups
area: [admin]
status: done
milestone: M7
tags: [feature/backups, area/admin, status/done]
created: 2026-12-11
updated: 2026-12-17
---
# backups

## Goal
The super admin can download a backup now, or send backups to Google Drive on a schedule, for all companies or one company, and restore by hand from a runbook. Asked for by Bryan on 2026-12-10, modelled on the Backups page of his other app (screenshots in the project library).

## Constraint
Free plans only: Supabase Free (Edge Functions, pg_cron, pg_net, Vault) and Vercel Hobby. No paid add-ons, no PITR, no external backup service.

## Scope
- [x] Back up now: download one file (all companies, or one company)
- [x] Back up to Google Drive now
- [x] Step 1 Google Drive setup: OAuth client id + secret (secret stored encrypted, never shown again), redirect URI with Copy
- [x] Step 2 connect Google Drive (`drive.file` scope only), backup folder by name (found or created; "existing" = one the app made, scope limit)
- [x] Separate file per company in its own sub-folder (optional), plus the all-companies file
- [x] Schedule: off / daily / weekly, time, time zone, how many to keep on Drive (older go to Drive trash)
- [x] History: last 50 backups (started, who, type, status, file, size, rows)
- [x] Restore: manual runbook + `scripts/restore-backup.mjs`
- [x] Connected Google account, folder link, Reconnect; notice when the latest scheduled backup failed (session 029)
- [x] Every public table covered, checked by a unit test (session 029)
- [ ] Full `pg_dump` second layer from GitHub Actions ([[issues#ISS-023]], Bryan decides)
- [x] Audit log entry for every backup, download and setting change

## Sessions
### Planned session prompts
- [[session-026-backups]]

### Work sessions
- [[2026-12-11-backups]]
- [[2026-12-17-backups-parity]]

## Not yet verified
- A real Google account connection (needs Bryan's Google Cloud OAuth client). Drive calls are unit-tested with fakes.
