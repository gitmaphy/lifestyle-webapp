---
type: session
feature: "[[company-settings]]"
date: 2026-12-09
status: done
tags: [type/session, feature/company-settings, area/console, area/member]
---
# 2026-12-09 — Company settings, branding and booking rules (session 008)

**Feature:** [[company-settings]] · **Prompt:** [[session-008-company-settings]] · **Branch:** `feat/company-settings` (from `feat/super-admin-company-users`; 006 and 007 not merged yet)

## Goal
Owners and admins set their club's name, brand colour, logo and booking rules; the colour and logo show in the console and the member app.

## Done
- **Migration** `20261209030000_org_settings.sql`: `org_settings` (brand_color, logo_path, advance_days, cancel_cutoff_hours, max_hours_per_day, multi_day_enabled, pending_hold_minutes), created for every company by a trigger and back-filled; RLS read for members and super admin; no direct writes. `update_org_branding` (also the club name) and `update_org_booking_rules`: owner/admin of an active company, version token refuses stale saves, audited. Public `branding` bucket (PNG/JPEG/WebP, 1 MB, no SVG) with storage policies for the company's own folder.
- **Settings → General**: Club details panel (name, colour picker + code, note when we adjust the colour for contrast, logo upload/replace/remove), Locale read-only (set by the platform team), Appearance. **Settings → Booking rules** page. Staff, suspended clubs and support view see everything read-only.
- **Logos**: type checked from the file's first bytes, redrawn on a canvas (drops EXIF), max 512px, WebP (PNG fallback); old logo deleted after a save, new upload deleted if the save fails.
- **Brand colour**: `BrandScope` sets `--primary` / `--primary-soft` on `<html>` in the club console, support view and member app. The colour is darkened (light) or lightened (dark) until it reaches 4.5:1 on the surface **and** on its own highlight tint (axe found the tint case). Member header shows the logo.

## Tests
- pgTAP `007_org_settings` (25): defaults, owner/admin save, trimmed name, lower-case colour, stale save, bad colour, logo from another company's folder, blank name, ranges, no direct writes, other company denied, staff/member/super admin denied, suspended company denied, audit actor, bucket refuses SVG.
- Vitest: contrast guard (10), logo signature (3), settings pages (6). 175 total.
- Playwright: owner sets #16A34A and uploads a logo, changes the booking window; member app uses the adjusted #117E39 and shows the logo; axe after animations settle.

## Reviews
- code-review: storage select policy added (old logos couldn't be deleted); edit-conflict token kept across background refetches so a refetch never wipes edits or skips the conflict check.
- ux-copy: removed a stray "Allow" label by the switch; swatch text no longer repeats "light theme".
- accessibility-review: logo input named "Upload logo"/"Replace logo"; brand colour on its tint fixed (axe 4.04 → ≥4.5).
- Gatekeeper PASS 10/10 first run.

## Decisions / open
- Defaults built while waiting for Bryan: owners can't change time zone or currency (platform team only); booking rules 14 days / 24 h / 2 h a day / multi-day off / 10 min hold ([[issues#ISS-003]], [[issues#ISS-004]]).
- Local stack must run fully (`npm run db:start`); a partial stack had no storage or edge runtime.

## Next step
[[session-009-facilities-and-courts]].
