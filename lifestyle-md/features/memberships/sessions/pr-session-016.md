# PR — session 016

**Base:** `feat/notifications-in-app` · **Compare:** `feat/memberships-plans`

**Title:** feat(memberships): membership plans, memberships and member price (session 016)

## Summary
Clubs can sell memberships. Owners and admins add plans (monthly, annual, day pass, punch card) with the sports included and free court hours a month, then add, renew, freeze, unfreeze or cancel a member's membership from the new Members page. Members pay the member court price only while their membership is active.

## Changes
- Migration `20261210030000_memberships.sql`: plans, plan sports, memberships (no overlapping memberships per person), RLS read-only, owner/admin RPCs, audit; member price needs an active membership.
- `src/features/memberships/**`, `src/areas/console/members/**`, routes `/app/:slug/members` and `/members/plans`.

## Tests
- pgTAP 35 new (408 total); Vitest 4 new (245 total); E2E sells a plan then books at the member price.
- `npm run pre-push-gatekeeper`: PASS 10/10.

## Note for reviewers
Club members without a membership now pay the non-member price. Clubs need a plan and memberships before members see member prices.

## Screenshots
![[session-016-plans-desktop.png]] ![[session-016-member-phone.png]]

🤖 Generated with [Claude Code](https://claude.com/claude-code)
