---
type: session
status: done
tags: [type/session, feature/super-admin-companies, area/admin, area/console]
feature: super-admin-companies
created: 2026-12-11
updated: 2026-12-11
---
# 2026-12-11 — Platform subscriptions (session 027)
Back to [[super-admin-companies]].

## Goal
Bryan asked for subscriptions: the super admin can see who paid, remind companies of due payments and suspend companies that don't pay. He said "ok" to four defaults:
1. Plans with a price and billing cycle; one per company.
2. The super admin records payments by hand; each moves paid until one cycle; history can't be edited.
3. Owners/admins get in-app reminders 7 days, 1 day before, on the day (and the day after) plus a console banner; email later.
4. Overdue list with one-click Suspend; automatic suspension after a grace period (7 days) is a switch, off by default.

## What was done
- Migration `20261211060000_platform_subscriptions.sql` ([[decisions#ADR-030]], [[schema#Platform subscriptions (session 027)]]).
- `/admin/subscriptions`: Companies (plan, paid until, due state, Billing panel with plan, record payment, history; Suspend for overdue, Reactivate for suspended), Plans (create/edit), When a company doesn't pay (auto-suspend + grace days).
- Console banner for owners/admins from 7 days before; bell reminder `subscription_due`.
- Earlier the same day: "Links" button per company with member and staff console links.

## Tests
pgTAP 028 (29), 015 updated; Vitest +6 (subscriptions page, due labels, period maths, reminder text); E2E create plan → assign → record payment with axe.

## Problems
- Platform payments first used `on delete restrict`, which broke E2E cleanup; now cascade like club payments (only the DB owner can delete a company).
- One run's axe flagged dashboard text mid-fade (animation); passed on re-run. Watch for flakiness.

## Next step
Bryan tests locally; merge the stack (015–027); plan limits per plan later (ISS-005).
