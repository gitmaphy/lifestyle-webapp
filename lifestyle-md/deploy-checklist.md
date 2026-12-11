---
type: runbook
status: planned
tags: [type/runbook, area/shared]
created: 2026-12-11
updated: 2026-12-11
---
# Deploy checklist: first production launch (v1)
**Date:** 2026-12-11 · **Deployer:** Bryan · Free plans: Vercel Hobby + Supabase Free · See [[issues#ISS-010]], [[decisions#ADR-029]]

Do every step on **staging first**, then repeat on production. Steps marked 🔒 Bryan does himself (accounts, keys, merges).

## 0. Code ready
- [ ] 🔒 Merge the stack into `main` in order (main currently stops at session 014): 015 `feat/notifications-in-app` → 016 `feat/memberships-plans` → 017 `feat/memberships-entitlements` → 018 `feat/payments-pay-at-club` → 020 `feat/gym-check-in` (includes 021 via PR #9) → 022 `feat/classes-open-plays` → 023 `feat/feed` → 024 `feat/reports-company` → 025 `feat/reports-platform` → 026 `feat/backups`.
- [ ] On the final `main`: `npm ci && npm run db:reset && npm run pre-push-gatekeeper` passes 10/10.
- [ ] Decide the open [Confirm] items that change production behaviour, or accept the built defaults: ISS-001 (payments stay pay-at-club), ISS-004 booking rules, ISS-009 seat counting, ISS-013 audit retention, ISS-016 last owner, owner MFA, RA 10173 privacy notice.

## 1. Create the projects (🔒)
- [ ] Two Supabase projects: `lifestyle-staging`, `lifestyle-prod`, region Singapore (closest to Manila). Note each project ref and DB password in a password manager, never in the repo.
- [ ] One Vercel project from the GitHub repo: Production = `main`, Preview = other branches. Preview env vars point at **staging only**.

## 2. Supabase project settings (each project)
- [ ] Database → Extensions: confirm `pg_cron`, `pg_net`, `btree_gist`, `supabase_vault` are available (migrations enable them).
- [ ] Auth → Providers → Email: sign-ups **off**, confirm email on. Auth → MFA: TOTP enabled.
- [ ] Auth → URL configuration: Site URL = app URL; redirect URLs = `<app>/reset-password` (and staging/preview URLs on staging only).
- [ ] 🔒 Auth → SMTP: a real sender (the built-in sender is rate-limited and not for production). Needed for invites and password resets ([[issues#ISS-008]]).
- [ ] Auth → rate limits and password policy (min length 12) match local `config.toml`.

## 3. Database
- [ ] `npx supabase link --project-ref <ref>` then `npx supabase db push` (24 migration files). **Never** run `supabase/seed.sql` on staging or production: it holds test accounts.
- [ ] Check cron jobs exist: `select jobname, schedule from cron.job;` → `expire-pending-bookings`, `booking-reminders`, `membership-expiry-reminders`, `backup-tick`.
- [ ] Check buckets `branding` and `feed` exist and are public-read only for those two.
- [ ] Run the pgTAP suite against staging once: `npx supabase test db --linked` (staging only).
- [ ] 🔒 First super admin: invite your own email from Auth → Users, set your password, sign in once, then in the SQL editor: `insert into public.platform_admins (user_id) select id from auth.users where email = '<your email>';` Sign in again and set up two-step sign-in. Add a second super admin the same way (recovery if one phone is lost).

## 4. Edge Functions
- [ ] 🔒 Secrets (`npx supabase secrets set …`): `ALLOWED_ORIGINS=<app URL>` (comma-separated; staging may add preview URLs), `FUNCTIONS_PUBLIC_URL=https://<ref>.supabase.co/functions/v1`. `SUPABASE_URL`, anon and service role keys are provided by the platform: never set or commit them.
- [ ] `npx supabase functions deploy admin-add-org-user backup-export google-drive-connect` (JWT on) and `npx supabase functions deploy backup-run google-drive-callback --no-verify-jwt`.
- [ ] Smoke: `OPTIONS` on `backup-export` returns 200 with the app origin; `POST backup-run` without the secret returns 401.

## 5. Vercel
- [ ] Env vars: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` per environment (anon key only; the service role key never goes to Vercel).
- [ ] `vercel.json` headers check after deploy: CSP, HSTS, `frame-ancestors 'none'` (e.g. securityheaders.com). Add the Supabase project URL to CSP `connect-src` (https + wss) if it isn't already.
- [ ] SPA rewrites: deep links like `/admin/backups` reload without 404.

## 6. Staging smoke test (by hand, ~30 min)
- [ ] Super admin: sign in with two-step code → create Club A (tennis + pickleball + gym), set max users, add an owner and a member (invite email arrives).
- [ ] Owner: branding, a facility with 2 courts, opening hours, prices, a membership plan; sell it to the member.
- [ ] Member (phone): book two slots on two dates, see it in My bookings, cancel one inside the rules; notification bell updates.
- [ ] Front desk: walk-in booking, record payment, gym check-in.
- [ ] Cross-company: a second club's owner cannot see Club A anywhere.
- [ ] Suspend Club A → member sees the "temporarily unavailable" page; reactivate → everything is back.
- [ ] 🔒 Backups: set the passphrase (store it in your password manager), download one company and all companies, run `scripts/restore-backup.mjs` on the file and load `restore.sql` into a **second, empty** staging project. Then Google Drive Step 1 + 2 with your Google Cloud OAuth client, back up to Drive, turn on the schedule and check the next morning's run in History.

## 7. Production
- [ ] Repeat sections 2–5 on `lifestyle-prod` (no test data, no seed).
- [ ] Promote the tested `main` commit in Vercel.
- [ ] Repeat the super admin and one real club's set-up; make one test booking, then cancel it.
- [ ] Backups: passphrase, Drive connect, schedule on (daily 03:00 Asia/Manila, keep 14). Take a manual backup right away.

## 8. After launch
- [ ] First 24 h: check Supabase logs (Edge Functions, Postgres errors), `cron.job_run_details` for failures, and backup History.
- [ ] Note the free-plan limits: Supabase Free pauses after 7 days without activity and has no PITR; the scheduled backup is the safety net.
- [ ] Update [[memory]], [[roadmap]], close [[issues#ISS-010]].

## Rollback triggers
- Any cross-company data visible, or a double booking → put the app in maintenance (Vercel: promote the previous deployment) and follow `incident-response`.
- Sign-in or two-step sign-in fails for the super admin.
- A migration fails partway → do not hand-edit; fix forward with a new migration on staging first.
- Frontend rollback: Vercel → Deployments → promote the previous one (instant). Database rollback: restore from the last backup into a fresh project (README "Backups and restore").
