---
type: feature
feature: feed
area: [console, member]
status: in-progress
milestone: M5
tags: [feature/feed, status/in-progress]
created: 2026-12-02
updated: 2026-12-11
---
# feed

## Goal
Company posts and announcements (Feed tab).

## Scope
- [x] Create / edit post (plain text with links, photo with description)
- [x] Member feed (pinned first)
- [x] Pin / archive (never deleted)
- [ ] Clean up removed photos in storage

## Routes / screens
- Console `/app/:orgSlug/feed`
- Member `/c/:orgSlug/feed` (Feed tab)

## Tables / RPCs / RLS
See [[schema]].

## Acceptance criteria
_Define with `testing-strategy` before building._

## Open questions
- Who can post: defaults approved by Bryan ("approve them all", 2026-12-11)

## Sessions
### Planned session prompts
- [[session-023-club-feed]]

### Work sessions
- [[2026-12-11-club-feed]] (session 023)

Back to [[Home]] · [[roadmap]]
