# PR — session 018

**Base:** `feat/memberships-entitlements` · **Compare:** `feat/payments-pay-at-club`

**Title:** feat(payments): pay at the club, payments and refunds recorded by staff (session 018)

## Summary
The club can now record money taken at the desk. Front desk, admins and owners record a payment for a booking (its whole reservation) or a membership; owners and admins record refunds with a reason. The database works out the amount owed, payments and refunds can't be edited or deleted, and a refund can never be more than what was paid. Bookings stay confirmed straight away; staff and members see whether each one is paid.

## Changes
- Migration `20261210050000_payments.sql`: `payments`, `refunds`, `payment_method`, `booking_groups.payment_group_id`, `record_payment`, `record_refund`, `get_payment_states`, `get_payment_history`; `staff_move_booking` keeps the payment with the reservation.
- `src/features/payments/**`: API, hooks, Payment section, confirmation dialog.
- Staff booking panel and member panel show the Payment section; My bookings and Membership show paid / to pay at the club.

## Tests
- pgTAP 41 new (488 total); Vitest 4 new (252); E2E walk-in payment and refund with axe.
- `npm run pre-push-gatekeeper`: PASS 10/10.

## Screenshots needed
- Console → Bookings → a booking → Payment section (before and after recording).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
