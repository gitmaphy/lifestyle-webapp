---
type: pr-text
feature: facilities-and-resources
session: "009"
status: ready
tags: [type/pr, feature/facilities-and-resources]
created: 2026-12-09
updated: 2026-12-09
---
# PR text — session 009

**Base:** `main` · **Branch:** `feat/facilities-resources`

**Title:** feat(facilities): facilities, courts and maintenance blocks per enabled feature (session 009)

## Summary
Club owners and admins can now set up facilities for each feature their club has (for example a Pickleball hall), add the courts inside them, and block a court for maintenance. When the super admin turns a feature off, its facilities and courts disappear from the club's console and can't be changed. Nothing is deleted, and everything comes back unchanged when the feature is turned back on.

## Changes
- New tables `facilities`, `resources` (courts, studios, areas) and `resource_blocks`, each with `org_id` and row-level security:
  - Company users see nothing for a feature that is off. The super admin can still see it.
  - Owners and admins of an active club can make changes. Staff and coaches can only read.
  - Members see active facilities and courts only, and never see block reasons.
  - Facilities and courts are archived, never deleted. The courts of an archived facility can't be changed until it is restored.
- A database constraint prevents overlapping blocks on the same court.
- Each facility type's config now describes what its resources are called and their details (for example surface and indoor/outdoor). The database checks court details against it. Adding a new sport is one catalogue row (ADR-013).
- Console:
  - a Facilities page for each feature;
  - a facility page with a courts table, add/edit side panels and archive/restore;
  - an "Upcoming blocks" list with Block time and Remove, in the club's time zone.
- New pinned dependencies: `date-fns` 4.4.0 and `date-fns-tz` 3.2.0.

## Migrations
- `supabase/migrations/20261209040000_facilities.sql`. It also fills in the config for Gym, Tennis and Pickleball.

## Tests
- pgTAP: 37 new tests (226 in total). Vitest: 193. Playwright: the super admin turns Pickleball on, the owner adds a hall with 4 courts and a block, then the feature is turned off and back on. Axe checks run on every step.
- Gatekeeper: PASS 10/10. Locally, run `npm run functions:serve` with the full stack.

## Screenshots needed
- Pickleball facilities list (empty and with one hall)
- Facility page with courts and blocks
- The Add court and Block time panels, on desktop and at 360px

## Notes
- Blocks are not yet checked against existing bookings. That check comes with the booking engine (session 011).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
