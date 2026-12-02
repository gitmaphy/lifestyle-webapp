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
React 18.3 + TS 5.9 (strict), Vite 8, React Router 7, Tailwind v4 + shadcn/ui, TanStack Query, RHF + Zod 4, Supabase (Postgres, Auth, RLS, Storage, Edge Functions, pg_cron, Realtime), Vercel. Versions pinned exactly ([[decisions#ADR-006]]). Local Supabase on ports 573xx (API 57321, DB 57322) via `npm run db:start`. Quality gate: `npm run pre-push-gatekeeper` (9 checks, no skips).

## Tenancy & Roles
One deployment + one Supabase project (plus staging). `org_id` on every tenant table and RLS policy from migration 1. Platform role `super_admin`; company roles owner/admin/staff/coach/member [Confirm].
**ADR-005:** only super admin adds users to a company (no self-signup, no owner invites; Auth signups disabled); `organizations.max_users` enforced by a DB trigger; super admin enables features per company via `org_features`, disabled = hidden in UI + blocked by RLS, never deleted. Open details: [[issues#ISS-009]].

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
[[platform-foundation]] in progress (session 001 done). Everything else planned. Build order: [[session-plan]].

## Decisions (short)
- [[decisions#ADR-001]] Single multi-tenant deployment with org_id everywhere.
- [[decisions#ADR-002]] DB exclusion constraint prevents double-booking.
- [[decisions#ADR-003]] Bryan owns push/PR on every build.
- [[decisions#ADR-004]] Studio-style consoles, light/dark tokens.
- [[decisions#ADR-005]] Super admin controls company users, user limits, enabled features.
- [[decisions#ADR-006]] Toolchain pinned for React 18; local ports 573xx.

## Known Issues
See [[issues]]. Open questions ISS-001…009; ISS-010 hosted projects not created; ISS-011 React 19 upgrade later.

## Next Steps
1. Bryan pushes `feat/platform-foundation-scaffold` and opens the PR.
2. Answer [[issues#ISS-009]] (or accept defaults), then run [[session-002-tenancy-core-schema]].
3. Answer the other open [Confirm] items in [[issues]].

## My Preferences & Corrections
- Bryan pushes and creates the PR on each build.
- Premium, mobile-first, accessible UI; subtle transform/opacity animations; respect reduced motion.
- 2026-12-03: only the super admin adds company users, sets each company's max users, and chooses each company's features (ADR-005).
