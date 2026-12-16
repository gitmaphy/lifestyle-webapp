---
type: pr-text
feature: backups
session: "029"
status: ready
tags: [type/pr, feature/backups]
created: 2026-12-17
updated: 2026-12-17
---
# PR text — session 029

Base: merge `feat/club-user-management` first; this branch is stacked on it.

**Title:** fix(backups): include subscriptions, record failed runs, show the Drive account (session 029)

**Description:**

<!-- claude-projects-attribution: {"github_login":"gitmaphy"} -->
_Requested by **Bryan** · [project thread](https://claude.ai/code/project/chan_01B8VtBsCeShE8Tphqjp8Y2r?thread=cmsg_01B8VtBsCeShE8Tphqjp8Y2rN2Hiq5As3z59LQTK41UFs7)_

## Summary
- Backups and restores now include platform plans, platform payments and billing settings. They were missing since session 027.
- A scheduled backup that can't start shows in History with its reason, is tried up to 3 times, and a notice appears on the Backups page.
- The page shows the connected Google account, a link to the Drive folder and Reconnect. The set-up steps say to publish the Google app, because Google ends a Testing sign-in after 7 days.

## Changes
- Company files hold only that company's payments and the plans it uses.
- Unique sort keys while paging; a unit test fails when a new table is missing from backups.
- Changing the Google client ID drops the old sign-in; a deleted Drive folder is made again.
- The Google address is readable only by the super admin and never enters the audit log.

## Migration
- `20261217000000_backups_parity.sql`. Redeploy `backup-export`, `backup-run`, `google-drive-connect` and `google-drive-callback` with it.

## Tests
- pgTAP 707 (17 new), Vitest 313, Playwright 49 with axe. Gatekeeper 10/10.
- Trial restore of three backup files into throwaway local databases.
- Not tested: a real Google sign-in and upload.

## Screenshots needed
- `/admin/backups` with Drive connected (staging).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
