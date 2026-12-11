---
type: feature
feature: memberships
area: [console, member]
status: in-progress
milestone: M4
tags: [feature/memberships, status/in-progress]
created: 2026-12-02
updated: 2026-12-10
---
# memberships

## Goal
Membership plans, member subscriptions and entitlements per feature.

## Scope
- [x] Plans CRUD (session 016)
- [x] Assign / renew / freeze / cancel (session 016)
- [x] Entitlements: free court hours (session 017); class credits later
- [x] Member view of plan and usage (session 017)
- [x] Expiry reminders (session 017)

## Routes / screens
- `/app/:orgSlug/members`: members and their membership, side panel
- `/app/:orgSlug/members/plans`: membership plans
- `/c/:orgSlug/membership`: the member's plan, free hours left, visits

## Tables / RPCs / RLS
See [[schema]].

## Acceptance criteria
_Define with `testing-strategy` before building._

## Open questions
- [[issues#ISS-006]]

## Sessions
### Planned session prompts
- [[session-016-plans-and-memberships]]
- [[session-017-member-membership-and-entitlements]]

### Work sessions
- [[2026-12-10-plans-and-memberships]] (session 016)
- [[2026-12-10-free-hours-and-membership-page]] (session 017)

Back to [[Home]] · [[roadmap]]
