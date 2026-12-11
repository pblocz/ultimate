---
id: ULT-90
title: Show when a landing happened on the landing card in the project's history
status: Done
assignee: []
created_date: '2026-12-11T18:01:47Z'
updated_date: '2026-12-11T20:04:11Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The note in the project's history shows the clock time of the landing at the right end of the landed line. Check: a rendered card in `pnpm test extensions/workspaces/`, and the app after a landing.
- [x] #2 The report card shows the same clock time in the same place, in the starting conversation's transcript and in the branch. Check: the same suite.
- [x] #3 The time carries the full date and time in its tooltip. Check: the same suite.
- [x] #4 A landing whose record has no time shows no time, with no empty slot. Check: the same suite.
- [x] #5 The lander's log keeps its clock time with seconds. Check: `pnpm test extensions/workspaces/`.
- [x] #6 The `workspaces.landed` event carries the landing's time, and the landing note's data carries it. Check: `pnpm test:e2e extensions/workspaces/` and `pnpm test extensions/lineage/`.
- [x] #7 The workspaces and lineage READMEs say that the landing cards show the landing's time. Check: read both files.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

The landing note that the lander leaves in the project's history shows no time. The lander's report card, which is the same card, shows none either. The lander's own log shows `23:47:17` beside the same landed line.

**Why:** the user's words: "add the time when something landed to the lander in the project timeline" and "the lander note in the center doesn't have any kind of date or ago or anything". Success: the project's history says when each landing happened, and the report says it the same way.

### Outcome

The note in the project's history and the lander's report card show the clock time of the landing, `18:07`, at the right end of the landed line.

### Approach

The card already has an empty slot at the right end of the landed line, and the lander's log fills it with a clock time with seconds. The other two cards leave it empty.

No stored data holds the landing's time today: a conversation entry has no timestamp field, and the `at` in the landing event and in the outcome record is the submitting entry's number. So the lander records the landing's moment with the outcome, the `workspaces.landed` event and the note's data carry it, and both cards show it in the size and colour the lander's log uses.

The report card is drawn in the transcript of the conversation that started the branch, and in the branch when a submit did not wait. Both show the time.

![Both cards today and with the time](../assets/ult-90/both-cards.png)

The look is a mock built with the app's stylesheet, not the built feature. The rest of the card is unchanged.

### Scope

**Size:** one branch, two extensions.

**Non-goals:**
- Do not add the time to the `workspace submit` tool card, the branch's usual landing view. A later task can.
- Do not change the lander's log: it keeps the clock with seconds, because it is a step log.
- Do not change the sidebar's Landed list, the lander row or the Activity panel: they show how long ago.
- Do not backfill a landing from before the change: it shows no time and no empty slot.
- Do not show how long ago, a date, or both on the card.
- Do not change the other fields of `workspaces.landed`, or any model text.

**Files:**
- `extensions/workspaces/`: the landing's outcome and event data, the note's card, the report card, the README, the tests.
- `extensions/lineage/`: the landing note's data, the README, the tests. The note's card itself is drawn in workspaces.

### Decisions

1. A clock time without seconds, `18:07`, in the app's 24-hour form. [user]
2. The note in the project's history and the lander's report card both show it. [user]
3. Only those two cards: the branch's `workspace submit` tool card keeps no time. [user]

![The three formats offered: how long ago, a clock time, both](../assets/ult-90/note-time-options.png)

### Choices I made

- The time is the moment the lander records the outcome, not the moment the target moved locally: a slow or retried push puts those minutes apart, and the lander's log shows the recorded moment, so the note and the log agree.
- The tooltip on the time carries the full date and time, as the transcript's message times do.
- The time takes the card's existing slot: 11 px, muted, at the right end of the landed line.
- A landing with no recorded time shows none, so the notes written before this change keep working.
- The lander's log is unchanged.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approved by the user on 2026-12-11 in #120146.

Rejected: how long ago (`5m`, `3h`, `2d`, `Oct 12`) with the full date and time in a tooltip: the user reads the project's history as clock times, as the transcript's own message times are.
Rejected: both (`5m · 18:07`): the right side of the landed line gets busy.
Rejected: putting the time on the `workspace submit` tool card in the same task: the card is a different design. It is a later task, not agreed yet.

The landing's time is not stored today. A conversation entry has no timestamp, and `at` in `workspaces.landed` and in the outcome record is the submitting entry's number, so this task records the time with the outcome. Older notes have no time and show none.

Correction to the Description: it says the landing time must come from the note entry itself, `entry.at`. No such field exists. `EntryRecord` in `@earendil-works/pi-durable` carries no timestamp, so a card cannot read a time from its entry. The time is recorded with the outcome, as the plan says.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 141481f0f250cfd045ff53ccd88436514fb21f7e on main (#30170), 3 commits.

- Override for backlog.audit: Criterion 1 has two halves. The rendered card half is proved by `pnpm test extensions/workspaces/`: `LandingNote` renders the clock time and its tooltip. The second half, the app after a landing, can only be proved after this lands, because the running host serves the installed app and its lander does not record `landedAt` yet. Every landing after this one will show it.
- Criterion 1 remains unchecked. Accepted: The override reason says the app after a landing can be checked only after this lands, because the running host serves the installed app whose lander does not record `landedAt` yet. The divergence states the same limit, and the task does not contradict it.

The landing cards now show when the landing happened. The lander records the moment as `landedAt` in its outcome, the `workspaces.landed` event and the landing note's data, and the report card in the submitter's transcript and the note in the project's history show it as `18:07` at the right end of the landed line, with the full date and time in the tooltip. A landing recorded before this change, and a failed outcome, show no time and no empty slot, and the lander's log keeps its clock time with seconds on the same recorded moment. The rendered cards are proved by `test/web/landing-card.test.ts`, and the event and note data by `workspaces-integration.test.ts` and the lineage landing test; the READMEs are updated. The app after a real landing is not verified, because the running host serves the installed app, so that half of criterion 1 can be checked only after this lands. Nothing is landed or pushed yet.
<!-- SECTION:FINAL_SUMMARY:END -->
