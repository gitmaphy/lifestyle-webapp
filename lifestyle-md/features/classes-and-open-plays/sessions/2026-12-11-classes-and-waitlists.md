---
type: session
feature: "[[classes-and-open-plays]]"
date: 2026-12-11
status: done
tags: [type/session, feature/classes-and-open-plays, area/console, area/member]
---
# 2026-12-11 — Classes, open plays and waitlists (session 022)

**Feature:** [[classes-and-open-plays]] · **Prompt:** [[session-022-sessions-and-waitlists]] · **Branch:** `feat/classes-open-plays` (from `feat/gym-check-in` after PR #9, which holds 015–021)

## Defaults (proposed to Bryan, [Confirm] — built on them while waiting)
1. Owner/admin schedule a class, clinic or open play (sport, facility, optional court, time, places, title), optionally weekly for up to 26 weeks.
2. One price per person (0 = free), paid at the club.
3. Any active club member can join; no membership needed.
4. Full → waitlist; when someone with a place leaves, the first in line moves in automatically and is notified.
5. Leaving a place follows the club cut-off; the waitlist can be left any time.
6. A session on a court holds the court (a resource block tied to the session).

## What was done
- Migration `20261211010000_club_sessions.sql` ([[decisions#ADR-025]]): `club_sessions`, `session_attendees`, `resource_blocks.club_session_id`, 2 notification kinds, RPCs `staff_create_session`, `staff_cancel_session`, `get_sessions`, `join_session`, `leave_session`, `staff_session_attendees`; `get_my_notifications` shows session titles.
- Console `/app/:orgSlug/sessions` "Classes & open plays": table (when, session, places, price), Schedule session panel, Attendees panel (coming / waitlist in order), Cancel with confirmation.
- Member `/c/:orgSlug/open-plays` (Open plays tab shown when something is scheduled): cards with places left as text, Join / Join waitlist / Leave / Leave waitlist.

## Reviews
- code-review: no blocking findings. Noted: session payments can't be recorded yet ([[issues#ISS-021]]); people removed from the club keep their place until it's cancelled.
- accessibility-review: three buttons' accessible names now start with their visible label (WCAG 2.5.3).

## Tests
pgTAP 29 new (26 rules + 3 in a two-connection race; 567 total), Vitest 3 new (262 total), E2E "open play: join, waitlist, and the next in line moves in" (9/9 desktop). Gatekeeper PASS 10/10.

## Next
Bryan's OK on the six defaults, then push. Session 023 club feed.
