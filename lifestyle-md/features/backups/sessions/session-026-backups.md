---
type: session
status: planned
feature: backups
area: admin
tags: [type/session, feature/backups, area/admin, status/planned]
created: 2026-12-11
updated: 2026-12-11
---
# Session 026: Backups (download, Google Drive, schedule)

Feature: [[backups]] · Depends on: [[session-025-platform-dashboard-and-audit-viewer]], [[audit-log]] · Plan: [[session-plan]]

## Why
Losing bookings or payments across many companies is the worst case (CLAUDE.md §7.7). The Supabase Free plan has no downloadable backups or PITR, so the platform makes its own. Bryan asked on 2026-12-10 for the same Backups page as his other app, with a choice of which company the backup covers.

## Build
**Free plans only** (Supabase Free + Vercel Hobby): Edge Functions, pg_cron, pg_net and Vault. No paid add-ons.

1. **Schema:** `backup_settings` (one row, platform-global, super admin only: schedule, time, timezone, keep count, folder, per-company files on/off, scope all / one company) and `backup_runs` (started_at, by, kind manual/scheduled, target download/drive, scope, org_id nullable, status, file name, size, rows, error). Google OAuth client secret and refresh token live in **Vault**, never in a table or the browser. RLS: super admin only (aal2), default deny. Audit trigger on both.
2. **Edge Function `backup-export`:** caller must be super admin with MFA (forward their JWT, like ADR-012); service role only to read the data. Exports every tenant table as JSON (or one company's rows by `org_id`), zipped, with a manifest (schema version, tables, row counts, created at). No auth password hashes. Streams the file for a download. **[Confirm]** encrypt the file with a passphrase.
3. **Google Drive:** `google-drive-connect` and `google-drive-callback` Edge Functions (OAuth code flow with `state` + PKCE, `drive.file` scope only, so the app sees only files it created). Folder: default "Lifestyle Club Backups", a new folder name, or an existing folder. Optional sub-folder and file per company, beside the all-companies file.
4. **Schedule:** pg_cron runs every 15 minutes and, via pg_net, calls `backup-run` with a cron secret from Vault when a backup is due (daily / weekly, club-independent time zone setting). Keeps the last N on Drive; older ones move to Drive trash. Stay inside Edge Function limits on the free plan (time and memory): page through tables, and record a failed run with a reason instead of hanging.
5. **Console `/admin/backups`** (Supabase Studio settings pattern, §6.8): Back up now (company picker: all companies or one; Download; Back up to Google Drive), Step 1 Google Drive setup (redirect URI with Copy, client id, secret write-only, "Where do I get these?"), Step 2 connect / disconnect + folder + per-company switch, Schedule, Restore steps, History table.
6. **Restore runbook:** `scripts/restore-backup.mjs <file> [--org <slug>]` writes a `restore.sql`; run on a fresh staging project first, then production. Users reset passwords after a restore. Document in `decisions.md` (ADR) and the README.

## Tests
- pgTAP: only a super admin with MFA can read or change settings and runs; owners and members see nothing; Vault secrets not readable by `authenticated`.
- Vitest: Edge Function handlers (refuses non-super-admin, company scope exports only that `org_id`, manifest counts, retention picks the oldest), schedule "is due" logic across time zones.
- E2E: super admin downloads a backup for one company and for all; History shows both; axe in light and dark.
- Manual: connect a real test Google account once and record the result in the session note.

## [Confirm] before building
- Encrypt backup files with a passphrase? (suggest yes)
- Who may run backups: super admin only (suggest yes), or company owners for their own company too?
- Schedule default: daily at 03:00 Asia/Manila, keep 14.
- Include uploaded files (logos, feed images) in the backup, or data only? (suggest data only for v1, free plan size limits)

## Done when
A super admin can download a backup for all companies or one, connect Google Drive, schedule daily backups that keep the last N, see the history, and follow the runbook to restore into staging. Everything runs on the free plans.
