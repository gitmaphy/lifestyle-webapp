---
type: moc
tags: [moc]
created: 2026-12-02
updated: 2026-12-03
---
# Lifestyle Club SaaS — Brain

Multi-tenant SaaS: **Super Admin → Companies → Facilities (Gym, Tennis, Pickleball…) → Memberships & Bookings**.
Stack: React + TypeScript, Supabase, Vercel. Rules live in `CLAUDE.md`.

## Core notes
- [[memory]] — living summary (read first)
- [[build-log]] — every build, newest at the bottom
- [[issues]] — open bugs and risks
- [[testing-guide]] — run locally and test every feature by role
- [[deploy-checklist]] — first production launch, step by step
- [[tech-debt]] — prioritised tech debt (milestone ends)
- [[decisions]] — architecture and product decisions
- [[schema]] — tables, RPCs, RLS matrix
- [[roadmap]] — milestones and status
- [[session-plan]] — numbered build sessions in order (start here to build)

## Features
| Feature | Area | Status |
|---|---|---|
| [[platform-foundation]] | shared | in progress |
| [[auth-and-roles]] | shared | in progress |
| [[design-system-and-theme]] | shared | in progress |
| [[super-admin-companies]] | admin | planned |
| [[company-settings]] | console | planned |
| [[facilities-and-resources]] | console | planned |
| [[pricing-and-hours]] | console | planned |
| [[court-booking]] | member + console | planned |
| [[memberships]] | console + member | planned |
| [[gym-check-in]] | console | planned |
| [[coaches-and-lessons]] | console + member | planned |
| [[classes-and-open-plays]] | console + member | planned |
| [[feed]] | console + member | planned |
| [[payments]] | shared | planned |
| [[notifications]] | shared | planned |
| [[reports-and-dashboards]] | admin + console | planned |
| [[backups]] | admin | planned |
| [[audit-log]] | shared | in progress |

## How this vault works
- Each feature has a folder: `features/<feature>/<feature>.md` + `sessions/` with one note per work session.
- New notes come from `templates/` (Settings → Core plugins → Templates; folder is already set to `templates`).
- Reference images live in `attachments/`, e.g. ![[court-booking-reference.png|300]]
