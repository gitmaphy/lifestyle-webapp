---
type: session
feature: "[[reports-and-dashboards]]"
date: 2026-12-11
status: done
tags: [type/session, feature/reports-and-dashboards, area/console]
---
# 2026-12-11 — Company dashboard and reports (session 024)

**Feature:** [[reports-and-dashboards]] · **Prompt:** [[session-024-company-dashboard-and-reports]] · **Branch:** `feat/reports-company` (stacked on `feat/feed`)

## Defaults ([Confirm] who sees revenue — proposed to Bryan, built on them while waiting)
1. Owner/admin: money, reports, CSV export. Front desk: today's dashboard with counts only (how many reservations are unpaid, no amounts). Coaches: neither.
2. Revenue = payments recorded minus refunds, on the club day they were recorded; unpaid shown separately as owed.
3. Court use = hours booked or held (blocks, sessions) / hours open, enabled sports only.
4. Reports default to the last 30 days; range picker up to a year; CSV and print cover the chosen range.

## What was done
- Migration `20261211030000_reports.sql` ([[decisions#ADR-027]]): `report_today`, `report_courts`, `report_revenue`, `report_memberships` + private helpers.
- Console dashboard (`/app/:orgSlug`): KPI cards per enabled feature, money taken per day (chart + data table), court use by sport.
- Reports page `/app/:orgSlug/reports`: range in the URL, three tables, CSV export (formula-safe, UTF-8 BOM), print CSS.
- Side menu now scrolls when taller than the window (found by E2E: Settings was out of reach at 720px).

## Reviews
- code-review: fixed: range check on the memberships report; queries off for roles that can't see them. Noted: the dashboard's "owed" scan covers all reservations up to today ([[issues#ISS-022]]).
- accessibility-review: charts have a "View data" table, tables have captions, export buttons named per report, axe clean on dashboard and reports.

## Tests
pgTAP 19 new (602 total), Vitest 7 new (272 total), E2E dashboard + CSV export (11/11). Gatekeeper PASS 10/10.

## Next
Bryan's OK on who sees revenue, then push. Session 025 platform dashboard and audit viewer.
