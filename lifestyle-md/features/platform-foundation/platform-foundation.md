---
type: feature
feature: platform-foundation
area: [shared]
status: planned
milestone: M1
tags: [feature/platform-foundation, status/planned]
created: 2026-12-02
updated: 2026-12-03
---
# platform-foundation

## Goal
Repo scaffold: Vite + React + TS strict, Tailwind/shadcn, router, Supabase client and typed DB, Vercel config with security headers, ESLint/Prettier/Vitest/Playwright, pre-push-gatekeeper script, staging + production Supabase projects.

## Scope
- [ ] Vite + React 18 + TS strict
- [ ] Tailwind + shadcn/ui + tokens
- [ ] Supabase client + generated types
- [ ] vercel.json rewrites + security headers
- [ ] .env.example
- [ ] Lint, test, e2e, gatekeeper npm scripts
- [ ] First migration: extensions (btree_gist), profiles, organizations, org_members, helpers

## Routes / screens
_TBD when planned._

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

Back to [[Home]] · [[roadmap]]
