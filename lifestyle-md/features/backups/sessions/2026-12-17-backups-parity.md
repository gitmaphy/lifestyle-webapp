---
type: session
feature: "[[backups]]"
date: 2026-12-17
status: done
tags: [type/session, feature/backups, area/admin]
created: 2026-12-17
updated: 2026-12-17
---
# 2026-12-17 — Backups brought level with the hotel app (session 029)

**Feature:** [[backups]] · **Branch:** `feat/backups-drive-parity` (stacked on `feat/club-user-management`) · **Decision:** [[decisions#ADR-032]]

## Goal
Bryan: check that the Google backup works like the one in his Hotel Management System, and add what is missing.

## Found
- Backups were already built (session 026) and merged to main.
- Data loss: the tables from session 027 (`platform_plans`, `platform_payments`, `platform_billing_settings`) were not in the backup.
- A scheduled backup that failed before it started (expired Google sign-in) left nothing in the history and was retried silently every 15 minutes.
- The set-up steps left the Google app in Testing, where Google ends the sign-in after 7 days.
- The hotel app also shows the connected account, a folder link and Reconnect.

## Done
- The three tables are in all-companies files; a company file holds its own payments and only the plans it uses. Restore replaces the billing settings row.
- Paging uses unique sort keys (`org_members`, `org_features`, `membership_plan_features`), so no row is skipped past 1,000 rows.
- A unit test compares the backup list with every `create table public.*` in the migrations.
- Runs are recorded before Google is called; up to 3 tries per slot; a notice on the page while the latest scheduled backup is a failure.
- Connected account, "Open folder in Drive", Reconnect (keeps the schedule); steps say to publish the app.
- A new client ID drops the old sign-in; a deleted or trashed Drive folder is found or made again.

## Checks
- Trial restore of three files (all companies, one company, one company out of the full file) into throwaway local databases: plans, payment total, billing settings and audit rows came back, no broken plan links. The payment and billing values were sample rows.
- Gatekeeper 10/10 after fixing an E2E timing problem (axe measured cards mid-fade).

## Not done
- A real Google sign-in and upload: needs Bryan's Google OAuth client on staging.
- The hotel app's second layer (GitHub Actions `pg_dump` to Drive) is not here. It needs the production database address and a passphrase as GitHub secrets: Bryan's decision, see [[issues#ISS-023]].
