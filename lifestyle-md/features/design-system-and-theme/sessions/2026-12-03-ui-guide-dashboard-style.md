---
type: session
feature: "[[design-system-and-theme]]"
date: 2026-12-03
status: done
tags: [type/session, feature/design-system-and-theme]
---
# 2026-12-03 — UI guide: dashboard look and Studio settings pattern

**Feature:** [[design-system-and-theme]] · **Branch:** `docs/ui-guide-dashboard-style`

## Goal
- Update the UX/UI guide so consoles follow Bryan's three analytics dashboard references and forms/settings follow the Supabase Studio settings layout. Docs only.

## Done
- `CLAUDE.md` §6.6 tokens (light + dark colours, chart palette, radius, shadow, type), §6.7 dashboards, §6.8 forms/settings/detail pages; §6.1 top bar + cross-links.
- Reference images saved: ![[ui-ref-dashboard-blue.png|250]] ![[ui-ref-dashboard-green.png|250]] ![[ui-ref-dashboard-blue-orange.png|250]] ![[ui-ref-settings-form-supabase.png|250]] (email and project ID in the Supabase screenshot redacted).
- Feature note and session 004 prompt updated with the dashboard kit and settings kit.

## Decisions
- [[decisions#ADR-009]]: blue `#2563EB` default primary (light) / `#6B93F7` (dark); chart order blue, amber, ink, green, sky, violet; per-company brand colour overrides primary after a contrast check.

## Problems / issues
- Console default theme is still [Confirm] (CLAUDE.md §6.1 says dark; references are light).

## Gatekeeper
- Not run: docs only. Contrast checked for all token pairs (text ≥ 4.5:1, borders and chart marks ≥ 3:1).

## Commits (local)
- docs(design-system): dashboard look and Studio settings pattern for the UI guide

## Next step
- Session 003 merge, then session 004 builds the tokens, dashboard kit and settings kit.
