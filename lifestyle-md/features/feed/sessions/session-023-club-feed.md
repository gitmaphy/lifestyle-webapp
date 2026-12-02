---
type: session-prompt
feature: feed
session: "023"
milestone: M5
status: planned
branch: feat/feed
depends-on: ["004"]
tags: [type/session-prompt, feature/feed, status/planned]
created: 2026-12-03
updated: 2026-12-03
---
# Session 023 — Club feed and announcements

**Feature:** [[feed]] · **Milestone:** M5 · **Branch:** `feat/feed` · **Depends on:** [[session-004-tokens-and-shells]]

## Prompt (paste into a new thread)
> Run **session 023 — Club feed and announcements** of the Lifestyle Club SaaS build, as written in `lifestyle-md/features/feed/sessions/session-023-club-feed.md`.
> Follow `CLAUDE.md` (skill pipeline §8, gatekeeper §9, brain §10, end-of-task report §11). Before coding, read `lifestyle-md/memory.md`, the latest `build-log.md` entries, open items in `issues.md`, `schema.md`, the feature note and this note, and check in the build log that the sessions it depends on are done.
> Create today's dated session note from `templates/tpl-session.md` and link it from this note. Ask before deciding anything listed under *Confirm before starting*.
> Work on branch `feat/feed`. Commit locally only. Never push or open a PR; finish with the PR title and description for Bryan.

## Goal
Clubs post announcements members read in the Feed tab.

## Scope
- `feed_posts` (org_id, author, body sanitised, image, pinned, archived)
- Console composer (DOMPurify on render, no `dangerouslySetInnerHTML` without sanitiser), image upload to public bucket
- Member Feed tab with pinned first

## Out of scope
- Comments/likes

## Schema / RLS
Migration + RLS (write: [Confirm] roles; read: members).
Company access rules always apply ([[decisions#ADR-005]], `CLAUDE.md` §2.7): only super admin adds users, `max_users` enforced in the DB, disabled features hidden in the UI and blocked by RLS.

## UI
Lazy images with fixed aspect ratio.

## Tests
- Unit: sanitiser strips scripts
- pgTAP: member cannot post
- E2E: post → member sees it

## Skills
- `design:ux-copy`
- `code-review`
- `design:accessibility-review`
- `pre-push-gatekeeper`

## Done when
- XSS test passes
- Gatekeeper passes; build-log, session note, feature note, [[issues]], [[memory]] and [[schema]] updated; status here set to `done`

## Confirm before starting
- Who can post (staff? coaches?) — CLAUDE.md §5.4

## Runs
_Link the dated session note(s) here._

← [[session-022-sessions-and-waitlists]] · [[session-plan]] · [[session-024-company-dashboard-and-reports]] →
