---
type: feature
feature: backups
area: [admin]
status: planned
milestone: M7
tags: [feature/backups, area/admin, status/planned]
created: 2026-12-11
updated: 2026-12-11
---
# backups

## Goal
The super admin can download a backup now, or send backups to Google Drive on a schedule, for all companies or one company, and restore by hand from a runbook. Asked for by Bryan on 2026-12-10, modelled on the Backups page of his other app (screenshots in the project library).

## Constraint
Free plans only: Supabase Free (Edge Functions, pg_cron, pg_net, Vault) and Vercel Hobby. No paid add-ons, no PITR, no external backup service.

## Scope
- [ ] Back up now: download one file (all companies, or one company)
- [ ] Back up to Google Drive now
- [ ] Step 1 Google Drive setup: OAuth client id + secret (secret stored encrypted, never shown again), redirect URI with Copy
- [ ] Step 2 connect Google Drive (`drive.file` scope only), backup folder choice (default / new name / existing)
- [ ] Separate file per company in its own sub-folder (optional), plus the all-companies file
- [ ] Schedule: off / daily / weekly, time, time zone, how many to keep on Drive (older go to Drive trash)
- [ ] History: last 50 backups (started, who, type, status, file, size, rows)
- [ ] Restore: manual runbook + `scripts/restore-backup.mjs`
- [ ] Audit log entry for every backup, download and setting change

## Sessions
### Planned session prompts
- [[session-026-backups]]

### Work sessions
_none yet_
