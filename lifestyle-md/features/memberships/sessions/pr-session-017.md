# PR — session 017

**Base:** `feat/memberships-plans` · **Compare:** `feat/memberships-entitlements`

**Title:** feat(memberships): free court hours, punch-card visits and the member Membership page (session 017)

## Summary
Members' free court hours and punch-card visits now count. Free hours are used first when a booking is confirmed (per sport, reset on the 1st of each club month) and any time left over is charged at the member price; punch cards use one visit per booking. Cancelling before the cut-off or a club move gives them back; a late cancel keeps them used. Members see their plan and what's left on a new Membership page and get a reminder 7 days before it ends.

## Changes
- Migration `20261210040000_entitlements.sql`: `entitlement_usage`, entitlements inside `create_booking_group` (membership row locked), give-back trigger, `get_my_entitlements`, membership expiry reminder cron, `get_my_notifications` with plan and end date.
- `src/areas/member/membership/**`, Review page note, bell reminder text, member nav item.
- Button hover keeps contrast for brand colours.
- Local Supabase ports moved to 564xx (Windows reserved 573xx); `.env.local` needs `VITE_SUPABASE_URL=http://127.0.0.1:56421`.

## Tests
- pgTAP 35 new + race test (447 total); Vitest 3 new (248); E2E updated.
- `npm run pre-push-gatekeeper`: PASS 10/10.

## Screenshot
![[session-017-membership-phone.png]]

🤖 Generated with [Claude Code](https://claude.com/claude-code)
