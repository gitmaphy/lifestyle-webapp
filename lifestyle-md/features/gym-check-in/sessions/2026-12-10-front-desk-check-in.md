---
type: session
feature: "[[gym-check-in]]"
date: 2026-12-10
status: done
tags: [type/session, feature/gym-check-in, area/console]
---
# 2026-12-10 — Gym check-in at the front desk (session 020)

**Feature:** [[gym-check-in]] · **Prompt:** [[session-020-front-desk-check-in]] · **Branch:** `feat/gym-check-in` (stacked on `feat/payments-pay-at-club`)

## Confirm before starting
Bryan said "yes" (2026-12-10) to: find by name or email (no QR); active membership that includes the gym (frozen, expired, cancelled refused with the reason); a punch card uses one visit per check-in; one check-in per member per club day.

## Done
- Migration `20261210060000_check_ins.sql` ([[decisions#ADR-023]]): `check_ins` (unique per member and club day), RLS gated by `org_feature_enabled(org, 'gym')`, audited; `check_in` (staff roles, gym on, active club; membership row locked, re-checked; punch-card visit used); `staff_check_in_status`; `staff_check_ins_today`.
- Console `/app/:orgSlug/check-in` (and in the support view, read-only): search, result card with plan, end date, visits and the refusal reason, large Check in button, success toast + live status, today's list and count. Nav item only when the gym is on.

## Tests
pgTAP 24 new: eligible, card details, expired, frozen, no gym, no membership, other club, once a day, punch visit used, refusals, today list, no direct insert, members can't check in, member sees own only, other club sees none, gym off blocks and hides without deleting. Vitest 3 new. E2E at 360px: refused (plan without gym), plan gains the gym, check in, list + count, second time refused, axe. Gatekeeper PASS 10/10.

## Reviews
code-review (lock + unique constraint against double check-in and double visit use), accessibility-review (live status, alerts, 48px targets, text + icon states), ux-copy (refusal reasons in plain words).

## Follow-ups
- Plan panel shows "Free Gym hours a month" for the gym; free hours mean nothing for the gym, hide the field for it.
- Undo a check-in made by mistake (not built).
- QR code lookup later ([Confirm]).
