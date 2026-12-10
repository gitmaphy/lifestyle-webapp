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
- [ ] Entitlements (free court hours, class credits)
- [ ] Member view of plan and usage
- [ ] Expiry reminders

## Routes / screens
- `/app/:orgSlug/members`: members and their membership, side panel
- `/app/:orgSlug/members/plans`: membership plans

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

Back to [[Home]] · [[roadmap]]
