---
type: session
feature: "[[payments]]"
date: 2026-12-10
status: done
tags: [type/session, feature/payments, area/console, area/member, area/shared]
---
# 2026-12-10 — Pay at the club: payments and refunds (session 018)

**Feature:** [[payments]] · **Prompt:** [[session-018-pay-at-club]] · **Branch:** `feat/payments-pay-at-club` (stacked on `feat/memberships-entitlements`)

## Confirm before starting
Bryan approved all six defaults (2026-12-10): pay at the club only; owner/admin/front desk record payments, owner/admin refunds; cash, card at the desk, e-wallet, bank transfer with an optional reference; full amount only; bookings stay confirmed at once with paid/unpaid shown (no pending holds); payments and refunds immutable, refunds ≤ paid.

## Done
- Migration `20261210050000_payments.sql` ([[decisions#ADR-022]]): `payment_method` enum, `payments`, `refunds` (numeric(12,2) + currency, immutable by trigger, delete only with the company, audited, read-only RLS); `booking_groups.payment_group_id` so a moved booking stays with its reservation's payment; `record_payment` (amount worked out by the DB, screen figure only checked, subject row locked), `record_refund` (payment row locked, reason, ≤ left), `get_payment_states`, `get_payment_history`; `staff_move_booking` sets the payment group.
- Console: Payment section in the staff booking panel and the member panel (status, history, record payment, refund) with a confirmation dialog for each money action (`src/features/payments`).
- Member app: My bookings shows Paid / Pay at the club / Refund due; Membership page shows the payment.
- Pending holds: none while payment is at the club ([[issues#ISS-004]]).

## Tests
pgTAP 41 new (488 total): who records, exact amount, no part payments, twice blocked, references, immutable for everyone, refunds (role, reason, cap, centavos, two refunds), re-pay after a refund, move keeps payment, cancel → refund due, walk-ins, memberships, who reads, suspended club, company deletion. Vitest 4 new (252). E2E: walk-in cash payment and part refund with axe. Gatekeeper PASS 10/10.

## Reviews
code-review (row locks against double payment/refund, member reads only own, support read-only), accessibility-review (labelled method select, inline errors via aria-describedby, alertdialog confirmations, status as text + icon), ux-copy ("Record ₱400.00 payment", "Refund due from the club").

## Follow-ups
- Show paid/unpaid on the staff calendar cells (now in the booking panel only).
- Payments list and daily cash-up report (session 024 reports).
- Payments of a disabled feature's bookings stay readable to staff (the bookings themselves are hidden).
- Screenshot of the booking panel's Payment section still to take.
