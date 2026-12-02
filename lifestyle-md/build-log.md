---
type: log
tags: [core, type/build]
created: 2026-12-02
updated: 2026-12-02
---
# Build Log
> Append-only. One entry per build, newest at the bottom. Template: [[tpl-build-entry]].

## 2026-12-02 17:00 — Project brain and CLAUDE.md created
- Feature: [[platform-foundation]] · Session: [[2026-12-02-brain-setup]]
- Area(s): shared
- Type: chore
- What changed: created `CLAUDE.md` and this Obsidian vault (memory, logs, features, sessions, templates)
- Files: CLAUDE.md, lifestyle-md/**
- Schema/RLS: none
- Tests: none (no code yet)
- Skills run: n/a (docs only)
- Gatekeeper: n/a (no code)
- Commit: none — no repo yet
- Issues: opened [[issues#ISS-001]]–[[issues#ISS-008]] (open confirmations)
- Follow-ups: create repo, scaffold app

## 2026-12-03 01:40 — Session plan, company access rules, repo scaffold (session 001)
- Feature: [[platform-foundation]] · Session: [[2026-12-03-repo-scaffold]] · Prompt: [[session-001-repo-scaffold]]
- Area(s): shared
- Type: feat + chore
- What changed: 25 numbered session prompts + [[session-plan]]; CLAUDE.md §2.7 super-admin user/limit/feature rules ([[decisions#ADR-005]]); app scaffold (Vite, React 18, TS strict, Tailwind v4, Router 7, Query, Zod env, Supabase client); local Supabase + pgTAP; ESLint/Prettier/Vitest/Playwright + axe; `npm run pre-push-gatekeeper`
- Files: CLAUDE.md, lifestyle-md/**, package.json, src/**, e2e/smoke.spec.ts, scripts/pre-push-gatekeeper.mjs, supabase/config.toml, supabase/migrations/20261203000000_extensions.sql, supabase/tests/000_smoke.test.sql, vercel.json
- Schema/RLS: btree_gist extension only; no tables yet
- Tests: env (6), routes (10), Button (3), pgTAP smoke (4), Playwright smoke (desktop + mobile, axe)
- Skills run: engineering:testing-strategy, code-review (10 fixed), design:accessibility-review (1 fixed), pre-push-gatekeeper:pre-push-gatekeeper
- Gatekeeper: fail (pgTAP gate could not call the supabase CLI on Windows) → fixed → pass (9/9)
- Commit: a54f26c docs: session plan + ADR-005; f32de8b feat(platform-foundation): scaffold (local — Bryan pushes)
- Issues: opened [[issues#ISS-009]], [[issues#ISS-010]], [[issues#ISS-011]]
- Follow-ups: session 002 tenancy core schema
