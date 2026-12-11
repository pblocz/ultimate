---
id: ULT-38
title: Show the task type as a badge on a Backlog card
status: Done
assignee: []
created_date: '2026-12-06T14:26:14Z'
updated_date: '2026-12-11T18:14:29Z'
labels:
  - ui
  - ledger
milestone: m-0
dependencies: []
priority: medium
type: feature
ordinal: 48000
complexity: 2
effort: 2
uncertainty: 2
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Show the type of a task on its card. The user's words: "add a task also for showing the type of card on the board, right now there is no badge for that".

The ledger keeps a type for each task: bug, feature, enhancement, task, chore, docs, spike or epic. A card shows the ID, the priority, the title, the labels, the acceptance criteria count and the milestone. It shows no type. The board read returns no type either, so the field does not reach the card today.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The board read returns the type of each task, and null when the task has none. Check: `pnpm test extensions/backlog/`, with a board case whose task has `type`.
- [x] #2 A card whose task has a type shows a tinted chip with that word beside the priority. Check: `pnpm test extensions/backlog/`, and the running app.
- [x] #3 A card whose task has no type shows no type chip. Check: `pnpm test extensions/backlog/`.
- [x] #4 The task view header shows the same chip after the status. Check: the running app.
- [x] #5 A type outside the map, and `task`, shows its word in the neutral chip. Check: a test case for an unmapped value.
- [x] #6 The chip stays readable in the light theme and in the dark theme. Check: screenshots of the board in both themes.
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

A Backlog card shows the task ID, the priority, the title, the labels, the acceptance-criteria count and the milestone. It shows no type. The ledger keeps a type for each task, from the eight in `backlog/config.yml`, and `backlog task list --json` returns it. The board read keeps eight fields and drops `type`, so neither the card nor the task view can show it.

**Why:** "add a task also for showing the type of card on the board, right now there is no badge for that". Success: a glance at the board names the kind of work without opening the task.

### Outcome

A card shows the type of its task as a tinted chip beside the priority, the task view shows the same chip in its header, and a task with no type shows neither.

### Approach

The board read passes `type` through in the task record that it already returns, so one field reaches both screens. The chip uses the box of the priority chip (hairline border, 10px mono, first letter capitalized) and takes the fill and the text color of its type. Seven types have a hue from the palette of the conversation feature tags. `task` and a type outside the map show the neutral chip that a `Medium` priority shows. The approved look is in `backlog/assets/ult-38/board-card.png`.

### Scope

**Size:** small change, one folder: `extensions/backlog` (source, README and tests).

**Follow-up tasks:**
- ULT-87 Set the task type when you create a task on the board: the New task form gets a Type control with the ledger's configured types, and the board passes the choice to `createTask`. It is not in this task, because this task only shows what the ledger holds.

**Non-goals:**
- Do not let a person set or change the type from the board. ULT-14 (Edit a task from the Backlog board) owns editing a task; ULT-87 owns the New task form.
- Do not add a glyph or an icon per type.
- Do not read the configured type list for the display: the map is fixed, and `task` or an unknown type stays neutral.
- Do not change the priority chip, the labels, the title or the counts row.

**Related tasks:**
- ULT-35 Mark subtasks and dependencies on a Backlog card: it adds marks to the same card. The type chip stays in the top row, so those marks keep the counts row.

### Decisions

1. The type shows on the card and in the task view header. [user]
2. The chip sits beside the priority in the card's top row, and after the status in the task view header. [user]
3. The chip is tinted: a fill and a text color from the type's hue, inside the box of the priority chip. [user]
4. The hue map: bug rose, feature sky, enhancement violet, chore amber, docs teal, spike orange, epic indigo; `task` and any other type stay neutral. [user]

### Choices I made

- The chip keeps the ledger's word and capitalizes it, the way the priority chip capitalizes its word.
- No icon per type: at 10px, eight glyphs are hard to tell apart.
- The map is fixed in the code, not read from the ledger: a project's own type still shows its word, in the neutral chip.
- One record feeds both screens, so the card and the task view cannot disagree.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Triage 2026-12-09, checked at 1f2141f5

Origin: #18269, "add a task also for showing the type of card on the board, right now there is no badge for that". Created in 3dfc4e17f. Siblings: none.

Record: type feature; refinement updates the existing 2 criteria; no open points.

Estimate: complexity 2, effort 2, uncertainty 2; one branch.
- One owner folder, `extensions/backlog`: `refs.ts`, `server.ts`, `web.tsx` and one test file. The two criteria are already written and no open point remains.

Claims tested:
- "The ledger keeps a type for each task: bug, feature, enhancement, task, chore, docs, spike or epic": holds. Evidence: `cat backlog/config.yml` prints `types: ["bug", "feature", "enhancement", "task", "chore", "docs", "spike", "epic"]`.
- "A card shows the ID, the priority, the title, the labels, the acceptance criteria count and the milestone. It shows no type.": holds. Evidence: `sed -n 263,310p extensions/backlog/web.tsx` shows `Card` with the ID, `Priority`, the title, the labels and `TaskMeta` (criteria count and milestone), with no type.
- "The board read returns no type either, so the field does not reach the card today.": holds. Evidence: `extensions/backlog/refs.ts:4` `TaskSummary` lists 8 fields and no `type`, and `extensions/backlog/server.ts:358` `taskSummary` copies only those 8. `backlog task list --json` prints `"type": "feature"`, so the CLI supplies the field and the board read drops it.
- "right now there is no badge for that": holds. Evidence: the same `Card` render, and `sed -n 460,515p extensions/backlog/web.tsx` shows the task view with the status, the priority, the criteria count and the milestone, with no type.
- Title: the title and the description agree.

