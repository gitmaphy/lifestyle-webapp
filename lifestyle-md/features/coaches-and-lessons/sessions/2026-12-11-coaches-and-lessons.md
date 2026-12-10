---
type: session
feature: "[[coaches-and-lessons]]"
date: 2026-12-11
status: done
tags: [type/session, feature/coaches-and-lessons, area/console, area/member]
---
# 2026-12-11 — Coaches, weekly hours and lessons (session 021)

**Feature:** [[coaches-and-lessons]] · **Prompt:** [[session-021-coaches-and-lessons]] · **Branch:** `feat/coaches-lessons` (stacked on `feat/gym-check-in`)

## Defaults Bryan approved ("yes")
1. A lesson also books a court, in one step; if either is taken, nothing is booked.
2. Coaches are club users with the coach role (super admin adds them); owner/admin set profile, weekly hours and lesson types.
3. One price per lesson type, court included, paid at the club.
4. Coaches see only their own lessons and students; no booking or changes in v1.
5. Lesson cancel follows the club cut-off (same `cancel_booking`).

## What was done
- Migration `20261211000000_coaches_lessons.sql`: `coaches`, `coach_availability`, `lesson_types`, `bookings.coach_id` + `lesson_type_id` with `bookings_coach_no_overlap`; owner/admin RPCs; `get_lesson_times`; `book_lesson` (court via `create_booking_group`, then coach + lesson price; free hours and punch-card visits given straight back); `coach_my_lessons`; lesson moves refused ([[decisions#ADR-024]]).
- Console `/app/:orgSlug/coaches`: coaches and lessons tables, Add coach (person with the coach role, sports, one window per weekday), Add lesson (sport, length, price). A coach sees only "My lessons".
- Member: Book · Coaches tabs (Coaches hidden with no active coaches); `/c/:orgSlug/coaches`: coach → lesson → day → free time (with the court) → confirm.
- Seed: `e2e-coach@example.test`.

## Reviews
- code-review: staff move would drop a lesson's coach → refused by trigger; a coach who lost the coach role was still bookable → `coach_is_current` check. Both tested.
- accessibility-review: "Finding free times…" now a status message. Axe clean in E2E.
- ux-copy: lesson-move message reworded for staff.

## Tests
pgTAP 26 new (538 total), Vitest 4 new (259 total), E2E "a member books a lesson with a coach; the coach sees it" (8/8 desktop). Gatekeeper PASS 10/10.

## Next / follow-ups
- Coach name on My bookings and the staff calendar cell.
- Front desk booking a lesson for a member; moving a lesson (keep the coach).
- More than one window a day per coach in the panel (DB already allows it).
