---
type: issues
tags: [core, type/issue]
created: 2026-12-02
updated: 2026-12-09
---
# Issues
> Bugs, risks and open questions. ID format `ISS-###`. Move to Resolved with the fixing commit. Template: [[tpl-issue]].

## Open
### ISS-001
- **Type:** question · **Severity:** high · **Feature:** [[payments]]
- Payment provider for v1 (PayMongo / Stripe / Xendit / pay-at-club only)? Blocks online checkout.
### ISS-002
- **Type:** question · **Severity:** high · **Feature:** [[auth-and-roles]]
- Final company role list and permissions (owner, admin, staff, coach, member).
### ISS-003
- **Type:** question · **Severity:** medium · **Feature:** [[company-settings]]
- Default currency/timezone PHP + Asia/Manila; need multi-currency/other countries?
### ISS-004
- **Type:** question · **Severity:** medium · **Feature:** [[court-booking]]
- Multi-day booking all-or-nothing vs partial; pending hold time (10 min?); cancellation cut-off and refunds.
- 2026-12-09 (session 011) defaults built, waiting for Bryan: confirmed straight away (pay at club, holds once online payment exists); all or nothing; members cancel up to the cut-off, staff any time, no refunds; daily limit counts all courts and sports; owner/admin/staff book for members.
- 2026-12-10: Bryan said "ok" and asked to start session 013; built on these defaults, still to be confirmed explicitly.
- 2026-12-10 (session 018): pay at the club confirmed; bookings stay confirmed with no pending hold; refunds recorded by owner/admin (no automatic refund on cancel).
### ISS-005
- **Type:** question · **Severity:** medium · **Feature:** [[super-admin-companies]]
- How companies pay the platform (plans, limits) and whether support impersonation with write access is needed.
- **Partly resolved 2026-12-11** (Bryan "ok"): subscriptions built in session 027 ([[decisions#ADR-030]]): plans, hand-recorded payments, reminders, optional auto-suspend. Still open: plan limits (courts, users per plan) and write impersonation.
### ISS-006
- **Type:** question · **Severity:** medium · **Feature:** [[memberships]]
- Plan types (monthly, annual, punch card, day pass) and entitlements (free court hours, class credits).
- **Resolved 2026-12-10** (Bryan "ok"): built in session 016 ([[decisions#ADR-020]]), commit a0c1e64. Class credits later.
### ISS-007
- **Type:** question · **Severity:** low · **Feature:** [[auth-and-roles]]
- Member self-signup per company or invite/staff-created only; waivers needed?
### ISS-008
- **Type:** question · **Severity:** low · **Feature:** [[notifications]]
- Email/SMS provider and budget.

### ISS-009
- **Type:** question · **Severity:** medium · **Feature:** [[super-admin-companies]]
- **Found:** 2026-12-03 in [[session-plan]]
- New rule ([[decisions#ADR-005]]): only super admin adds company users; per-company max users; super admin enables features. To confirm: (a) do members count toward `max_users`, or only staff/coaches? (b) can owners change roles or deactivate users, or is that super-admin only too? (c) is `max_users = null` "unlimited" allowed? Defaults built until answered: everyone counts, super-admin only, null = unlimited.

### ISS-010
- **Type:** question · **Severity:** low · **Feature:** [[platform-foundation]]
- **Found:** 2026-12-03 in [[session-plan]]
- Hosted Supabase projects (staging + production) and the Vercel project are not created yet. Session 001 uses the local Supabase stack only; session 002 onward still runs locally, but deploying needs both projects. No keys go in the repo.

### ISS-011
- **Type:** tech-debt · **Severity:** low · **Feature:** [[platform-foundation]]
- **Found:** 2026-12-03 in [[2026-12-03-repo-scaffold]]
- Older majors pinned for React 18 (React Router 7, ESLint 9, TS 5.9, react-hooks plugin 5). Upgrade to React 19 + Router 8 in one go when Bryan agrees to move off React 18 ([[decisions#ADR-006]]).

### ISS-012
- **Type:** tech-debt · **Severity:** low · **Feature:** [[design-system-and-theme]]
- **Found:** 2026-12-03 in [[2026-12-03-tokens-and-shells]]
- Main JS bundle is ~840 KB (251 KB gzipped). Split admin, console and member areas into lazy routes before launch; charts are already split out.

### ISS-013
- **Type:** question · **Severity:** medium · **Feature:** [[audit-log]]
- **Found:** 2026-12-09 in [[2026-12-09-audit-log-core]]
- How long to keep audit rows (RA 10173)? Today they are kept forever; any deletion would need a reviewed migration.

### ISS-015
- **Type:** bug-risk · **Severity:** low · **Feature:** [[super-admin-companies]]
- **Found:** 2026-12-09 in [[2026-12-09-company-users-and-support]]
- If a company fills up between the Edge Function's pre-check and the insert, a brand-new person is invited but not added (409 shown). Their account exists with no club. Retrying after freeing a seat finds and adds them. Fix later: invite only after the insert, or clean up unused invites with pg_cron.

### ISS-016
- **Type:** question · **Severity:** medium · **Feature:** [[super-admin-companies]]
- **Found:** 2026-12-09 in [[2026-12-09-company-users-and-support]]
- The super admin can change the last owner's role or remove their access, leaving a club with no owner. Should the database refuse that? Default built: allowed (super admin only). 2026-12-11 ([[decisions#ADR-031]]): club owners/admins can't touch owners at all, so only the super admin can still do this.

### ISS-017
- **Type:** question · **Severity:** medium · **Feature:** [[pricing-and-hours]]
- **Found:** 2026-12-09 in [[2026-12-09-hours-and-prices]]
- [Confirm] (1) part-of-day boundaries — built Early Morning < 8:00, Morning < 12:00, Afternoon < 17:00, Evening after; (2) who pays the member price — since session 016: only people with an active membership (Bryan "ok" 2026-12-10); (3) open time with no price — built: can't be booked; (4) booking across peak/off-peak — built: each minute at its own rate.

### ISS-018
- **Type:** question · **Severity:** medium · **Feature:** [[court-booking]]
- **Found:** 2026-12-10 in [[2026-12-10-staff-calendar]]
- [Confirm] walk-ins: built — name only; non-member price (unpriced time not bookable); only staff see the name; usual rules except the member daily limit.

### ISS-019
- **Type:** question · **Severity:** low · **Feature:** [[notifications]]
- **Found:** 2026-12-10 in [[2026-12-10-in-app-notifications]]
- [Confirm] reminders: built 2 hours before the start, only for bookings made at least 2 hours ahead; members also get a notification for their own cancellations.

### ISS-021
- **Type:** gap · **Severity:** medium · **Feature:** [[classes-and-open-plays]]
- **Found:** 2026-12-11 in [[2026-12-11-classes-and-waitlists]]
- Session prices are shown and paid at the club, but staff can't record that payment in the app yet (payments link to bookings or memberships). Needs a payment subject for session places, or sessions as booking groups. [Confirm] before building.

### ISS-022
- **Type:** risk · **Severity:** low · **Feature:** [[reports-and-dashboards]]
- **Found:** 2026-12-11 in [[2026-12-11-company-dashboard-and-reports]]
- `report_today` works out "owed" across every reservation up to today, so it slows as history grows. Limit to a window (e.g. 90 days) or keep a running balance when clubs have a lot of history.

### ISS-023
- **Type:** question · **Severity:** medium · **Feature:** [[backups]]
- **Found:** 2026-12-17 in [[2026-12-17-backups-parity]]
- The hotel app has a second backup layer: a daily GitHub Actions `pg_dump` (schema, roles and data) to the same Drive folder. Not built here. It needs the production database address and the passphrase stored as GitHub secrets. [Confirm] once production exists ([[issues#ISS-010]]).

## In progress
_none_

## Resolved
### ISS-020
- **Type:** risk · **Severity:** low · **Feature:** [[design-system-and-theme]]
- **Found:** 2026-12-10 in [[2026-12-10-free-hours-and-membership-page]]
- Five member tabs are tight on a 375px phone ("My bookings" beside "Membership"). Consider shorter labels.

### ISS-014
- **Type:** risk · **Severity:** medium · **Feature:** [[super-admin-companies]]
- **Found:** 2026-12-09 in [[2026-12-09-audit-log-core]]
- Support views are logged only when the admin console calls `log_support_view()`; RLS still lets the super admin read company tables directly. Fix in session 007: serve support reads through definer RPCs that log, or limit super-admin reads to companies with a recent support_view row.
- **Resolved:** 2026-12-09 in `cd1ffa2` — `has_support_access()` gates super admin reads of company people on a support visit logged in the last 30 minutes ([[decisions#ADR-011]]).
