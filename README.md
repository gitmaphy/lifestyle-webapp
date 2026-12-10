# Lifestyle Club SaaS

Multi-tenant web app for clubs: a super admin manages companies, and each company runs
lifestyle features (gym, tennis, pickleball, …) with memberships and online booking.

- Project rules: [`CLAUDE.md`](CLAUDE.md)
- Project brain (Obsidian vault): [`lifestyle-md/`](lifestyle-md/Home.md)
- Build order: [`lifestyle-md/session-plan.md`](lifestyle-md/session-plan.md)

## Requirements

- Node 22+ (`.nvmrc`), npm 10+
- Docker Desktop (local Supabase stack)
- Supabase CLI
- Optional: gitleaks (secret scanning of git history)

## Getting started

```bash
npm install
npx playwright install chromium chromium-headless-shell   # once, for E2E
npm run db:start            # local Supabase on ports 564xx (see supabase/config.toml)
cp .env.example .env.local  # then paste the API URL and anon key from `supabase status`
npm run dev                 # http://localhost:5173
```

Never put the `service_role` key in any `VITE_` variable or anywhere in the repo.

## Scripts

| Script                        | What it does                                                         |
| ----------------------------- | -------------------------------------------------------------------- |
| `npm run dev`                 | Vite dev server                                                      |
| `npm run build`               | Type-check and production build                                      |
| `npm test`                    | Unit and component tests (Vitest)                                    |
| `npm run test:e2e`            | Playwright E2E (desktop + mobile) against a fresh production build  |
| `npm run db:start` / `db:stop`| Start / stop the local Supabase stack                                 |
| `npm run db:reset`            | Re-apply all migrations and the seed locally                         |
| `npm run db:test`             | pgTAP database tests                                                 |
| `npm run pre-push-gatekeeper` | Every quality gate; must pass before any commit is handed over       |

## Git workflow

Claude works on feature branches and commits locally. Bryan pushes and opens every PR.
