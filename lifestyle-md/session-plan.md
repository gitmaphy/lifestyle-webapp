---
type: session-plan
status: active
tags: [core, type/session-prompt]
created: 2026-12-03
updated: 2026-12-03
---
# Session plan — build order

Numbered, self-contained build prompts. Run them **in order** (a session may start once everything in *Depends on* is done). Each prompt lives in its feature's `sessions/` folder; the dated note written while running it records what actually happened.

**How to run one:** open the session note, copy the *Prompt* block into a new thread, and let it run. Bryan pushes and opens the PR after each session.

**Always-on rules:** `CLAUDE.md`, [[decisions#ADR-005]] (super admin adds users, per-company max users, super admin enables features).

## M1 — Foundation

| # | Session | Feature | Depends on | Status |
|---|---|---|---|---|
| 001 | [[session-001-repo-scaffold\|Repo scaffold and quality toolchain]] | [[platform-foundation]] | — | done |
| 002 | [[session-002-tenancy-core-schema\|Tenancy core schema, RLS helpers and company access rules]] | [[platform-foundation]] | 001 | done |
| 003 | [[session-003-auth-and-routing\|Sign-in, MFA for super admin, role routing and guards]] | [[auth-and-roles]] | 002 | done |
| 004 | [[session-004-tokens-and-shells\|Design tokens, theme toggle and app shells]] | [[design-system-and-theme]] | 001 | done |
| 005 | [[session-005-audit-log-core\|Append-only audit log]] | [[audit-log]] | 002 | done |

## M2 — Platform & company setup

| # | Session | Feature | Depends on | Status |
|---|---|---|---|---|
| 006 | [[session-006-companies-console\|Super admin: companies, features and user limits]] | [[super-admin-companies]] | 003, 004, 005 | done |
| 007 | [[session-007-company-users-and-support\|Super admin: add company users, enforce max users, support view]] | [[super-admin-companies]] | 006 | done |
| 008 | [[session-008-company-settings\|Company settings, branding and booking rules]] | [[company-settings]] | 006 | done |
| 009 | [[session-009-facilities-and-courts\|Facilities, courts and maintenance blocks]] | [[facilities-and-resources]] | 006 | done |
| 010 | [[session-010-hours-and-price-rules\|Operating hours, slot length and price rules]] | [[pricing-and-hours]] | 009 | done |

## M3 — Booking (core value)

| # | Session | Feature | Depends on | Status |
|---|---|---|---|---|
| 011 | [[session-011-booking-engine\|Booking engine: schema, RPCs and concurrency]] | [[court-booking]] | 008, 010 | done |
| 012 | [[session-012-member-booking-grid\|Member booking screen (reference layout)]] | [[court-booking]] | 011, 004 | done |
| 013 | [[session-013-checkout-and-my-bookings\|Multi-day cart, confirm, live availability and My Bookings]] | [[court-booking]] | 012 | done |
| 014 | [[session-014-staff-calendar\|Staff bookings calendar, walk-ins and blocks]] | [[court-booking]] | 013 | done |
| 015 | [[session-015-in-app-notifications\|In-app notifications and booking reminders]] | [[notifications]] | 013 | done |

## M4 — Memberships, gym & payments

| # | Session | Feature | Depends on | Status |
|---|---|---|---|---|
| 016 | [[session-016-plans-and-memberships\|Membership plans and member subscriptions (console)]] | [[memberships]] | 011 | done |
| 017 | [[session-017-member-membership-and-entitlements\|Member membership view and entitlement use in bookings]] | [[memberships]] | 016 | done |
| 018 | [[session-018-pay-at-club\|Pay-at-club payments and manual mark-as-paid]] | [[payments]] | 013, 016 | done |
| 019 | [[session-019-online-checkout\|Online checkout and webhooks (blocked on provider)]] | [[payments]] | 018 | planned |
| 020 | [[session-020-front-desk-check-in\|Gym front-desk check-in]] | [[gym-check-in]] | 016 | done |

## M5 — Community

| # | Session | Feature | Depends on | Status |
|---|---|---|---|---|
| 021 | [[session-021-coaches-and-lessons\|Coaches, availability and lesson booking]] | [[coaches-and-lessons]] | 013 | done |
| 022 | [[session-022-sessions-and-waitlists\|Classes, open plays and waitlists]] | [[classes-and-open-plays]] | 013 | done |
| 023 | [[session-023-club-feed\|Club feed and announcements]] | [[feed]] | 004 | done |

## M6 — Insight

| # | Session | Feature | Depends on | Status |
|---|---|---|---|---|
| 024 | [[session-024-company-dashboard-and-reports\|Company dashboard and reports]] | [[reports-and-dashboards]] | 018, 020 | done |
| 025 | [[session-025-platform-dashboard-and-audit-viewer\|Platform dashboard and audit log viewer]] | [[reports-and-dashboards]] | 024, 005 | done |

## M7 — Operations

| # | Session | Feature | Depends on | Status |
|---|---|---|---|---|
| 026 | [[session-026-backups\|Backups: download, Google Drive and schedule (free plans)]] | [[backups]] | 025, 005 | done |
| 027 | [[2026-12-11-platform-subscriptions\|Platform subscriptions: plans, payments, reminders, auto-suspend]] | [[super-admin-companies]] | 006, 015 | done |
| 028 | [[2026-12-11-club-user-management\|Club owners manage people; coach, court and lesson limits]] | [[super-admin-companies]] | 007, 009, 021 | done |
| 029 | [[2026-12-17-backups-parity\|Backups level with the hotel app: subscriptions, failures, Drive account]] | [[backups]] | 026, 027 | done |

## Blocked or waiting on answers
- 019 online checkout → [[issues#ISS-001]] payment provider
- 007 / 002 defaults → [[issues#ISS-009]] who counts toward the user limit
- 011 / 013 cancellation and refunds → [[issues#ISS-004]]

Back to [[Home]] · [[roadmap]]
