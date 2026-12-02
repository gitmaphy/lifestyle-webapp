---
type: session-prompt
feature: platform-foundation
session: "001"
milestone: M1
status: done
branch: feat/platform-foundation-scaffold
depends-on: []
tags: [type/session-prompt, feature/platform-foundation, status/done]
created: 2026-12-03
updated: 2026-12-03
---
# Session 001 — Repo scaffold and quality toolchain

**Feature:** [[platform-foundation]] · **Milestone:** M1 · **Branch:** `feat/platform-foundation-scaffold` · **Depends on:** none

## Prompt (paste into a new thread)
> Run **session 001 — Repo scaffold and quality toolchain** of the Lifestyle Club SaaS build, as written in `lifestyle-md/features/platform-foundation/sessions/session-001-repo-scaffold.md`.
> Follow `CLAUDE.md` (skill pipeline §8, gatekeeper §9, brain §10, end-of-task report §11). Before coding, read `lifestyle-md/memory.md`, the latest `build-log.md` entries, open items in `issues.md`, `schema.md`, the feature note and this note, and check in the build log that the sessions it depends on are done.
> Create today's dated session note from `templates/tpl-session.md` and link it from this note. Ask before deciding anything listed under *Confirm before starting*.
> Work on branch `feat/platform-foundation-scaffold`. Commit locally only. Never push or open a PR; finish with the PR title and description for Bryan.

## Goal
A runnable, empty-but-production-shaped app: Vite + React 18 + TS strict, Tailwind + shadcn base, router with the three area placeholders, Supabase client wiring (env-validated, anon key only), Vercel config with security headers, and the full quality toolchain behind one `npm run pre-push-gatekeeper` command. Local Supabase stack with pgTAP harness, no business tables yet.

## Scope
- `git init` if needed; branch `feat/platform-foundation-scaffold`
- Vite + React 18 + TypeScript `strict: true` (+ `noUncheckedIndexedAccess`), path alias `@/`
- Tailwind CSS + shadcn/ui base (`components.json`, `cn()` util, Button), lucide-react
- Folder layout from CLAUDE.md §4.1 (`src/app`, `src/areas/{admin,console,member}`, `src/features`, `src/components/ui`, `src/lib`, `src/hooks`)
- React Router: `/` landing, `/login` placeholder, `/admin`, `/app/:orgSlug`, `/c/:orgSlug` placeholders, 404 page
- TanStack Query provider; Supabase client in `src/lib/supabase.ts` reading `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` through a Zod-validated `env.ts`
- `.env.example` with placeholders; `.gitignore` covers `.env*` (except example), `node_modules`, `dist`, `supabase/.temp`
- `vercel.json`: SPA rewrite + security headers (CSP without `unsafe-inline` scripts, HSTS, nosniff, Referrer-Policy, `frame-ancestors 'none'`, Permissions-Policy)
- `supabase init`; migration `0001_extensions.sql` (btree_gist, pgtap in `extensions` schema); `supabase/tests/000_smoke.test.sql`
- ESLint flat config (typescript-eslint strict, react-hooks, jsx-a11y, eslint-plugin-security), Prettier
- Vitest + React Testing Library + jsdom; Playwright config with one smoke spec
- `npm run pre-push-gatekeeper` = typecheck, lint, unit tests, build, `npm audit --audit-level=high`, secret scan (gitleaks if installed), pgTAP when the local stack is running

## Out of scope
- Business tables, auth UI, theme/shell (sessions 002–004)
- Hosted Supabase / Vercel projects ([[issues#ISS-010]])

## Schema / RLS
`0001_extensions.sql` only (btree_gist, pgtap). No tables, so no RLS yet. pgTAP smoke test proves the harness runs.
Company access rules always apply ([[decisions#ADR-005]], `CLAUDE.md` §2.7): only super admin adds users, `max_users` enforced in the DB, disabled features hidden in the UI and blocked by RLS.

## UI
Placeholder pages only, but semantic and accessible: one `<main>`, `<h1>` per page, skip link, `lang="en"`, visible focus.

## Tests
- Unit: `env.ts` rejects missing/invalid vars
- Component: router renders each placeholder and the 404 page
- pgTAP: `000_smoke` (btree_gist installed)
- E2E: Playwright smoke — home loads, has an h1, no console errors

## Skills
- `engineering:testing-strategy` (plan)
- `code-review`
- `design:accessibility-review`
- `pre-push-gatekeeper`

## Done when
- `npm run dev` serves the placeholders; `npm run build` passes
- `npm run pre-push-gatekeeper` passes with no skipped check (pgTAP reported as skipped only if Docker is not running)
- No secrets in the repo; only the anon key name appears in client code
- Local commit(s) on the branch; vault updated; PR text handed over
- Gatekeeper passes; build-log, session note, feature note, [[issues]], [[memory]] and [[schema]] updated; status here set to `done`

## Confirm before starting
- None blocking. Hosted Supabase credentials are **not** needed (local stack). Don't create hosted projects.

## Runs
- [[2026-12-03-repo-scaffold]] — done, gatekeeper 9/9, commits `a54f26c`, `f32de8b`

[[session-plan]] · [[session-002-tenancy-core-schema]] →
