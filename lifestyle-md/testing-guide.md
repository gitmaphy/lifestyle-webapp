---
type: runbook
status: active
tags: [type/runbook, area/shared]
created: 2026-12-11
updated: 2026-12-11
---
# Local testing guide (sessions 001–027)
How to run the whole app on your PC and test every feature by role. Everything here is **local test data only**. See also [[deploy-checklist]].

## 1. Run it locally (Windows, PowerShell)
You need Docker Desktop (running), Node 22, Git, and an authenticator app on your phone (Google Authenticator, Microsoft Authenticator or 1Password).

1. Get the code with every feature. `main` stops at session 014, so use the top of the stack:
   `git fetch origin` → `git checkout feat/backups` → `git pull`
2. Install: `npm ci`
3. Start the local database (first time downloads images, ~5 min): `npm run db:start`
4. Load all migrations and the test accounts: `npm run db:reset`
5. Create `.env.local`: copy `.env.example` to `.env.local`, run `npx supabase status`, and paste the **API URL** (`http://127.0.0.1:56421`) and the **anon key**. Never paste the service_role key.
6. Second terminal (needed to add users and for backups): `npm run functions:serve`
7. Third terminal: `npm run dev` → open http://localhost:5173

Useful local addresses:
| What | Address |
|---|---|
| The app | http://localhost:5173 |
| Emails (invites, password reset) | http://127.0.0.1:56424 (Mailpit) |
| Database admin (Supabase Studio) | http://127.0.0.1:56423 |

