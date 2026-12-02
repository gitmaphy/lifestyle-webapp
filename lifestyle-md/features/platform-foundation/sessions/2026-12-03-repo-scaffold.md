---
type: session
feature: "[[platform-foundation]]"
date: 2026-12-03
status: done
tags: [type/session, feature/platform-foundation, area/shared]
---
# 2026-12-03 — Repo scaffold (session 001)

**Feature:** [[platform-foundation]] · **Prompt:** [[session-001-repo-scaffold]] · **Branch:** `feat/platform-foundation-scaffold`

## Goal
- Write the numbered session plan, add the company access rules ([[decisions#ADR-005]]), then run session 001: scaffold and quality toolchain.

## Done
- 25 session prompts across feature folders + [[session-plan]] index.
- `CLAUDE.md` §2.7: only super admin adds users, per-company `max_users` enforced in the DB, super admin enables features (hidden + blocked by RLS). [[decisions#ADR-005]], [[issues#ISS-009]], [[issues#ISS-010]].
- Scaffold: Vite 8 + React 18 + TS strict, Tailwind v4, shadcn base, React Router 7 placeholders, TanStack Query, Zod env, lazy Supabase client, `vercel.json` headers.
- Local Supabase on ports 573xx (other local projects hold the defaults), signups off, TOTP on, password min 10 with mixed case + digits, secure password change.
- Migration `20261203000000_extensions.sql` (btree_gist). pgTAP is created inside test transactions only, never in production.
- Tests: 3 unit/component files (19 tests), pgTAP smoke (4), Playwright smoke on desktop + mobile with axe (5 pass, 1 desktop-only skip on mobile).
- `npm run pre-push-gatekeeper`: 9 required gates, no skip switches.

## Test plan (testing-strategy)
- Unit: `parseClientEnv` (valid, https, missing, javascript: URL, short key, no value leakage).
- Component: every route renders its h1; one `main`; skip link; document title; 404 link home; Button default `type="button"`.
- pgTAP: btree_gist present; overlapping range on the same resource rejected (23P01); back-to-back allowed.
- E2E: home heading, no console errors, no axe WCAG 2.2 AA violations; 404; skip link focus.

## Decisions
- [[decisions#ADR-006]] toolchain versions and local ports.

## Problems / issues
- npm had a half-published Babel 7.29.17 that broke `eslint-plugin-react-hooks@7`. Pinned v5.2.0 (no Babel dependency).
- React Router 8 needs React 19; CLAUDE.md fixes React 18, so React Router 7.18.7. typescript-eslint caps TypeScript below 6.1 and jsx-a11y caps ESLint at 9, so TS 5.9.3 and ESLint 9.39.5. Tracked as [[issues#ISS-011]].
- `lifestyle-md/.obsidian/workspace.json` is tracked (from the earlier WIP commit). It is now in `.gitignore`, but stays tracked until `git rm --cached` is run. Left for Bryan.

## Gatekeeper
- format · typecheck · lint · unit/component · build · npm audit · secret scan (gitleaks + patterns) · pgTAP · Playwright → **all pass** after fixes.
- code-review: 10 findings fixed (invalid `vercel.json` regex escape, secret scan ignoring untracked and large files, skip switches removed, stale preview reuse, pgtap out of migrations, `secure_password_change`, empty seed, Button default type, JWT and `sb_secret_` patterns).
- accessibility-review: outline button border was 1.26:1, new `--border-strong` token (≥ 3:1).

## Commits (local — Bryan pushes)
- `a54f26c` docs: session plan and company access rules (ADR-005)
- `f32de8b` feat(platform-foundation): scaffold app, toolchain and local Supabase (session 001)

## Next step
- [[session-002-tenancy-core-schema]], after Bryan answers or accepts the defaults for [[issues#ISS-009]].
