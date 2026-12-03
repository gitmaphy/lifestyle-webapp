---
type: feature
feature: design-system-and-theme
area: [shared]
status: in-progress
milestone: M1
tags: [feature/design-system-and-theme, status/in-progress]
created: 2026-12-02
updated: 2026-12-03
---
# design-system-and-theme

## Goal
Supabase Studio-style shell for consoles and mobile-first member shell; light/dark/system theme toggle; per-company brand colour token. Dashboards use the soft analytics look (white cards, KPI trend pills, blue + amber charts); settings and forms copy the Supabase Studio settings pattern. Full spec: `CLAUDE.md` §6.6–6.8 and [[decisions#ADR-009]].

## Visual references
Dashboards (light theme look, colours and chart styles):
![[ui-ref-dashboard-blue.png|600]]
![[ui-ref-dashboard-green.png|400]] ![[ui-ref-dashboard-blue-orange.png|400]]

Forms, settings and detail pages (layout only; our tokens and light/dark themes apply):
![[ui-ref-settings-form-supabase.png|600]]

## Design tokens (summary — source of truth is `CLAUDE.md` §6.6)
| Token | Light | Dark |
|---|---|---|
| background | `#F4F6FA` | `#0B0F17` |
| surface (cards) | `#FFFFFF` | `#131A24` |
| foreground | `#0F172A` | `#E6EAF2` |
| muted text | `#5B6475` | `#9AA4B5` |
| primary (brand default) | `#2563EB` | `#6B93F7` |
| success / danger / warning | `#166534` / `#B42318` / `#B45309` | `#4ADE80` / `#F87171` / `#FBBF24` |
| charts 1–6 | blue `#2563EB`, amber `#D97706`, ink `#0F172A`, green `#16A34A`, sky `#0284C7`, violet `#7C3AED` | `#6B93F7`, `#F5A524`, `#CBD5E1`, `#34D399`, `#38BDF8`, `#A78BFA` |

All text pairs ≥ 4.5:1, control borders and chart marks ≥ 3:1 (checked 2026-12-03).

## Page patterns
- **Dashboard:** icon rail + top bar (search, bell, avatar) → header row (title, date range, Export) → KPI cards with trend pills → overview line chart + donut → progress lists / ranked lists. See `CLAUDE.md` §6.7.
- **Settings / forms / detail:** grouped secondary nav → centred 768px column → title + subtitle → section headings → bordered panels with label + help left, control right → Save per panel bottom-right → Danger zone last. See `CLAUDE.md` §6.8.

## Scope
- [x] CSS tokens with [data-theme] light/dark (values in `CLAUDE.md` §6.6; replaces the baseline teal in `src/index.css`)
- [x] Brand colour validation + auto-adjust for contrast
- [x] Dashboard kit: KPI card, trend pill, chart card (line/area, bars, donut), progress list (shadcn chart + Recharts)
- [x] Settings kit: secondary nav, settings page column, section, panel, panel row, copy field, panel save footer, danger zone
- [x] Theme toggle persisted per user
- [x] Console shell: icon rail, contextual sidebar, top bar, ⌘K
- [x] Member shell: bottom tabs (mobile), sidebar (desktop)
- [x] Data table, side panel, empty/skeleton/error states
- [x] Motion: transform/opacity only, reduced-motion

## Routes / screens
- Shells for `/admin/*`, `/app/:orgSlug/*`, `/c/:orgSlug/*`; club settings `/app/:orgSlug/settings` (+ `/staff`); `/ui-kit` in test builds only

## Tables / RPCs / RLS
See [[schema]].

## Acceptance criteria
_Define with `testing-strategy` before building._

## Open questions
- none yet

## Sessions
### Planned session prompts
- [[session-004-tokens-and-shells]]

### Work sessions
- [[2026-12-03-tokens-and-shells]] (session 004)
- [[2026-12-03-ui-guide-dashboard-style]] — UI guide updated to the dashboard + settings references (docs only)

Back to [[Home]] · [[roadmap]]