To start again from clean test data at any time: `npm run db:reset` (you'll set up two-step sign-in again). Don't run `npm run test:e2e` while testing by hand: it creates its own companies and adds the e2e accounts to them.

## 2. Test accounts
All use the **same test-only password**, written on line 4 of `supabase/seed.sql`. They exist only in your local database.

| Email | Role | Where it lands |
|---|---|---|
| `super@example.test` | Super admin (sets up two-step sign-in on first sign-in) | `/admin` |
| `owner-a@example.test` | Owner of Club A (tennis + pickleball on, gym off) | `/app/club-a` |
| `member-a@example.test` | Member of Club A | `/c/club-a` |
| `multi@example.test` | Front desk (staff) at Club A **and** member at Club B | Club picker |
| `paused@example.test` | Member of Paused Club (suspended) | "Temporarily unavailable" page |
| `nobody@example.test` | Signed in, no club | "No access" page |
| `e2e-owner@example.test` | No club yet: add as **admin** of Club A (step 3.1) | — |
| `e2e-coach@example.test` | No club yet: add as **coach** of Club A (step 3.1) | — |
| `e2e-member@example.test` | No club yet: add as a 2nd **member** of Club A | — |
| `ops@example.test` | Second super admin (used by automated tests) | `/admin` |

Club A starts empty (no courts, prices or plans), so follow the order below: super admin → owner set-up → members and staff.

## 3. Feature checklist by role
Tick each line. ✗ = should be refused or hidden.

### 3.1 Super admin (`super@example.test`)
- [ ] **Sign-in + two-step:** sign in, scan the QR with your authenticator, enter the 6-digit code → `/admin`. Sign out and in again: asks for the code only. (003)
- [ ] **Dashboard** `/admin`: companies, users vs limits, bookings today, past due. (025)
- [ ] **Companies** `/admin/companies`: create "Club C" (pick features, max users 3); edit; turn the gym **on** for Club A; suspend then reactivate a company; archive. Slug and currency can't change after creation. (006)
- [ ] **Company users** (Companies → Club A → Users): add `e2e-owner@example.test` as **admin**, `e2e-coach@example.test` as **coach**, `e2e-member@example.test` as **member**. Change a role, remove and restore a person. In Club C (max 3) add until the limit → the 4th is refused. A brand-new email gets an invite in Mailpit. (007, ADR-005)
- [ ] **Support view** (Companies → a club → Support view): give a reason → opens the club console **read-only**; the visit shows in the audit log. (007)
- [ ] **Audit log** `/admin/audit-log`: filter by company, "what changed" and action; open a row's details; no names or typed text are shown. (005, 025)
- [ ] **Subscriptions** `/admin/subscriptions`: create a plan (e.g. Basic, ₱1,500 monthly); open Billing for Club A, choose the plan, record a payment → "Paid until" moves one month; the payment shows in history and can't be edited. In Club A's Edit panel set Paid until to 3 days from today → Club A shows "Due in 3 days" and owner-a sees a yellow banner in the console; set it to the past → "overdue", a Suspend button appears. Turn on "Suspend automatically" with grace 0 to let the daily 09:00 job suspend overdue companies. (027)
- [ ] **Links** on `/admin/companies`: copy the member and staff console links for a club. (027)
- [ ] **Backups** `/admin/backups`: set a passphrase (12+ characters); download Club A only and all companies; History shows both as Done. Drive buttons stay disabled until Google Drive is set up (needs your Google Cloud OAuth client; optional locally). (026)
- [ ] **Theme:** top bar → Theme → Dark / Light / System; survives reload. (004)
- [ ] ✗ Sign in as `owner-a` and open `/admin` → refused.

### 3.2 Club owner (`owner-a@example.test`) and admin (`e2e-owner@example.test`)
Set Club A up in this order:
- [ ] **Settings → General:** club name, brand colour (a too-light colour is darkened automatically), logo upload. The colour shows in the console and member app. Locale (time zone, currency) is read-only. (008)
- [ ] **Settings → Booking rules:** advance window, cancel cut-off, daily max hours, multi-day booking on/off. (008)
- [ ] **Settings → Staff & roles:** Club limits (people, coaches, courts and areas, lesson types). **Add person** offers every role but Owner; Edit shows for everyone except owners and yourself. Add a coach here first, then set them up under Coaches. (ADR-031)
- [ ] **Limits:** as super admin, set Max coaches to 1 on Club A (Companies → Edit). As the owner, adding a second coach shows the coach limit message. Same for courts and lesson types. (ADR-031)
- [ ] **Facilities** (Tennis / Pickleball): add a facility with 2–4 courts (surface, indoor/outdoor); block a court for maintenance; archive and restore a court. (009)
- [ ] **Pricing & hours:** opening hours per day, slot length, prices per hour (member / non-member, peak). Times with no price show a warning and can't be booked. (010)
- [ ] **Membership plans:** create monthly / annual / day pass / punch card; pick sports and free court hours. (016)
- [ ] **Members:** sell a plan to `member-a`; freeze, unfreeze, renew, cancel. (016–017)
- [ ] **Coaches:** set `e2e-coach` as a coach (sports, weekly hours), add a lesson type with a price. (021)
- [ ] **Classes & open plays:** schedule an open play with capacity 2 on a court, weekly repeat. (022)
- [ ] **Feed:** post an announcement with a photo; pin it; archive it. Typed HTML shows as plain text. (023)
- [ ] **Bookings calendar:** see member bookings with names; book a walk-in by name; move a booking; cancel; block a time. (014)
- [ ] **Payments:** open a booking → record a payment (cash, e-wallet…); make a part refund with a reason (owner/admin only). (018)
- [ ] **Check-in** (gym on, needs a member with a gym plan): find the member, check in; a second check-in the same day is refused with a reason. (020)
- [ ] **Dashboard** (console home) and **Reports**: today's figures, court use, money taken; change the range; export CSV; print. (024)
- [ ] **Settings → Audit log:** only Club A's changes. (025)
- [ ] **Subscription banner:** when the platform payment is due within 7 days or overdue, a banner shows at the top of the console (owner/admin only; front desk doesn't see it). (027)
- [ ] **Notifications bell:** shows booking changes live. (015)
- [ ] ✗ No Backups, Companies or other clubs anywhere.

### 3.3 Front desk (`multi@example.test` → pick Club A)
- [ ] Bookings calendar: walk-in, move, cancel; record a payment. ✗ No refund, ✗ cannot block time.
- [ ] Check-in page works (when the gym is on). (020)
- [ ] Feed: can post; can archive only their own posts; ✗ cannot pin. (023)
- [ ] Dashboard / Reports: counts only, ✗ no money amounts. (024)
- [ ] Club picker: switch to Club B → lands in the member app (member there).

### 3.4 Coach (`e2e-coach@example.test`)
- [ ] My lessons: sees only their own lessons and students. ✗ No booking changes, ✗ no money. (021)

### 3.5 Member (`member-a@example.test`), best tried on a phone-sized window (360–400 px)
- [ ] **Book tab:** date bar (today, prev/next, can't pick past dates), court-type switch with "from ₱…/hr", time × court grid grouped by part of day; booked cells say "Booked" with no names; arrow keys move between cells. (012)
- [ ] **Multi-day:** pick slots on 2 dates → Review → Confirm; total and free hours used are shown. (013, 017)
- [ ] **Live update:** open the same day in two windows (member-a and e2e-member); book in one → the cell turns "Booked" in the other. (013)
- [ ] **My bookings:** upcoming/past; cancel before the cut-off (free hours come back); after the cut-off it's refused; add to calendar (.ics); paid / "to pay at the club". (013, 018)
- [ ] **Coaches tab:** pick a coach and lesson type → book; court is booked with it. (021)
- [ ] **Open plays tab:** join; when full, join the waitlist; when someone leaves, the first in line moves in and gets a notification. (022)
- [ ] **Feed tab:** reads posts, pinned first. (023)
- [ ] **Membership page:** plan, end date, free hours / visits left. (017)
- [ ] **Notifications bell:** booking confirmed / cancelled / reminder. (015)
- [ ] ✗ Can't see another member's name anywhere; ✗ can't open `/app/club-a`.

### 3.6 Edge cases
- [ ] `paused@example.test` → neutral "temporarily unavailable" page; reactivate Paused Club as super admin → works again with nothing lost. (002, 006)
- [ ] `nobody@example.test` → "No access" page. (003)
- [ ] Forgot password: request a reset → email in Mailpit → set a new password. (003)
- [ ] Turn a feature off for Club A as super admin → its pages, tabs and courts disappear for everyone; turn it back on → everything returns unchanged. (006, 009)

## 4. Not testable locally
- Online payments (session 019 waits for a payment provider, [[issues#ISS-001]]).
- Real emails/SMS (local emails go to Mailpit only).
- Google Drive backups need your own Google Cloud OAuth client; download backups work without it.
- Scheduled backups call the functions from inside Docker; test the schedule on staging ([[deploy-checklist]]).
