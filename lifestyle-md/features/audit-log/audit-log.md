---
type: feature
feature: audit-log
area: [shared]
status: done
milestone: M1
tags: [feature/audit-log, status/done]
created: 2026-12-02
updated: 2026-12-11
---
# audit-log

## Goal
Append-only audit log for admin, staff and money actions; support access logged.

## Scope
- [x] audit_log table (append-only)
- [x] Write from triggers + `log_support_view()` (bookings/money tables attach the same trigger later)
- [x] Viewer in consoles (session 025: `/admin/audit-log`, club Settings → Audit log)

## Routes / screens
- `/admin/audit-log` (super admin), `/app/:orgSlug/settings/audit-log` (owner/admin) — [[2026-12-11-platform-dashboard-and-audit-viewer]]

## Tables / RPCs / RLS
See [[schema]].

## Acceptance criteria
_Define with `testing-strategy` before building._

## Open questions
- none yet

## Sessions
### Planned session prompts
- [[session-005-audit-log-core]]

### Work sessions
- [[2026-12-09-audit-log-core]] (session 005)

Back to [[Home]] · [[roadmap]]