Paths checked: `extensions/backlog/web.tsx`, `extensions/backlog/refs.ts`, `extensions/backlog/server.ts`.

Context:
- Today: the `board` action (`extensions/backlog/server.ts:420`) runs `backlog task list --json` and keeps 8 fields per task; `Card` (`extensions/backlog/web.tsx:263`) shows the ID, a priority chip, the title, the labels, and `TaskMeta` with the criteria count and the milestone. `taskSummary` (`server.ts:358`) drops every other field of the CLI output.
- related: ULT-35, the same `Card` and the same milestone m-0; it adds the subtask and dependency marks, a different outcome.
- related: ULT-27, the same `web.tsx` board grid; it groups the columns into swimlanes, a different outcome.
- Milestone: m-0 Backlog extension; it fits, because ULT-35, ULT-36 and ULT-14 share the owner folder and the board subject.
- Data: 43 of the 88 entries that `backlog task list --json` returns carry `"type": null` (5 bug, 2 chore, 2 docs, 3 enhancement, 2 epic, 29 feature, 2 spike), so the no-badge case of criterion 2 covers most of the board today.

Questions for the user:
- Should the task view that a card opens also show the type? The description names the card only, and the task view (`extensions/backlog/web.tsx:468-513`) shows the status, the priority, the criteria count and the milestone without a type, so the two screens would differ.

Not checked: the card render in a browser (no preview run), and the board tests that a change would touch (`extensions/backlog/test/server.test.ts`, `extensions/backlog/test/web/`); triage ran no test suite.

## Refinement 2026-12-11, approved in #103063

Approved by the user on 2026-12-11 in #103063.

Rejected: card only, because the same record feeds the card and the task view, and the two screens would differ.
Rejected: the chip first in the label row, because it groups the type with the labels, and the task view header would still show a chip, so the two screens would differ.
Rejected: the word with a tag icon in the counts row, because the counts row holds counts, and ULT-35 adds marks there.
Rejected: colored text only, without a fill, because the type must stand out on a crowded board.

Follow-up: ULT-87 "Set the task type when you create a task on the board" adds a Type control to the New task form, in milestone m-0.

The approved look is `backlog/assets/ult-38/board-card.png`: placement A with the tinted chip, in the dark and the light theme.

## Implementation 2026-12-11

Commit `8a6a1a87` on `ultimate/2d418b-119491`, in `extensions/backlog`.

- Criterion 1: the board read returns `type: 'bug'` for a task with that type, and `type: null` for a task without one, in `test/server.test.ts`.
- Criterion 2: `test/web/board.test.ts` renders the `bug` chip with the rose fill beside the `high` priority chip. The running board in the dark theme:

![The running board in the dark theme](../assets/ult-38/board-dark.png)

- Criterion 3: the same suite draws three chips for four cards, so the task without a type shows none. The light theme board shows `ULT-8` and `ULT-17` with a priority and no type chip:

![The running board in the light theme](../assets/ult-38/board-light.png)

- Criterion 4: the same suite opens a card and reads the chip after the status in the task view header. The running task view header of `ULT-42`:

![The task view header in the dark theme](../assets/ult-38/task-view-dark.png)

![The task view header in the light theme](../assets/ult-38/task-view-light.png)

- Criterion 5: the same suite reads the neutral border of the priority chip for `migration`, a type outside the map, and for `task`. The running `task` chip in both themes:

![The Task chip in the dark theme](../assets/ult-38/task-dark.png)

![The Task chip in the light theme](../assets/ult-38/task-light.png)

- Criterion 6: the running board shows a readable chip of each of the eight kinds in the light and the dark theme. Epic `ULT-34`, chore `ULT-34.1`, docs `ULT-34.2` and feature `ULT-34.3`:

![Epic, chore, docs and feature chips in the dark theme](../assets/ult-38/kinds-dark.png)

![Epic, chore, docs and feature chips in the light theme](../assets/ult-38/kinds-light.png)

Enhancement `ULT-34.9`:

![The Enhancement chip in the dark theme](../assets/ult-38/enhancement-dark.png)

![The Enhancement chip in the light theme](../assets/ult-38/enhancement-light.png)

Spike `ULT-5`:

![The Spike chip in the dark theme](../assets/ult-38/spike-dark.png)

The board in the light theme above shows the same Spike chip on `ULT-40`, and the Bug chip on `ULT-42`.

Checks: `pnpm check` passed. `pnpm test extensions/backlog/` passed 79 tests. `pnpm test:e2e extensions/backlog/` passed 26 tests. The screenshots come from a server started from this branch's checkout at `http://127.0.0.1:4799`, because the running host serves the installed application. The board and the task view showed no console errors, at 1280 px and at 390 px width.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as ec3679c7b6661bf89abe6aa1526b73c0e1ff17d4 on ulti-agent-main (#24069), 2 commits.

The board read now returns the type of each task, as null when the task has none, so the card and the task view header can both draw it. A card shows a tinted type chip beside the priority, the detail header shows the same chip after the status, and a task with no type shows no chip. Bug, feature, enhancement, chore, docs, spike and epic each take a hue; `task` and a type outside the map show their word in the neutral chip of a Medium priority. The unit tests cover the board field, the card order and fill, the neutral chip and the missing-type case, and the screenshots of a server started from this branch show each kind in the light and the dark theme at desktop and phone width. `pnpm check`, `pnpm test extensions/backlog/` and `pnpm test:e2e extensions/backlog/` passed. The task is not landed or pushed.
<!-- SECTION:FINAL_SUMMARY:END -->
