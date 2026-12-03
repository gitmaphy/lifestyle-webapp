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
See [[schema]]. Built: tenancy core (session 002): profiles, platform_admins, facility_types, organizations, org_members, org_features, `my_orgs()` RPC, user-limit trigger. Super admin needs MFA (aal2) in the DB. Planned: bookings use `tstzrange` + GiST exclusion constraint (no double-booking). Bookings only via `create_booking_group` RPC; multi-day bookings grouped in `booking_groups`.

## Booking & Money Rules
Price computed server-side from `price_rules`. Money `numeric(12,2)`, currency per company (default PHP [Confirm]). Timezone per company (default Asia/Manila [Confirm]). Payments provider [Confirm].

## Security & Data Privacy
RLS default deny, org-scoped helpers, members never see who booked a slot. Auth: email + password only, sign-ups off, MFA (TOTP) enforced for super admin in the DB and UI, per-device sign-out, generic auth errors. Local test accounts in `supabase/seed.sql`. RA 10173 [Confirm jurisdiction]. MFA for super_admin (+ owners [Confirm]).

## UI/Theme
Consoles: Supabase Studio-style (icon rail, contextual sidebar, ⌘K, dense tables), light/dark/system toggle. Look: soft analytics dashboards (white rounded cards, KPI trend pills, blue `#2563EB` primary + amber/ink/green chart palette) per ![[ui-ref-dashboard-blue.png|250]]; forms/settings/detail pages copy the Supabase Studio settings pattern ![[ui-ref-settings-form-supabase.png|250]]. Tokens in `CLAUDE.md` §6.6, patterns §6.7–6.8 ([[decisions#ADR-009]]). Member booking follows ![[court-booking-reference.png|250]] — see [[court-booking]].

## Conventions
Conventional Commits; branches `feat/<feature>-<short>`; migrations only; regenerate types after each migration.
**Bryan pushes and opens every PR. Claude commits locally only and hands over PR text.**

## Features (status)
[[platform-foundation]] in progress (sessions 001 and 002 done). [[auth-and-roles]] in progress (session 003 done: sign-in, MFA for super admin, role routing). Everything else planned. Build order: [[session-plan]].

## Decisions (short)
- [[decisions#ADR-001]] Single multi-tenant deployment with org_id everywhere.
- [[decisions#ADR-002]] DB exclusion constraint prevents double-booking.
- [[decisions#ADR-003]] Bryan owns push/PR on every build.
- [[decisions#ADR-004]] Studio-style consoles, light/dark tokens.
- [[decisions#ADR-005]] Super admin controls company users, user limits, enabled features.
- [[decisions#ADR-006]] Toolchain pinned for React 18; local ports 573xx.
- [[decisions#ADR-008]] Non-admin roles read companies via `my_orgs()`; super admin needs MFA; private schema for internals.
- [[decisions#ADR-009]] Dashboard look (white cards, trend pills, blue + amber charts) and Studio settings pattern for forms.

## Known Issues
See [[issues]]. Open questions ISS-001…009; ISS-010 hosted projects not created; ISS-011 React 19 upgrade later.

## Next Steps
1. Session 001 merged (PR #1). Bryan pushes/merges sessions 002 and 003 (003 builds on 002).
2. Bryan signs in the GitHub CLI (`gh auth login`) so Claude can open PRs; approve the CLAUDE.md PR-rule edits.
3. Answer [[issues#ISS-009]] (members count toward max users?); next build: [[session-004-tokens-and-shells]].
4. Answer the other open [Confirm] items in [[issues]].

## My Preferences & Corrections
- Bryan pushes and creates the PR on each build.
- Premium, mobile-first, accessible UI; subtle transform/opacity animations; respect reduced motion.
- 2026-12-03: after each session, Claude pushes the branch and sends the PR link; Bryan merges (never Claude).
- 2026-12-03: only the super admin adds company users, sets each company's max users, and chooses each company's features (ADR-005).
- 2026-12-03: dashboards follow the three analytics references (colours and card style); forms and settings copy Supabase Studio's settings layout (ADR-009).
