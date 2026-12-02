---
type: memory
tags: [core]
created: 2026-12-02
updated: 2026-12-02
---
# Memory — Lifestyle Club SaaS
> Living summary. Revise sections in place; don't append duplicates. See [[Home]].

## Overview
Multi-tenant SaaS for clubs. Super Admin (Bryan) manages many companies; each company runs lifestyle features (Gym, Tennis, Pickleball; extensible) with memberships and online booking. Member app tabs: Book, Coaches, Open Plays, Feed.

## Tech Stack
React 18 + TS (strict), Vite, React Router, Tailwind + shadcn/ui, TanStack Query, RHF + Zod, Supabase (Postgres, Auth, RLS, Storage, Edge Functions, pg_cron, Realtime), Vercel.

## Tenancy & Roles
One deployment + one Supabase project (plus staging). `org_id` on every tenant table and RLS policy from migration 1. Platform role `super_admin`; company roles owner/admin/staff/coach/member [Confirm].

## Company Subscription Model
`organizations.status` + `paid_until`; suspended = read-only + neutral page, never data loss. Platform pricing [Confirm].

## Architecture & Schema (summary)
See [[schema]]. Bookings use `tstzrange` + GiST exclusion constraint (no double-booking). Bookings only via `create_booking_group` RPC; multi-day bookings grouped in `booking_groups`.

## Booking & Money Rules
Price computed server-side from `price_rules`. Money `numeric(12,2)`, currency per company (default PHP [Confirm]). Timezone per company (default Asia/Manila [Confirm]). Payments provider [Confirm].

## Security & Data Privacy
RLS default deny, org-scoped helpers, members never see who booked a slot. RA 10173 [Confirm jurisdiction]. MFA for super_admin (+ owners [Confirm]).

## UI/Theme
Consoles: Supabase Studio-style (icon rail, contextual sidebar, ⌘K, dense tables), light/dark/system toggle. Member booking follows ![[court-booking-reference.png|250]] — see [[court-booking]].

## Conventions
Conventional Commits; branches `feat/<feature>-<short>`; migrations only; regenerate types after each migration.
**Bryan pushes and opens every PR. Claude commits locally only and hands over PR text.**

## Features (status)
All planned — see [[roadmap]].

## Decisions (short)
- [[decisions#ADR-001]] Single multi-tenant deployment with org_id everywhere.
- [[decisions#ADR-002]] DB exclusion constraint prevents double-booking.
- [[decisions#ADR-003]] Bryan owns push/PR on every build.

## Known Issues
See [[issues]]. None yet.

## Next Steps
1. Answer open [Confirm] items (listed in [[issues]] as ISS-001…).
2. Create repo and scaffold → [[platform-foundation]].

## My Preferences & Corrections
- Bryan pushes and creates the PR on each build.
- Premium, mobile-first, accessible UI; subtle transform/opacity animations; respect reduced motion.
