---
type: pr-text
feature: company-settings
session: "008"
status: ready
tags: [type/pr, feature/company-settings]
created: 2026-12-09
updated: 2026-12-09
---
# PR text — session 008

**Base:** `feat/super-admin-company-users` (or `main` once 006 and 007 are merged) · **Branch:** `feat/company-settings`

**Title:** feat(company-settings): club branding, booking rules and brand colour in both apps (session 008)

## Summary
Club owners and admins can now set their club's name, brand colour and logo, and its booking rules. The brand colour and logo appear in the club console and the member app. Colours that would be hard to read are adjusted automatically, and the owner sees the adjusted colour before saving.

## Changes
- `org_settings` table (one row per company, created automatically): brand colour, logo and booking rules. Members can read it; only the owner or admins of an active club can change it, through `update_org_branding` and `update_org_booking_rules`. Each save is checked against the version the form was loaded from and is audited.
- Public `branding` storage bucket: PNG, JPEG or WebP only (no SVG), 1 MB, and each club can write only to its own folder.
- Logos: the file type is checked from the file's contents. The image is resized to at most 512px and re-encoded in the browser, which removes EXIF data. Old logos are deleted after saving.
- Settings → General: club details (name, colour, logo), locale (read-only) and appearance. New page: Settings → Booking rules.
- `BrandScope` applies the brand colour in the console, the support view and the member app, with at least 4.5:1 contrast against the card background and the highlight tint. The member app header shows the logo.

## Migrations
- `supabase/migrations/20261209030000_org_settings.sql` (new table, back-fills existing companies, adds the bucket and storage policies).

## Tests
- pgTAP: 25 new (189 total). Vitest: 175. Playwright: the owner sets the brand colour and logo, and the member app reflects them, with axe checks throughout.
- Gatekeeper: PASS 10/10. Locally, run the full stack with `npm run db:start`, which includes storage and Edge Functions.

## Screenshots needed
- General settings with the adjusted-colour note, Booking rules, and the member app with the brand colour and logo (desktop and 360px).

## Open questions
- ISS-003: who can change a club's time zone and currency? Currently read-only for clubs.
- ISS-004: booking-rule defaults. Currently 14 days ahead, 24-hour cancellation cut-off, 2 hours a day, multi-day off, 10-minute hold.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
