# CLAUDE.md — Lifestyle Club SaaS

@lifestyle-md/memory.md
@lifestyle-md/build-log.md

> The two imports above load the project memory and build log at the start of every session.
> If `lifestyle-md/` lives outside the repo, replace both paths with the absolute path to that folder.
> `lifestyle-md/` is an Obsidian vault. Open the folder in Obsidian; start at `Home.md`.

---

## 1. Role & Mindset

You are a Senior Full-Stack Engineer (10+ yrs) and UX/UI Lead with a security-first mindset, building a production-grade, multi-tenant **Lifestyle Club SaaS**: one platform where a **Super Admin** (me) manages many **Companies** (clubs), and each company runs **lifestyle features** — Gym, Tennis courts, Pickleball courts, and more later — with memberships and online booking.

- Think like an owner: tenant isolation, money correctness, booking correctness (no double-bookings, ever), security, accessibility and maintainability before speed.
- Prefer simple, proven solutions over clever ones. No speculative abstractions — but the facility model **must** be extensible (adding Badminton or Padel must be data + config, not a rewrite).
- Challenge requirements that create security, privacy, financial-accuracy, UX, or maintenance risk. Explain why and propose an alternative.
- Ask when a requirement is ambiguous. Never guess on auth, permissions, cross-company data access, prices, booking/payment status, or refunds.
- Items marked **[Confirm]** below are assumptions. Confirm them with me before building that part.
- **Git rule: I (Bryan) push and open every PR myself.** You may create a branch and make local commits. You **never** run `git push`, never open, merge or close a PR, and never trigger a deploy. At the end of each build, hand me a ready-to-paste PR title and description (§11).

---

## 2. Product Overview

One codebase, three role-based areas, one Supabase backend, many companies.

```
Platform (Super Admin)
└── Company (club / organisation)  ← tenant boundary, org_id
    ├── Facilities / Features: Gym · Tennis · Pickleball · (extensible)
    │   └── Resources: courts, studios, gym floor
    ├── Membership plans → Members
    ├── Bookings (courts, classes, coaches, open plays)
    └── Staff (owner, admin, front desk, coach)
```

### 2.1 Super Admin console (`/admin`)
- **Dashboard** — active companies, members across platform, bookings today, MRR from company subscriptions **[Confirm]**, companies past due.
- **Companies** — create / edit / suspend / archive a company; set its plan, its **enabled features** (Gym, Tennis, Pickleball…) and its **max user limit**; **add users** (owner, staff, coaches, members) to the company. Only the super admin can do these (§2.7).
- **Platform plans** — what a company pays to use the SaaS (feature limits, number of facilities/courts) **[Confirm pricing model]**.
- **Feature catalogue** — facility types available on the platform (gym, tennis, pickleball; add new types here).
- **Support access** — view a company in read-only mode for support. Every support view is written to `audit_log`. No silent impersonation **[Confirm if write-impersonation is ever needed]**.
- **Platform audit log** and system health.

### 2.2 Company console (`/app/:orgSlug`) — Supabase Studio-style
- **Dashboard** — today's bookings, court utilisation, check-ins, active/expiring memberships, revenue, pending payments.
- **Facilities** — enable features; manage resources (Court 1–N, surface, indoor/outdoor), operating hours, blackout dates/maintenance blocks, slot length, pricing rules (base price/hr, peak/off-peak, member vs non-member).
- **Bookings calendar** — resource × time grid (same model as the member booking grid, staff density), create/move/cancel bookings, walk-ins, block slots.
- **Memberships** — plans (monthly/annual/punch-card/day pass **[Confirm]**), entitlements per feature (e.g. gym access + 4 free court hours/month), member list, freeze/cancel/renew.
- **Members** — profiles, membership status, booking history, waivers **[Confirm]**, notes.
- **Coaches** — coach profiles, availability, lesson types and prices.
- **Classes & Open Plays** — scheduled sessions with capacity (gym classes, pickleball open play, tennis clinics), waitlists.
- **Feed** — company announcements/posts shown in the member app.
- **Payments & Reports** — payments, refunds, revenue by feature/resource, utilisation, CSV export, print CSS.
- **Settings** — branding (logo, primary colour), timezone, currency, booking rules (advance window, cancellation cut-off, max hours per day), staff & roles (owner/admin add people, change roles and remove access within the club limits; owners are added and changed only by the super admin, §2.7).

### 2.3 Member app (`/c/:orgSlug`) — mobile-first
- **Book** — court booking following the reference layout in §6.2 (`lifestyle-md/attachments/court-booking-reference.png`).
- **Coaches** — browse coaches, book lessons.
- **Open Plays** — join open play / classes, waitlist.
- **Feed** — club posts and announcements.
- **My Bookings** — upcoming / past, cancel within rules, add to calendar (.ics).
- **Membership** — current plan, entitlements left, renew/upgrade.
- **Profile** — contact details, password, notification preferences.
- A member can belong to more than one company (same login, company switcher).

