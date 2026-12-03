---
type: session-prompt
feature: design-system-and-theme
session: "004"
milestone: M1
status: done
branch: feat/design-system-shells
depends-on: ["001"]
tags: [type/session-prompt, feature/design-system-and-theme, status/done]
created: 2026-12-03
updated: 2026-12-03
---
# Session 004 — Design tokens, theme toggle and app shells

**Feature:** [[design-system-and-theme]] · **Milestone:** M1 · **Branch:** `feat/design-system-shells` · **Depends on:** [[session-001-repo-scaffold]]

## Prompt (paste into a new thread)
> Run **session 004 — Design tokens, theme toggle and app shells** of the Lifestyle Club SaaS build, as written in `lifestyle-md/features/design-system-and-theme/sessions/session-004-tokens-and-shells.md`.
> Follow `CLAUDE.md` (skill pipeline §8, gatekeeper §9, brain §10, end-of-task report §11). Before coding, read `lifestyle-md/memory.md`, the latest `build-log.md` entries, open items in `issues.md`, `schema.md`, the feature note and this note, and check in the build log that the sessions it depends on are done.
> Create today's dated session note from `templates/tpl-session.md` and link it from this note. Ask before deciding anything listed under *Confirm before starting*.
> Work on branch `feat/design-system-shells`. Commit locally only. Never push or open a PR; finish with the PR title and description for Bryan.

## Goal
The look and frame of every area: tokens, light/dark/system theme, the Studio-style console shell and the mobile-first member shell.

## Scope
- CSS variable tokens (colour, spacing, radius, shadow, type, chart palette) with `[data-theme=light|dark]` layers and a per-company `--primary` brand layer — exact values in `CLAUDE.md` §6.6 ([[decisions#ADR-009]]); replace the baseline teal tokens in `src/index.css`
- Dashboard kit (§6.7): KPI card, trend pill, chart card wrappers on shadcn `chart` (Recharts) reading the chart tokens, progress list
- Settings kit (§6.8): SettingsLayout (grouped secondary nav + centred 768px column), Section, Panel, PanelRow (label/help left, control right, stacks on phones), CopyField, PanelFooter (Save/Cancel, dirty state), DangerZone
- Theme provider: light / dark / system, persisted (localStorage now, profile later); consoles default dark, member app light ([Confirm] in CLAUDE.md §6.1)
- Console shell: collapsible icon rail with tooltips, contextual sidebar, top bar (org switcher slot, breadcrumbs, search that opens ⌘K via cmdk, notifications bell, theme toggle, avatar + user menu) — look per ![[ui-ref-dashboard-blue.png|300]]
- Member shell: bottom tab bar on mobile, sidebar on desktop, company logo/brand colour slot
- Shared states: Skeleton, EmptyState (with CTA), ErrorState (with retry), Toaster
- Shared DataTable (sticky header, sort, filter, row actions) and SidePanel (sheet) built on shadcn
- Motion utilities: transform/opacity only, `prefers-reduced-motion` respected

## Out of scope
- Feature screens

## Schema / RLS
None.
Company access rules always apply ([[decisions#ADR-005]], `CLAUDE.md` §2.7): only super admin adds users, `max_users` enforced in the DB, disabled features hidden in the UI and blocked by RLS.

## UI
Contrast ≥ 4.5:1 in both themes (check tokens with a contrast script); focus visible; rail usable by keyboard; ⌘K reachable and announced.

## Tests
- Unit: theme resolution (system → dark/light)
- Component: rail collapse, ⌘K open/close with focus return, DataTable sort/filter, EmptyState/ErrorState
- E2E: theme toggle persists across reload; 360px layout has no horizontal page scroll

## Skills
- `design:design-system`
- `design:ux-copy`
- `code-review`
- `design:accessibility-review`
- `pre-push-gatekeeper`

## Done when
- Shells wrap the placeholder routes from 001/003
- Token contrast check passes in light and dark
- Gatekeeper passes; build-log, session note, feature note, [[issues]], [[memory]] and [[schema]] updated; status here set to `done`

## Confirm before starting
- Dark by default in consoles? (CLAUDE.md §6.1) — the approved references are light, so light default is suggested

## Runs
- [[2026-12-03-tokens-and-shells]] — done, gatekeeper 9/9, commit `4f191ca`

← [[session-003-auth-and-routing]] · [[session-plan]] · [[session-005-audit-log-core]] →
