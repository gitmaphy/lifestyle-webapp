---
type: session
feature: "[[reports-and-dashboards]]"
date: 2026-12-11
status: done
tags: [type/session, feature/reports-and-dashboards, feature/audit-log, area/admin, area/console]
---
# 2026-12-11 — Platform dashboard and audit log viewer (session 025)

**Feature:** [[reports-and-dashboards]], [[audit-log]] · **Prompt:** [[session-025-platform-dashboard-and-audit-viewer]] · **Branch:** `feat/reports-platform` (stacked on `feat/reports-company`)

## Confirm before starting
- [[issues#ISS-005]] (platform pricing): MRR left out, as the prompt says. No new money or permission choices: who reads the audit log follows CLAUDE.md §5.4 (super admin all, owner/admin own club).

## What was done
- Migration `20261211040000_platform_reports.sql` ([[decisions#ADR-028]]): `platform_overview()`, `get_audit_log()`.
- `/admin` dashboard: KPIs (active companies, active users + companies at their limit, bookings today, past due) and a companies table.
- Audit log viewer: `/admin/audit-log` (company filter) and club Settings → Audit log (owner/admin). Filters in the URL (ids/keys), details per row, "Show older" paging.
- Milestone tech-debt pass: [[tech-debt]].

## Reviews
- code-review: personal and typed fields hidden in the database, not only the UI; noted that new free-text columns must join the hidden list (ADR-028).
- accessibility-review: real labels on filters, table caption, details button with `aria-expanded`/`aria-controls`, nested changes table with row headers; axe clean.

## Tests
pgTAP 13 new (615 total), Vitest 3 new (275 total), E2E dashboard + audit filters + owner view (12/12). Gatekeeper PASS 10/10.

## Next
Session 026 backups (final) — ask its four [Confirm] items first. Then `deploy-checklist` before production.
