---
id: ULT-90
title: Show when a landing happened on the landing card in the project's history
status: To refine
assignee: []
created_date: '2026-12-11T18:01:47Z'
updated_date: '2026-12-11T18:01:51Z'
labels:
  - ui
  - workspaces
  - lander
milestone: m-6
dependencies: []
priority: medium
type: bug
ordinal: 105000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "add the time when something landed to the lander in the project timeline. So the lander timeline already shows this, but the project timeline seems to be using a different format." And: "the lander note in the center doesn't have any kind of date or ago or anything."

The problem: the landing note in the project's history (the root conversation) shows no time at all, while the lander's own log shows a clock time next to the same headline. The same landing therefore reads with a time on one surface and without one on the other.

Where it comes from:

- `LandingCard` takes an optional `at` and draws it on the right of the headline, beside the landed line: `extensions/workspaces/landing.tsx:254`, the header row at `:302` to `:307`. So the card already supports a time.
- The lander's log passes it: `extensions/workspaces/log.tsx:399` sends `at={<time className="shrink-0 text-[11px] text-muted-foreground/60">{time(data.at)}</time>}`, and `time` is `formatTime(at, true)` at `:40`, which prints a clock time with seconds such as `13:24:05`.
- The note in the center does not pass it: `LandingNote` in `extensions/workspaces/web.tsx:80` sends no `at`, so the right side of the headline stays empty. That note is the `lineage.note` entry with source `lander`, written by the `landing-notes` reactor at `extensions/lineage/server.ts:1355` from `landingNote` at `:631`.
- The report card in the submitter's transcript has the same gap: `LanderReport` at `extensions/workspaces/log.tsx:141` sends no `at` either.

Trap for the implementer: in the note's data, `at` is the id of the submitting entry, not a time. The note prints it as `#<conversation>/<entry>` in its text (`extensions/lineage/server.ts:635`), and `LandingNote` passes it as `sourceEntry`, which is correct. A time taken from that field would be wrong. The landing time must come from the note entry itself, `entry.at`, which is when the landing was recorded. The lander's own records hold a real timestamp in `data.at`, which is why the log's line cannot be reused as is.

Two other places show a landing with the age format instead of a clock time, and this task is not about them unless refinement decides otherwise: the sidebar `Landed` list under a Lander row (`extensions/coding-workflow/landed.tsx:217`, `formatAgo`) and the Activity panel (`extensions/activity/feed.tsx:156`, `formatAgo`), both with the full date and time in the tooltip.

Open points for refinement: which format the note shows, a clock time like the lander's log or an age, or both; whether the submitter's report card gets the same line; and whether a tooltip carries the full date and time.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
