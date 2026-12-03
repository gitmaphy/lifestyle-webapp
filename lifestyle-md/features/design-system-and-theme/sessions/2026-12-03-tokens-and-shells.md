---
type: session
feature: "[[design-system-and-theme]]"
date: 2026-12-03
status: done
tags: [type/session, feature/design-system-and-theme, area/shared]
---
# 2026-12-03 — Tokens, theme and app shells (session 004)

**Feature:** [[design-system-and-theme]] · **Prompt:** [[session-004-tokens-and-shells]] · **Branch:** `feat/design-system-shells` (session 003 branch + merged `docs/ui-guide-dashboard-style`)

## Goal
- Fix anything pending from sessions 1–3, then build the look and frame of every area from the UI guide ([[decisions#ADR-009]]).

## Pending fixes checked first
- No open bugs in [[issues]] (open items are questions ISS-001…011). The one carried-over gap (focus not moved after navigation) is fixed here.

## Done
- Tokens from `CLAUDE.md` §6.6 in `src/index.css` (light default, dark layer, chart palette, radius, shadows, self-hosted Inter). Contrast of every token pair is a unit test.
- Theme provider: light / dark / system, saved per device, applied before first paint by `public/theme-init.js` (no inline script, CSP-safe). **Default = light** (all references are light); change in `src/lib/theme.ts` + `theme-init.js` if Bryan prefers dark consoles.
- Brand colour helper `src/lib/brand-color.ts`: checks 4.5:1 against surface and button text, auto-darkens/lightens (used from session 008).
- Console shell (admin + club): 64px icon rail with tooltips (expandable, remembered), club switcher, search → ⌘K/Ctrl+K palette, notifications placeholder, theme menu, account menu; menu drawer on phones.
- Member shell: sidebar on desktop, bottom tab bar on phones; Book tab only when the club has a feature enabled.
- Kit: Card, KPI card, trend pill, chart cards (area, paired bars, donut) each with a "View data" table, progress list, DataTable (sort + filter + aria-sort), SidePanel, Skeleton/Empty/Error states, toasts, Studio settings kit (layout with grouped nav, panel rows, copy field, save footer, danger zone), unsaved-changes prompt.
- Club settings: General (read-only club details + Appearance form) and Staff & roles placeholder; other nav items show a "Not available yet" page.
- Focus moves to the new page's heading after navigation; guard pages (loading, no access, suspended) are framed with `<main>`.
- `/ui-kit` preview with sample data, built only when `VITE_ENABLE_UI_KIT=true` (Playwright builds); verified absent from production builds.

## Tests
- Unit: theme resolution, token contrast pairs, brand colour adjust, trend direction, initials.
- Component: trend pill wording, DataTable sort/filter, settings panel dirty/cancel, ⌘K open/close with focus return, unsaved-changes prompt, framed guard pages, sign-out via account menu.
- E2E: UI kit axe in light and dark, theme persists across reload, member and console at 360px (no horizontal scroll), rail navigation + focus, Ctrl+K to settings.

## Decisions
- Default theme light (CLAUDE.md §6.1 still [Confirm]); recorded in [[decisions#ADR-010]].

## Problems / issues
- Recharts 3 makes charts focusable by default; turned off since every chart has a data table.
- Radix dialogs opened from code don't return focus; `useReturnFocus` fixes that for the palette and side panel.
- Main bundle is 251 KB gzipped: [[issues#ISS-012]] (split by area later).

## Gatekeeper
- 9/9 pass (format, typecheck, lint, 103 unit/component, build, audit, secret scan, pgTAP 56, Playwright 35). First run failed lint (type assertion in a test) → fixed → pass.
- code-review: 10 fixed (guard pages without `<main>`, stale theme form, empty donut data table, ⌘K crash on autofill keydown, silent clipboard failure, brand colour rounding, "0.0%" trend coloured, two h1 on the UI kit, settings form not RHF + no leave prompt, settings nav missing on Staff page).
- accessibility-review: axe clean in both themes and at 360px; manual check of contrast, focus order, targets and reduced motion found nothing new.
- pre-push-gatekeeper skill: PASS (only low: bundle size).

## Commits
- `d335047` merge UI guide into the branch · `4f191ca` feat(design-system): tokens, light/dark theme, console and member shells · `6d04588` fix: charts respect reduced motion (found while taking screenshots), KPI header alignment

## Next step
- [[session-005-audit-log-core]].
