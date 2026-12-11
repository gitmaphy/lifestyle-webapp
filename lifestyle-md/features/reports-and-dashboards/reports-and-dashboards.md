---
type: feature
feature: reports-and-dashboards
area: [admin, console]
status: done
milestone: M6
tags: [feature/reports-and-dashboards, status/done]
created: 2026-12-02
updated: 2026-12-11
---
# reports-and-dashboards

## Goal
Dashboards and reports: utilisation, revenue by feature/resource, memberships, CSV export, print CSS.

## Scope
- [x] Company dashboard (session 024)
- [x] Platform dashboard (session 025)
- [x] Utilisation report
- [x] Revenue report (+ memberships)
- [x] CSV export + print

## Routes / screens
- Console `/app/:orgSlug` (dashboard)
- Console `/app/:orgSlug/reports` (owner/admin)
- Admin `/admin` (platform dashboard)

## Tables / RPCs / RLS
See [[schema]].

## Acceptance criteria
_Define with `testing-strategy` before building._

## Open questions
- Who sees revenue: defaults taken as approved when Bryan said "please proceed to next session" (2026-12-11)

## Sessions
### Planned session prompts
- [[session-024-company-dashboard-and-reports]]
- [[session-025-platform-dashboard-and-audit-viewer]]

### Work sessions
- [[2026-12-11-company-dashboard-and-reports]] (session 024)
- [[2026-12-11-platform-dashboard-and-audit-viewer]] (session 025)

Back to [[Home]] · [[roadmap]]
