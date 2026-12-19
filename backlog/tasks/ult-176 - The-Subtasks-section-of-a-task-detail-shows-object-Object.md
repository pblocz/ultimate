---
id: ULT-176
title: The Subtasks section of a task detail shows [object Object]
status: To refine
assignee: []
created_date: '2026-12-19T16:01:11Z'
updated_date: '2026-12-19T16:24:10Z'
labels:
  - ui
  - ledger
milestone: m-0
dependencies: []
type: bug
ordinal: 211000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
User's words: "Create a bug for the subtask section of the board". Screenshot on a phone: the task details of ULT-151, "Clean up unused code and features", show `[object Object], [object Object], [object Object]` under the heading "Subtasks".

Cause: `backlog task view --json` returns each subtask as an object `{id, title}`. `extensions/backlog/refs.ts` declares `TaskDetail.subtasks` as `string[]`, and `extensions/backlog/web.tsx` line 1197 renders `task.subtasks.join(', ')`. Joining the objects gives one `[object Object]` for each subtask. ULT-151 has three subtasks: ULT-151.1, ULT-151.2 and ULT-151.3.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #322592

### Draft 1 (unapproved), #322592

### Problem

The Subtasks section of a task detail view shows `[object Object]` for each subtask, in place of the subtask IDs. On a phone, the detail view of ULT-151, "Clean up unused code and features", shows `[object Object], [object Object], [object Object]` under the heading "Subtasks".

**Why:** The user asked for a bug on the Subtasks section of the board after seeing this. Success: the section shows `ULT-151.1, ULT-151.2, ULT-151.3`, in the same line that the Dependencies section uses for its IDs.

### Outcome

The Subtasks section of a task detail view shows the ID of each subtask, and a task with no subtasks shows no Subtasks section.

### Scope

**Size:** small change.

**Non-goals:**
- Do not show the subtask title beside the ID, or make the IDs links. ULT-36 shows the dependency and subtask IDs of a task as links.
- Do not change the Dependencies section or the board cards.

**Files:**
- `extensions/backlog/`: the task detail contract in `refs.ts` and the detail view in `web.tsx`, with the tests that cover them.

**Related tasks:**
- ULT-36 Show dependency and subtask IDs as links in a task: it turns the same two sections into links; it starts from the subtask IDs this task shows.

### Choices I made

- The Subtasks section shows only the IDs, as the Dependencies section does: ULT-36 owns links, and the title stays in the task read for it.
- The `task` action keeps the CLI's `{ id, title }` subtask objects in its result instead of reducing them to IDs: the view reads the IDs from them, and an agent that reads the task still gets the titles.

### Acceptance criteria

1. The Subtasks section of a task detail view shows the ID of each subtask, with no `[object Object]`. Check: one fast test in `extensions/backlog/test/web/` renders a task detail whose subtasks are `{ id: 'ULT-151.1', title: '...' }`, `{ id: 'ULT-151.2', ... }` and `{ id: 'ULT-151.3', ... }`; the Subtasks section reads `ULT-151.1, ULT-151.2, ULT-151.3` and the view holds no `[object Object]`. This test fails before the change and passes after it.
2. A task with no subtasks shows no Subtasks section. Check: one fast test in `extensions/backlog/test/web/` renders a task detail with an empty subtask list; the view holds no `Subtasks` heading. This test passes before the change and after it.
3. The `task` action returns each subtask with its ID and title, as the CLI gives it. Check: one fast test in `extensions/backlog/test/server.test.ts` with a scripted CLI that returns a task with subtask objects; the action result holds each subtask with its ID and title. This test passes before the change and after it.
4. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

Independent review with the `refinement-review` subagent. The reviewer checked the draft against the code at the branch base: `refs.ts:40` declares `subtasks: string[]`, `web.tsx:1197` joins the list, `backlog task view ULT-151 --json` returns `{ id, title }` objects, and `server.ts` passes them through unchanged. No criterion needs a post-landing check, and no documentation gap exists: no document states the subtask shape.

- Finding (minor, evidence gap): criteria 2 and 3 pass before the change, so they guard behavior and do not prove the bug; criterion 1 is the proof. Result: no change. The draft states for each guard that it passes before the change, and criterion 3 pins the choice that the `task` action keeps the CLI subtask objects.
- No other findings: no answer gap, no documentation gap, no excess detail.

Refinement in progress, #322592

Correction from the user (message 3176): the task IDs in a task detail's Description already show as their task chips, by the task ID expansion, as the user's screenshot shows. My earlier message said the expansion does not run in the detail view. That was wrong: the Description, Notes and other Markdown sections render through the message renderer, so task IDs there expand; only the Dependencies and Subtasks lines are plain text. Draft 1 fixed the Subtasks line as plain IDs and left the links to ULT-36. Draft 2 replaces it: the Subtasks line shows the subtask IDs through the same task ID expansion, as chips. The Dependencies line stays out of this task (ULT-36).
<!-- SECTION:NOTES:END -->
