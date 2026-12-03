---
type: feature
feature: platform-foundation
area: [shared]
status: in-progress
milestone: M1
tags: [feature/platform-foundation, status/in-progress]
created: 2026-12-02
updated: 2026-12-03
---
# platform-foundation

## Goal
Repo scaffold: Vite + React + TS strict, Tailwind/shadcn, router, Supabase client and typed DB, Vercel config with security headers, ESLint/Prettier/Vitest/Playwright, pre-push-gatekeeper script, staging + production Supabase projects.

## Scope
- [x] Vite + React 18 + TS strict
- [x] Tailwind + shadcn/ui + tokens
- [x] Supabase client + generated types
- [x] vercel.json rewrites + security headers
- [x] .env.example
- [x] Lint, test, e2e, gatekeeper npm scripts
- [x] First migration: extensions (btree_gist)
- [x] Tenancy tables, helpers, ADR-005 rules ([[session-002-tenancy-core-schema]])
- [ ] Hosted staging + production Supabase, Vercel project → [[issues#ISS-010]]

## Routes / screens
- `/`, `/login`, `/admin/*`, `/app/:orgSlug/*`, `/c/:orgSlug/*`, 404 (placeholders)

## Tables / RPCs / RLS
See [[schema]].

## Acceptance criteria
_Define with `testing-strategy` before building._

## Open questions
- none yet

## Sessions
### Planned session prompts
- [[session-001-repo-scaffold]]
- [[session-002-tenancy-core-schema]]

### Work sessions
- [[2026-12-02-brain-setup]]
- [[2026-12-03-repo-scaffold]] (session 001)
- [[2026-12-03-tenancy-core-schema]] (session 002)

Back to [[Home]] · [[roadmap]]