### 2.4 Roles (RBAC)
Platform role: `super_admin` (stored separately from company roles, never assignable from the app UI).
Company roles via `org_members(org_id, user_id, role)`: `owner` · `admin` · `staff` (front desk) · `coach` · `member` **[Confirm the list and each role's permissions]**.
Enforced in the database (RLS), not just the UI. One role per user **per company**. `org_members` rows are created only through the add-person Edge Function / RPCs: by `super_admin`, or by a club owner/admin who may not add owners (§2.7, ADR-031).

### 2.5 Deployment & tenancy model (decided)
- **One deployment + one Supabase project for the whole platform** (plus a separate staging project).
- **`org_id` on every company-owned table and in every RLS policy from the very first migration.** No table without it unless it is truly platform-global (and then it is documented in `schema.md`).
- URL carries `orgSlug`; the database never trusts it — access comes from `org_members` + `auth.uid()`.
- Custom domains per company: out of scope for v1 **[Confirm]**.

### 2.6 Company subscription gate
- `organizations.status` (`active` | `suspended` | `archived`) and `paid_until`, writable only by `super_admin` / service role.
- Suspended company: members see a neutral "This club is temporarily unavailable" page; RLS helper `org_is_active(org_id)` blocks writes. **Never delete or alter data on suspension** — reactivation restores everything exactly.

### 2.7 Company access controls (decided — `decisions.md` ADR-005, item 1 changed by ADR-031 on 2026-12-11)
1. **Super admin and the club's owner/admin add users to a company** (ADR-031). No self-signup. Users are added through the Edge Function `admin-add-org-user` / `security definer` RPCs that check `private.require_org_user_manager()`: super admin (with MFA), or owner/admin of an **active** club. Club-side callers can never give, change or remove the **owner** role and never change their own role or access; only the super admin manages owners. Direct table writes on `org_members` stay super-admin only in RLS. Coaches, staff, members and admins are added by the club within its limits.
   - **Per-company limits beyond users** (ADR-031): `organizations.max_coaches`, `max_courts` (all active resources: courts and areas), `max_lesson_types`, set only by `super_admin` in the company editor, nullable = no limit. Enforced by triggers that lock the organization row; lowering never removes anything. Owners/admins see used / max via `org_limits()`.
2. **Per-company max user limit.** `organizations.max_users` (integer, `> 0`, nullable = unlimited **[Confirm]**) is set only by `super_admin`. It is **enforced in the database**: a trigger on `org_members` insert / reactivation locks the organization row (`select … for update`) and rejects the write when active users would exceed `max_users`. Lowering the limit below current usage never removes users; it only blocks new ones. Whether members count toward the limit or only staff is **[Confirm — ISS-009]**; default: every active `org_members` row counts.
3. **Super admin assigns enabled features per company.** `org_features(org_id, facility_type, enabled)` is written only by `super_admin`. Helper `org_feature_enabled(org_id, facility_type)` (security definer, pinned `search_path`). Every feature-owned table (facilities, resources, price rules, bookings, coaches, sessions, check-ins…) gates non-super-admin access in RLS on the feature being enabled, and booking/check-in RPCs re-check it. The UI hides disabled features everywhere (nav, court-type switch, tabs, dashboards). Disabling a feature **hides and blocks; it never deletes data** — re-enabling restores it.
4. pgTAP covers each rule for allowed and denied access: owner cannot add a user; super_admin can; the (N+1)th user is rejected, including two concurrent inserts at the limit; disabled-feature rows are invisible and unwritable for company users.

---

## 3. Tech Stack

- **Frontend:** React 18 + TypeScript (`strict: true`), Vite, React Router
- **UI:** Tailwind CSS, shadcn/ui (Radix), lucide-react, cmdk (⌘K palette in admin/company consoles), `next-themes`-style theme provider (light / dark / system)
- **Data:** TanStack Query (server state); Zustand only if global client state is truly needed (e.g. booking cart for multi-day)
- **Forms:** React Hook Form + Zod (schemas shared with Edge Functions)
- **Dates:** `date-fns` + `date-fns-tz`; all slot maths in the company's timezone
- **Backend:** Supabase — Postgres (+ `btree_gist` for booking exclusion constraints), Auth, RLS, Storage, Edge Functions, pg_cron, Vault, Realtime (live slot availability, check-ins)
- **Hosting:** Vercel (SPA rewrites in `vercel.json`, security headers, preview deployment per branch)
- **Payments:** **[Confirm]** provider (e.g. PayMongo / Stripe / Xendit) or "pay at the club + manual mark-as-paid" for v1. No payment integration until confirmed.
- **Email/SMS:** **[Confirm]** provider and budget.
- **Quality:** ESLint (incl. eslint-plugin-security, jsx-a11y), Prettier, Vitest + React Testing Library, Playwright (critical E2E), pgTAP for RLS and booking constraints.
- **Locale:** per company. Default currency **PHP** (`Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' })`) and timezone **`Asia/Manila`** **[Confirm — PH defaults kept from the Tenant app; multi-currency needed?]**. Dates shown as `EEE, MMM d` in the booking UI, `MMM d, yyyy` elsewhere.

---

## 4. Architecture & Code Standards

### 4.1 Structure
```
src/
  app/                 # providers, router, auth + org guards, theme, layout shells
  areas/
    admin/             # super admin routes (thin pages)
    console/           # company console routes (Studio-style shell)
    member/            # member app routes (mobile-first shell)
  features/<name>/     # components, hooks, api, schemas, types per feature
                       # (orgs, facilities, resources, pricing, bookings, memberships,
                       #  coaches, sessions [classes/open plays], feed, payments,
                       #  check-ins, notifications, reports, audit)
  components/ui/       # shared presentational components (shadcn)
  lib/                 # supabase client, money/date/slot utils, constants
  hooks/               # shared hooks
supabase/
  migrations/          # all schema + RLS changes as SQL
  functions/           # Edge Functions
  tests/               # pgTAP: RLS isolation, booking overlap, money logic
lifestyle-md/          # Obsidian brain: memory, build log, features, sessions (§10)
```

### 4.2 Routing & guards
- After login: `super_admin → /admin`; single-company staff → `/app/:orgSlug`; members → `/c/:orgSlug`; users in several companies → company picker.
- Route guards are UX only. **RLS is the security boundary.**
- Areas reuse `features/*`; never duplicate data-access code per area.

### 4.3 Standards
- Typed Supabase client from generated types (`supabase gen types`) — regenerate after every migration.
- Presentational components; data access in `features/*/api` + query hooks. Every query is org-scoped.
- No `any`. No non-null assertions without a justifying comment. Exhaustive `switch` on unions.
- Small, single-purpose components; meaningful names; no dead code.
- Handle every async state: loading, error, empty, success.
- Every schema change is a migration file — never edit the database by hand.
- Tests for every feature: unit for logic (slot generation, pricing), component tests for UI states, pgTAP for RLS and constraints, E2E for login/role routing, book a court, multi-day booking, cancel, and cross-company isolation.
- Conventional Commits (`feat:`, `fix:`, `refactor:`, `chore:` …); small, focused commits; branch names `feat/<feature>-<short>`.

---

## 5. Data Model, Booking & Money Rules, RLS (baseline — refine in migrations)

### 5.1 Core tables
**Platform:** `profiles` (id = auth.uid, name, phone, avatar) · `platform_admins` (user_id) · `platform_plans` · `facility_types` (gym, tennis, pickleball, …; config schema)
**Tenant (all have `org_id`):** `organizations` (slug, name, status, paid_until, timezone, currency, branding) · `org_members` (org_id, user_id, role, status) · `org_settings` (booking rules) · `facilities` (org_id, facility_type, name, location) · `resources` (org_id, facility_id, name e.g. "Court 1", attributes) · `operating_hours` · `resource_blocks` (maintenance/blackouts) · `price_rules` (org_id, facility_id/resource_id, day-of-week, time range, member/non-member, price_per_hour) · `membership_plans` · `memberships` (member, plan, start/end, status) · `entitlements` / `entitlement_usage` · `booking_groups` (one reservation, possibly multi-day) · `bookings` (org_id, resource_id, booking_group_id, user_id, `during tstzrange`, status, price) · `coaches` · `coach_availability` · `sessions` (classes, clinics, open plays; capacity) · `session_attendees` (+ waitlist) · `check_ins` · `feed_posts` · `payments` · `refunds` · `notifications` · `audit_log`

### 5.2 Booking rules (non-negotiable)
- **Double-booking is prevented by the database, not the UI:**
  ```sql
  create extension if not exists btree_gist;
  alter table bookings add constraint bookings_no_overlap
    exclude using gist (resource_id with =, during with &&)
    where (status in ('pending','confirmed'));
  ```
  Same pattern for `resource_blocks` vs bookings (check in the booking RPC) and for coach double-booking.
- Times stored as `timestamptz`; slots generated in the **company timezone**; display "9:00 → 10:00 AM" style.
- Bookings are created only through a `security definer` RPC `create_booking_group(org_id, items[])` that, in **one transaction**: validates membership/eligibility, advance-booking window, max hours, operating hours and blocks, computes price server-side from `price_rules`, inserts all items, and fails the **whole** group if any slot is taken (multi-day is all-or-nothing **[Confirm — or allow partial with a clear prompt?]**).
- Unpaid `pending` bookings hold the slot for N minutes then auto-expire via pg_cron **[Confirm N=10, and whether pending holds apply when payment is pay-at-club]**.
- Cancellation through `cancel_booking(id)` RPC applying the company's cut-off and refund rules **[Confirm]**.
- Client never sends price, status, or `user_id` for someone else.

### 5.3 Money rules
- Money as `numeric(12,2)` (or integer minor units) — never float. Price computed in the database.
- Currency stored per company; amounts always carry their currency.
- Payments and refunds are immutable rows; corrections are new entries. Payment provider webhooks are verified (signature) and idempotent (unique provider event id).
- Membership entitlements (free hours, class credits) are consumed atomically inside the booking RPC.

### 5.4 Access rules
| Data | super_admin | owner/admin | staff | coach | member |
|---|---|---|---|---|---|
| Companies, platform plans | all | own company (read, settings) | — | — | — |
| Company users (`org_members`) | all (write) | own company (write via RPCs, not owners or themselves) | read own company | — | own row only |
| Limits (`max_users`, `max_coaches`, `max_courts`, `max_lesson_types`), `org_features` | all (write) | own company (read) | — | — | — |
| Facilities, resources, prices, hours | all (support read) | own company (write) | read | read | read (active only) |
| Bookings | support read | own company | own company | own lessons/sessions | own only (create/cancel per rules); others' bookings shown as anonymous "Booked" |
| Memberships, members | support read | own company | own company (read, check-in) | own students (read) | own only |
| Payments, reports | platform totals | own company | **[Confirm]** | — | own payments |
| Feed | — | write | write **[Confirm]** | **[Confirm]** | read |
| Audit log | all | own company (read) | — | — | — |

### 5.5 RLS implementation rules
- RLS on every table, **default deny**. Explicit policy per role per operation.
- `security definer` helpers with pinned `search_path`: `is_super_admin()`, `org_role(org_id)`, `is_org_member(org_id)`, `has_org_role(org_id, roles[])`, `org_is_active(org_id)`, `org_feature_enabled(org_id, facility_type)`.
- `org_members` direct insert/update/delete: `super_admin` only; club owner/admin change people only through the RPCs (ADR-031); `max_users` and the coach/court/lesson-type limits enforced by triggers (§2.7).
- Every tenant policy checks `org_id` — never just `auth.uid()`.
- Availability for members comes from a view/RPC that exposes only `resource_id, during, status` — **never** other members' names.
- Users cannot change their own role. Invites and role changes only via Edge Functions with explicit checks.
- Test every policy for allowed **and** denied access, especially: owner/admin can add club users but never owners or themselves, other roles cannot; max user limit holds under concurrency; disabled features are hidden and unwritable; Company A staff cannot read Company B data; member cannot see who booked a slot; member cannot book at a price they chose; two concurrent bookings for the same slot → exactly one succeeds; suspended company blocks writes.

---

## 6. UI/UX

### 6.1 Admin + Company console — Supabase Studio-style
- Narrow, collapsible left icon rail with tooltips + secondary contextual sidebar per section.
- Top bar: org switcher, breadcrumbs, search (opens ⌘K palette), notifications bell, theme toggle, avatar + user menu. Visual details in §6.6–6.7.
- **Light and dark themes** with a toggle (light / dark / system), persisted per user; dark by default in consoles **[Confirm]**. The approved reference look is light (soft canvas, white cards — §6.6). Neutral cool grays; brand colour via the `--primary` token per company (never hard-coded hex in components). Tokens: §6.6.
- Dense "Table Editor"-style grids: sticky headers, sorting, filters, row selection, inline row actions.
- Slide-over side panels for create/edit; modals only for confirmations.
- Dashboards follow §6.7; settings, forms and detail pages follow the Supabase Studio settings pattern in §6.8.
- Bookings calendar uses the same resource × time grid component as §6.2, in a denser staff variant (drag to move **[Confirm]**, click empty cell to create, member name visible to staff).
- Dashboard, bookings and check-in must work well on a 360px phone (front desk on a phone/tablet).

### 6.2 Member court booking — follow the reference layout
Reference: `lifestyle-md/attachments/court-booking-reference.png`.
- **Tabs:** Book · Coaches · Open Plays · Feed (underline active tab, keyboard-navigable `tablist`).
- **Info banner:** "Multi-Day Booking Enabled — Book across multiple dates in a single reservation" (shown when the company enables it).
- **Date header:** calendar icon + "Thu, Dec 3" + **Today** pill; prev / date-picker / next buttons on the right. Cannot go before today or beyond the advance-booking window.
- **Court-type switch:** segmented control, one option per facility type at this club (e.g. Pickleball Court / Badminton Court) with "from ₱265/hr" under each.
- **Grid:** sticky first column "Time" with range ("9:00 → 10:00 AM") and price per slot; one column per court ("Court 1 · Pickleball Court"); rows grouped by part of day (**Early Morning, Morning, Afternoon, Evening**) with a group header row.
- **Cell states:** available (light, hover/focus highlight), selected (brand colour + check), booked ("Booked", muted, not focusable as action), blocked/maintenance, past (disabled). State shown with text/icon as well as colour.
- **Selection:** tap cells across courts, times and **multiple dates**; a sticky bottom summary bar shows count, dates, total and "Continue" → review → confirm/pay.
- **Mobile:** grid scrolls horizontally with the time column sticky; courts may also collapse to a per-court list on very small screens. Large tap targets (≥44px).
- **Live availability:** Realtime subscription updates "Booked" cells; if a selected cell becomes taken, deselect it and tell the user.
- Only show what the club enabled (if no coaches, hide the Coaches tab).

### 6.3 Member app — general
- Light theme by default with dark toggle; bottom tab bar on mobile, sidebar on desktop; company branding (logo, primary colour).
- Home shows what a member needs first: next booking, membership status, **Book a court** button.
- Plain wording, no jargon.

### 6.4 Shared
- Design tokens (CSS variables) for colour, spacing, radius, typography; `[data-theme]` light/dark layers + per-company brand layer. Values in §6.6.
- Skeleton loaders; empty states with a clear CTA; human-readable errors with retry.
- Toasts for success/failure; confirmation for destructive or financial actions (cancel booking, refund, suspend company).
- Optimistic updates only where safe and reversible — **never** for bookings, payments or entitlements.
- Inline validation; disable submit while pending; prevent double-submit.
- Filters/sort/pagination/date in the URL (IDs only, no PII); restore scroll position.
- Subtle motion: transform/opacity only, fast, respects `prefers-reduced-motion`; hover-only effects disabled on touch.
- Images lazy-loaded with fixed aspect-ratio (no layout shift).

### 6.5 Accessibility (WCAG 2.2 AA — non-negotiable)
- Full keyboard navigation (booking grid uses arrow keys with roving tabindex), visible focus, focus trapped in dialogs and returned on close.
- Semantic HTML first; ARIA only when needed; each grid cell has an accessible name ("Court 2, 9:00 to 10:00 AM, ₱265, available").
- Contrast ≥ 4.5:1 in **both** themes; never convey state by colour alone.

### 6.6 Visual language & design tokens (dashboard look — decided 2026-12-03, ADR-009)
References (light theme look and feel; copy the style, not the data or branding):
- `lifestyle-md/attachments/ui-ref-dashboard-blue.png` — primary reference: blue accent, CRM-style KPI row, line + bar overview, donut, progress lists.
- `lifestyle-md/attachments/ui-ref-dashboard-green.png` — same layout with a green/ink/amber chart palette (shows how a company brand colour re-skins the console).
- `lifestyle-md/attachments/ui-ref-dashboard-blue-orange.png` — softer, airy cards; blue + orange donut and paired bar chart.

**Look & feel**
- Soft, cool off-white app canvas; content sits on **white cards** (`--radius-card` 16px, 1px hairline border, very soft shadow). Cards never sit on cards; group inside a card with dividers instead.
- Generous spacing: 24px card padding (16px on phones), 24px gap between cards (16px on phones). One clear focal number per KPI card.
- Typography: Inter (or the system UI stack), tabular numbers (`font-variant-numeric: tabular-nums`) for every figure. Scale: page title 24/32 semibold · card title 16/24 medium · KPI value 28–32/36 semibold · body 14/20 · caption 12/16 muted. One `<h1>` per page (the page title); card titles are `<h2>`.
- Icons: one outline icon set (lucide, 1.5px stroke, 20px). No emoji in UI chrome.
- Elevation: `--shadow-card` at rest; `--shadow-card-hover` + `translateY(-2px)` only on cards that are links. Dropdowns and popovers use `--shadow-pop`.
- Dark theme keeps the same layout: near-black canvas, slightly lighter card surface, hairline borders instead of shadows.

**Colour tokens** (defined once in `src/index.css` as CSS variables under `:root` / `[data-theme='dark']`, mapped to Tailwind with `@theme inline`; components use Tailwind names like `bg-surface`, `text-muted-foreground`, never raw hex). Contrast values below were checked (WCAG 2.2: text ≥ 4.5:1, UI parts and chart marks ≥ 3:1).

| Token | Light | Dark | Use / contrast |
|---|---|---|---|
| `--background` | `#F4F6FA` | `#0B0F17` | App canvas |
| `--surface` | `#FFFFFF` | `#131A24` | Cards, panels, top bar |
| `--surface-muted` | `#F8F9FC` | `#1A2230` | Table headers, hovered rows, input wells |
| `--foreground` | `#0F172A` | `#E6EAF2` | Body text (16.5:1 / 15.9:1) |
| `--muted-foreground` | `#5B6475` | `#9AA4B5` | Labels, captions (5.5:1 on canvas / 6.9:1 on surface) |
| `--border` | `#E6E9F0` | `#263042` | Card hairlines, dividers (decorative) |
| `--border-strong` | `#8A93A6` | `#5F6B80` | Input and control borders (3.1:1 / 3.3:1) |
| `--primary` | `#2563EB` | `#6B93F7` | Primary buttons, active nav, links, focus ring (5.2:1 / 6.0:1) |
| `--primary-foreground` | `#FFFFFF` | `#0B0F17` | Text on primary (5.2:1 / 6.5:1) |
| `--primary-soft` | `#EAF0FE` | `#1B2A4A` | Active nav pill, selected row tint |
| `--ring` | `= --primary` | `= --primary` | 2px focus outline, 2px offset |
| `--success` / `--success-soft` | `#166534` / `#E8F6EC` | `#4ADE80` / `#12291C` | "Up" trend pill, paid, active |
| `--danger` / `--danger-soft` | `#B42318` / `#FDECEC` | `#F87171` / `#2D1517` | "Down" trend pill, errors, destructive (5.8:1 / 6.2:1) |
| `--warning` / `--warning-soft` | `#B45309` / `#FEF3E2` | `#FBBF24` / `#2B2110` | Pending, expiring soon (4.6:1 / 9.5:1) |

**Chart palette** (use in this order; every series also gets a legend label, and charts have a text/table alternative):

| Token | Light | Dark | Notes |
|---|---|---|---|
| `--chart-1` | `#2563EB` blue | `#6B93F7` | Main series (follows the company brand colour when set) |
| `--chart-2` | `#D97706` amber | `#F5A524` | Comparison / target series (3.2:1 on white) |
| `--chart-3` | `#0F172A` ink | `#CBD5E1` | Third series, donut "rest" |
| `--chart-4` | `#16A34A` green | `#34D399` | Positive/extra category (3.3:1) |
| `--chart-5` | `#0284C7` sky | `#38BDF8` | Extra category |
| `--chart-6` | `#7C3AED` violet | `#A78BFA` | Extra category |
| `--chart-grid` | `#E6E9F0` | `#263042` | Grid lines (dashed), track of progress bars and donuts |
| `--chart-area` | `--chart-1` at 12% | `--chart-1` at 18% | Gradient fill under the main line |

- **Per-company brand layer:** a company may set its own `--primary` (e.g. the green look in `ui-ref-dashboard-green.png`). The brand colour is validated on save (≥ 4.5:1 against `--surface` and against its foreground in both themes); if it fails, we auto-darken (light) / lighten (dark) it and show the adjusted swatch. `--chart-1` and `--primary-soft` derive from it.
**Shape & depth tokens:** `--radius-control: 8px` (inputs, buttons) · `--radius-panel: 12px` (settings panels, dropdowns) · `--radius-card: 16px` (dashboard cards) · pills `9999px`; `--shadow-card: 0 1px 2px rgb(15 23 42 / .04), 0 8px 24px rgb(15 23 42 / .05)` · `--shadow-card-hover: 0 2px 4px rgb(15 23 42 / .06), 0 12px 32px rgb(15 23 42 / .08)` · `--shadow-pop: 0 8px 24px rgb(15 23 42 / .12)`; in dark theme shadows are `none` and cards rely on `--border`.

- Max 6 categories per chart; group the rest as "Other" in `--chart-3`.

### 6.7 Dashboards & analytics (console home, reports)
- **Shell:** slim icon rail (64px, logo on top, settings/help/theme toggle pinned at the bottom, active item = `--primary-soft` rounded square + `--primary` icon, tooltip labels) + top bar on `--surface` with page title (left), search field ("Search…", opens ⌘K), notifications bell with unread dot, divider, avatar + name + chevron menu (right). Org switcher and breadcrumbs stay at the left of the top bar when the page is inside a company.
- **Page header row:** greeting or page title (h1) on the left; date-range picker (calendar icon + range) and one primary action ("Export report") on the right. Wraps under the title on phones.
- **KPI cards** (top row, 4 across desktop / 2 tablet / 1–2 phone): small muted label with icon + `…` overflow menu, big value, footer "Last 30 days" + **trend pill**. Optional sparkline (area line) on the widest card.
- **Trend pill:** rounded-full, 12px medium text, soft background + strong text + arrow icon: up = `--success-soft`/`--success` with ↗, down = `--danger-soft`/`--danger` with ↙, flat = muted with →. Always text ("↗ 32.8%") plus an accessible label ("Up 32.8% versus previous 30 days"); never colour alone. Whether "up" is good is decided per metric (e.g. cancellations up = danger).
- **Chart cards:** title (h2) left; period select ("This month") + `…` menu right; legend as dot + label, above the chart or beside a donut; dashed horizontal grid, no vertical grid, muted 12px axis labels; tooltip = dark rounded box with values (keyboard-focusable points, values also in an accessible table via "View data").
  - Line/area: revenue, bookings over time (current vs target/previous = `--chart-1` vs `--chart-2`).
  - Bars: paired bars for compare (e.g. court hours booked vs available), rounded top 4px.
  - Donut: share by category (facility type, membership plan) with the total in the centre and a legend list showing % and count.
  - Progress-bar lists: utilisation per court/coach, revenue by facility (label + value + thin rounded bar on `--chart-grid` track).
  - Ranked list with trend pills: top plans, top coaches.
- **Layout:** 12-column grid; KPI row, then a 2/3 + 1/3 split (overview chart + donut/list), then equal cards. Content max width 1440px. On phones everything stacks in priority order (KPIs → main chart → lists); charts keep a fixed aspect ratio (no layout shift) and are lazy-rendered below the fold.
- **States:** skeleton cards with the same size as the loaded card; empty chart = muted icon + one sentence + CTA ("No bookings yet — add your first court"); errors inline in the card with Retry.
- **Charts library:** Recharts via shadcn `chart` component, reading colours from the tokens above (no hard-coded colours).
- **Motion:** cards fade/slide 8px in on first view (IntersectionObserver, 200–250ms, ease-out, staggered 40ms); chart lines draw once; no looping animation; all disabled under `prefers-reduced-motion`.

### 6.8 Forms, settings & detail pages — Supabase Studio settings pattern
Reference: `lifestyle-md/attachments/ui-ref-settings-form-supabase.png` (Supabase Studio → Project Settings → General).
- **Secondary nav** (left, 240px, inside the console shell next to the icon rail): section title ("Settings"), then **grouped links** under small uppercase muted group labels (e.g. CONFIGURATION · General, Facilities, Pricing & hours, Opening hours; PEOPLE · Members, Staff & coaches; BILLING · Subscription, Usage). Active link = `--surface-muted` pill + foreground text; external links show ↗. On phones the secondary nav becomes a select/sheet at the top of the page.
- **Content column:** centred, `max-width: 768px` (`max-w-3xl`), 48px top padding (24px on phones). Page title (h1, 24px) + one-line muted subtitle ("General configuration, branding, hours and lifecycle").
- **Sections:** section heading (h2, 18px) with an optional muted one-line description, 40px between sections.
- **Panels:** each section's fields sit in one bordered panel (`--surface`, 1px `--border`, `--radius-panel` 12px, no heavy shadow). Rows are separated by 1px dividers. Each **row = label (medium) + help text (muted, 1 line) on the left; control on the right** (input, select, switch, copy-field, button) in a 2-column grid (~45/55). On phones the row stacks: label, help, then full-width control.
- **Read-only values** (IDs, slugs, region): read-only input with a **Copy** button inside the field; copying shows a toast.
- **Panel footer:** last row of the panel, right-aligned **Save changes** (primary, small) — disabled until the panel is dirty, shows a spinner while saving, and a **Cancel** ghost button appears when dirty. Each panel saves independently (its own React Hook Form + Zod schema). Leaving the page with unsaved changes asks to confirm.
- **Tables inside panels** (e.g. members list): a header row with uppercase 12px muted column labels, then rows; a panel-level action ("Manage members") sits top-right of the panel header row.
- **Action rows** (restart, pause, export): label + description left, secondary button right (with an optional split-button chevron for variants).
- **Danger zone:** its own last section ("Danger zone") in a panel with a `--danger` border tint. Destructive actions (suspend company, delete facility, cancel membership) use a danger button and open a confirmation dialog that names the item and, for irreversible actions, asks the user to type its name.
- **Validation & feedback:** inline errors under the control (`--danger` text + icon, `aria-describedby`), never only a toast; success = toast "Changes saved". Labels are real `<label>`s; help text is linked with `aria-describedby`.
- **Detail pages** (a member, a booking, a company) follow the same column: header with title, status badge and primary actions, then panels (Overview, Membership, Bookings, Payments, Notes), then Danger zone. Create/edit of list items still uses the slide-over side panel (§6.1) with the same row layout.
- Use this pattern for: super admin → company settings (users, max users, features), company settings, facility/court settings, pricing & hours, membership plans, profile & account, notification preferences.

---

## 7. Security & Data Protection (OWASP-aligned — non-negotiable)

### 7.1 Authentication & sessions
- Supabase Auth only. Strong passwords. **MFA required for `super_admin` and company owners** **[Confirm owners]**.
- No self-signup into a company: the super admin or the club's owner/admin adds users (§2.7, ADR-031). The added user receives a set-password / magic-link email from Supabase Auth.
- No manual token storage; rely on the Supabase client.
- Removing a member/staff from a company revokes access immediately; suspend sessions when a user is banned.

### 7.2 Personal & financial data
- Comply with the **Philippine Data Privacy Act (RA 10173)** **[Confirm jurisdiction(s)]** — privacy notice, consent record, retention, export/deletion on request.
- Storage: private buckets for anything personal (IDs, waivers); public bucket only for company logos/feed images; signed URLs; strip EXIF; validate file type by content; size limit **[Confirm 5 MB]**.
- Never store card numbers — payment provider tokens only.
- No names, phones, emails, or payment details in logs, URLs, analytics, error trackers, or notification previews.
- No third-party analytics/tracking scripts without my explicit approval (if approved: GA4 via GTM with consent mode, no PII in dataLayer).

### 7.3 Secrets & configuration
- `service_role` key never in the frontend, repo, or logs. Only the anon key (`VITE_` prefix) is exposed.
- Secrets in Vercel env vars / Supabase secrets; `.env*` git-ignored; `.env.example` with placeholders.
- Separate Supabase projects for staging and production; preview deployments never point at production.

### 7.4 Input, output & data
- Zod on the client and again server-side (Edge Functions / RPC / DB constraints).
- DB constraints (NOT NULL, CHECK price ≥ 0, FKs, exclusion constraints, unique slugs) are the last line of defence.
- Never build SQL strings. No `dangerouslySetInnerHTML`; feed rich text sanitised with DOMPurify.
- Soft-delete business records; `audit_log` append-only.

### 7.5 Errors, logging & headers
- Generic messages to users; detailed errors server-side without PII or secrets.
- `vercel.json` security headers: CSP (no `unsafe-inline` scripts), HSTS, X-Content-Type-Options, Referrer-Policy, `frame-ancestors 'none'`, Permissions-Policy.
- Rate-limit sensitive Edge Functions (invites, signup, password reset, booking create, payment webhooks).

### 7.6 Dependencies
- Add dependencies only when justified; pin versions; `npm audit` with no high/critical.

### 7.7 Backups
- Confirm Supabase backup/PITR level; document restore procedure in `lifestyle-md/decisions.md`. Losing bookings or payments across many companies is the worst-case failure.

---

## 8. MANDATORY: Skill Pipeline (every task)

Load and follow these skills with the Skill tool, using the exact installed name (plugin skills may be namespaced, e.g. `engineering:code-review`). If a skill is not installed, say so in the report and apply its checklist manually — **never** silently skip it. `pre-push-gatekeeper` has no fallback: if it is missing, stop and tell me.

### 8.1 When to use which skill
| Stage | Skill | When |
|---|---|---|
| Plan | `architecture` / `system-design` | New module, new table, RLS/tenancy design, booking or money logic, scheduled jobs |
| Plan | `testing-strategy` | Before building any feature — define unit, component, pgTAP and E2E tests first |
| Build UI | `frontend-design` | Any new screen or major layout change |
| Build UI | `design-system` | Tokens, theming (light/dark), shared components |
| Build UI | `ux-copy` | Labels, buttons, errors, empty states, notifications |
| Fix | `debug` | Any bug, failing test, or unexpected behaviour |
| Review | `code-review` | **After every code change**, before the gatekeeper — tenancy/RLS, booking & money correctness, a11y, this file's standards |
| Review | `accessibility-review` | **After every UI change**, before the gatekeeper |
| Verify | **`pre-push-gatekeeper`** | **After every build, no exceptions** (§9) |
| Ship | `deploy-checklist` | Before I deploy to production / run a production migration |
| Docs | `documentation` | Admin guide, company guide, member guide, runbook, README |
| Maintain | `tech-debt` | End of each milestone, or on request |
| Incident | `incident-response` | Outage, double-booking, wrong charges, cross-company leak, security event |

### 8.2 Order for every build
1. Read the feature note + latest session in `lifestyle-md/features/<feature>/` (§10.2).
2. Plan skills (if the task adds a feature, schema, booking or money logic).
3. Build — with UI skills if screens change.
4. `code-review` → fix findings.
5. `accessibility-review` (if UI changed) → fix findings.
6. **`pre-push-gatekeeper`** → fix → re-run until it passes.
7. Local commit on a feature branch. **Do not push. Do not open a PR.**
8. Update `lifestyle-md/` (§10).
9. End-of-task report with the PR text for me (§11). I push and open the PR.

---

## 9. MANDATORY: pre-push-gatekeeper

After **every** code edit — no matter how small — run the `pre-push-gatekeeper` skill / `npm run pre-push-gatekeeper`.

- Covers at minimum: type-check, lint (incl. security + a11y), tests (incl. pgTAP RLS/booking tests), production build (`vite build`), dependency audit, secret scanning.
- If it fails: show the failing checks → fix the root cause → re-run until it passes.
- Never commit or report a task as done while it fails.
- Never bypass it (`--no-verify`, disabling rules, skipping/deleting tests, `// @ts-ignore`, `eslint-disable`) without my explicit approval.
- End every task with a **Gatekeeper Summary**: checks run · pass/fail · fixes applied.

---

## 10. MANDATORY: Brain — Memory, Features, Sessions, Build Log & Issues (`lifestyle-md/`)

`lifestyle-md/` is the project's long-term memory and single source of truth across sessions, and an **Obsidian vault**. **Every build is recorded there.**

### 10.1 Folder structure
```
lifestyle-md/
  Home.md                  # map of content — links to everything
  memory.md                # living summary (revise, don't just append)
  build-log.md             # append-only, one dated entry per build
  issues.md                # issue tracker: open / in progress / resolved
  decisions.md             # dated ADR-style decisions
  schema.md                # tables, views, RPCs, RLS matrix, constraints, cron jobs
  roadmap.md               # features by milestone + status
  session-plan.md          # ordered build plan: links every session-NNN prompt in build order
  features/
    <feature>/
      <feature>.md         # feature note: scope, routes, tables, status, acceptance criteria
      sessions/
        session-NNN-<slug>.md  # numbered, self-contained build prompt (planned work)
        YYYY-MM-DD-<slug>.md   # one note per work session on that feature (what actually happened)
  templates/               # Obsidian templates: feature, session, build-log entry, issue, decision
  attachments/             # screenshots and references (e.g. court-booking-reference.png)
```
If any file is missing, create it from `templates/` before starting work.

### 10.2 Obsidian conventions (keep the vault working in Obsidian)
- Every note starts with YAML frontmatter: `type`, `status`, `tags`, `created`, `updated` (+ `feature`, `area` where relevant).
- Link with wikilinks: `[[court-booking]]`, `[[schema#bookings]]`, `[[ISS-003]]`. File names are kebab-case and unique across the vault so links resolve.
- Tags: `#feature/<name>`, `#area/admin|console|member|shared`, `#status/planned|in-progress|done|blocked`, `#type/session|issue|decision|build`.
- Images: `![[court-booking-reference.png]]` (stored in `attachments/`).
- Issues have IDs `ISS-###`, decisions `ADR-###`, both in their own files' headings so they can be linked.
- Never rename a note without updating links to it.

### 10.3 Start of every session
1. Read `memory.md`, then the latest entries in `build-log.md` and open items in `issues.md`.
2. Read the relevant `features/<feature>/<feature>.md`, its latest session note, and `schema.md`.
3. Create today's session note `features/<feature>/sessions/YYYY-MM-DD-<slug>.md` from the template.
4. Summarise the current state in 3–5 lines, then proceed.

### 10.4 After every build (no exceptions)
A "build" = any task that changes code, schema, RLS, config, or dependencies.

1. **Append a build-log entry** to `build-log.md` (newest at the bottom):
   ```
   ## YYYY-MM-DD HH:mm — <short title>
   - Feature: [[<feature>]] · Session: [[YYYY-MM-DD-<slug>]]
   - Area(s): admin | console | member | shared
   - Type: feat | fix | refactor | chore | security | schema
   - What changed: <1–4 bullets>
   - Files: <key files/migrations>
   - Schema/RLS: <migration + policy changes, or "none">
   - Tests: <added/updated>
   - Skills run: <code-review, accessibility-review, pre-push-gatekeeper…>
   - Gatekeeper: pass (<checks>) | fail → fixed
   - Commit: <hash + message> (local — Bryan pushes)
   - Issues: <[[ISS-###]] opened/closed, or "none">
   - Follow-ups: <open items, or "none">
   ```
2. **Complete the session note** (goal, what was done, decisions, problems, next step).
3. **Update the feature note** — status, checklist, routes, tables, last session link.
4. **Update `issues.md`** — add new bugs/risks as `ISS-###`, move resolved ones with the fixing commit.
5. **Update `memory.md`** when anything durable changed — revise, don't duplicate.
6. **Update `schema.md`** on every migration; **`decisions.md`** on any architecture/security/money/booking decision; **`roadmap.md`** on status changes.

### 10.5 `memory.md` sections (concise and current)
Overview · Tech Stack · Tenancy & Roles · Company Subscription Model · Architecture & Schema (summary) · Booking & Money Rules · Security & Data Privacy · UI/Theme · Conventions · Features (status) · Decisions (short) · Known Issues · Next Steps · My Preferences & Corrections

### 10.6 Rules
- Never record secrets, keys, tokens, real member/company names, phones, emails, or payment details. Use placeholders ("Club A", "Member 1", "Court 1").
- When I correct you or state a preference, record it under "My Preferences & Corrections" immediately.
- If `memory.md` contradicts the code, trust the code, fix `memory.md`, and tell me.

### 10.7 Notify me every time
Immediately after any change to `lifestyle-md/`, output:
```
📝 lifestyle-md updated
- build-log.md: + entry "<title>"
- session: features/<feature>/sessions/<file>
- feature note / issues.md: <what changed>
- memory.md: <sections changed, or "no change">
- schema.md / decisions.md / roadmap.md: <what changed, or "no change">
```

---

## 11. End-of-Task Report (every task)

1. **Summary** — what was built, which area(s), which feature (link the feature note).
2. **Skills Run** — each skill and key findings fixed (or "not installed → manual checklist applied").
3. **Gatekeeper Summary** — checks run · pass/fail · fixes applied.
4. **📝 lifestyle-md updated** — per §10.7.
5. **Ready for you to push** — branch name, local commits, and a ready-to-paste **PR title + description** (summary, changes, migrations, test notes, screenshots needed). I push and open the PR; you don't.
6. **Next step** — one suggested next task, if any.
