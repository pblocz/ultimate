---
id: ULT-176
title: The Subtasks section of a task detail shows [object Object]
status: Done
assignee: []
created_date: '2026-12-19T16:01:11Z'
updated_date: '2026-12-19T17:13:54Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The Subtasks section of a task detail view shows the ID of each subtask, with no `[object Object]`. Check: one fast test in `extensions/backlog/test/web/` renders the detail view of a task whose subtasks are `{ id: 'ULT-151.1', title: '...' }`, `{ id: 'ULT-151.2', ... }` and `{ id: 'ULT-151.3', ... }`; the Subtasks section reads `ULT-151.1, ULT-151.2, ULT-151.3` and the view holds no `[object Object]`. This test fails before the change and passes after it.
- [x] #2 A task with no subtasks shows no Subtasks section. Check: one fast test in `extensions/backlog/test/web/` renders a task detail with an empty subtask list; the view holds no `Subtasks` heading. This test passes before the change and after it.
- [x] #3 The `task` action returns each subtask with its ID and title, as the CLI gives it. Check: one fast test in `extensions/backlog/test/server.test.ts` with a scripted CLI that returns a task with subtask objects; the action result holds each subtask with its ID and title. This test passes before the change and after it.
- [x] #4 In the running app, the Subtasks section of ULT-151's task detail matches the approved mock: its three subtasks show as the task chips, each with its label, title and ID, in one line separated by commas. Check: a screenshot of ULT-151's task detail on the branch, next to the approved mock `backlog/assets/ULT-176/subtasks.png`.
- [x] #5 Selecting a subtask chip in the Subtasks section opens that subtask on the Backlog surface. Check: in the same running-app check, select the ULT-151.1 chip; the task detail of ULT-151.1 opens on the Backlog surface.
- [x] #6 The Backlog extension's README says that the Subtasks section of a task detail shows each subtask as the task chip, and that the Dependencies section stays plain IDs. Check: read the README's "Task IDs in messages" text and the card marks text; both name the Subtasks section and its chip.
- [x] #7 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

The Subtasks section of a task detail view shows `[object Object]` for each subtask, in place of the subtask IDs. On a phone, the detail view of ULT-151, "Clean up unused code and features", shows `[object Object], [object Object], [object Object]` under the heading "Subtasks".

**Why:** The user asked for a bug on the Subtasks section of the board after seeing this on a phone. The user expects each subtask there to open its task through the task ID expansion, as task IDs do in the task's Description. Success: the section shows each subtask as its task chip, with the label, the title and the ID, and selecting it opens that task.

### Outcome

The Subtasks section of a task detail view shows each subtask that the board holds as the task chip that a task ID in the Description shows, and selecting a chip opens that task on the Backlog surface. A subtask that the board does not hold stays its plain ID.

### Approach

The Backlog CLI returns each subtask as an object with an ID and a title, and the task read contract takes that shape. The detail view builds the list of subtask IDs from it and renders that text through the task ID expansion that the Description uses, so each known ID becomes a chip with its label, title and ID. No new chip or renderer is added.

![The Subtasks section of ULT-151 before the fix and with the task chips](../assets/ULT-176/subtasks.png)

The 390 px phone mock is [subtasks-phone.png](../assets/ULT-176/subtasks-phone.png).

### Scope

**Size:** small change.

**Non-goals:**
- Do not change the Dependencies section. ULT-36 owns it.
- Do not change the chip's look, and do not change the board cards.
- Do not change where Back goes from a task opened from a chip. ULT-36 asks for that.
- Do not add a chip for an ID the board does not hold: the existing chip behavior leaves that ID as its text.

**Files:**
- `extensions/backlog/`: the task detail contract in `refs.ts`, the detail view in `web.tsx`, the README, and the tests that cover them.

**Related tasks:**
- ULT-36 Show dependency and subtask IDs as links in a task: ULT-176 gives the Subtasks section the task chip and its link; ULT-36 keeps the Dependencies section and the Back navigation.

### Choices I made

- The Subtasks line uses the existing task ID expansion (the chip the Description shows), not a new link or a plain-ID line: the user expects the same expansion there.
- The `task` action keeps the CLI's `{ id, title }` subtask objects in its result instead of reducing them to IDs: the view reads the IDs from them, and an agent that reads the task still gets the titles.
- The chips sit in one line separated by commas, as the IDs are listed today: the expansion renders the same text and wraps at the line width.
- A subtask that the board does not hold shows its plain ID: the existing chip renderer leaves an unknown task ID as its text, and an archived subtask is not in the board.
<!-- SECTION:PLAN:END -->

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

Refinement in progress, #322592

### Draft 2 (unapproved), #322592

### Problem

The Subtasks section of a task detail view shows `[object Object]` for each subtask, in place of the subtask IDs. On a phone, the detail view of ULT-151, "Clean up unused code and features", shows `[object Object], [object Object], [object Object]` under the heading "Subtasks".

**Why:** The user asked for a bug on the Subtasks section of the board after seeing this on a phone. The user expects each subtask there to open its task through the task ID expansion, as task IDs do in the task's Description. Success: the section shows each subtask as its task chip, with the label, the title and the ID, and selecting it opens that task.

### Outcome

The Subtasks section of a task detail view shows each subtask that the board holds as the task chip that a task ID in the Description shows, and selecting a chip opens that task on the Backlog surface. A subtask that the board does not hold stays its plain ID.

### Approach

The Backlog CLI returns each subtask as an object with an ID and a title, and the task read contract takes that shape. The detail view builds the list of subtask IDs from it and renders that text through the task ID expansion that the Description uses, so each known ID becomes a chip with its label, title and ID. No new chip or renderer is added.

The mock shown during refinement shows the Subtasks section of ULT-151's task detail before the fix and with the task chips: `/home/node/refine/ULT-176/mock-dark-desktop.png` (also `mock-dark-phone.png` and `mock-light-desktop.png`). After approval, attach it to the task as `../assets/ult-176/subtasks.png`.

### Scope

**Size:** small change.

**Non-goals:**
- Do not change the Dependencies section. ULT-36 owns it.
- Do not change the chip's look, and do not change the board cards.
- Do not change where Back goes from a task opened from a chip. ULT-36 asks for that.
- Do not add a chip for an ID the board does not hold: the existing chip behavior leaves that ID as its text.

**Files:**
- `extensions/backlog/`: the task detail contract in `refs.ts`, the detail view in `web.tsx`, the README, and the tests that cover them.

**Related tasks:**
- ULT-36 Show dependency and subtask IDs as links in a task: ULT-176 gives the Subtasks section the task chip and its link; ULT-36 keeps the Dependencies section and the Back navigation.

### Choices I made

- The Subtasks line uses the existing task ID expansion (the chip the Description shows), not a new link or a plain-ID line: the user expects the same expansion there.
- The `task` action keeps the CLI's `{ id, title }` subtask objects in its result instead of reducing them to IDs: the view reads the IDs from them, and an agent that reads the task still gets the titles.
- The chips sit in one line separated by commas, as the IDs are listed today: the expansion renders the same text and wraps at the line width.
- A subtask that the board does not hold shows its plain ID: the existing chip renderer leaves an unknown task ID as its text, and an archived subtask is not in the board.

### Acceptance criteria

1. The Subtasks section of a task detail view shows the ID of each subtask, with no `[object Object]`. Check: one fast test in `extensions/backlog/test/web/` renders the detail view of a task whose subtasks are `{ id: 'ULT-151.1', title: '...' }`, `{ id: 'ULT-151.2', ... }` and `{ id: 'ULT-151.3', ... }`; the Subtasks section reads `ULT-151.1, ULT-151.2, ULT-151.3` and the view holds no `[object Object]`. This test fails before the change and passes after it.
2. A task with no subtasks shows no Subtasks section. Check: one fast test in `extensions/backlog/test/web/` renders a task detail with an empty subtask list; the view holds no `Subtasks` heading. This test passes before the change and after it.
3. The `task` action returns each subtask with its ID and title, as the CLI gives it. Check: one fast test in `extensions/backlog/test/server.test.ts` with a scripted CLI that returns a task with subtask objects; the action result holds each subtask with its ID and title. This test passes before the change and after it.
4. In the running app, the Subtasks section of ULT-151's task detail matches the approved mock: its three subtasks show as the task chips, each with its label, title and ID, in one line separated by commas. Check: a screenshot of ULT-151's task detail on the branch, next to the approved mock `backlog/assets/ult-176/subtasks.png`.
5. Selecting a subtask chip in the Subtasks section opens that subtask on the Backlog surface. Check: in the same running-app check, select the ULT-151.1 chip; the task detail of ULT-151.1 opens on the Backlog surface.
6. The Backlog extension's README says that the Subtasks section of a task detail shows each subtask as the task chip, and that the Dependencies section stays plain IDs. Check: read the README's "Task IDs in messages" text and the card marks text; both name the Subtasks section and its chip.
7. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

Independent reviews with the `refinement-review` subagent, for Draft 1 and Draft 2.

Draft 1 review findings:
- Minor (evidence gap): criteria 2 and 3 pass before the change and are guards, not proof of the bug. Result: no change; the draft marks both as passing before the change, and criterion 3 pins the `task` action's contract.

Draft 2 review findings (the scope changed to the task ID expansion, so the review ran again):
- Minor (evidence gap): criterion 1 asked for `data-task-mention` chips in `extensions/backlog/test/web/board.test.ts`, which mocks `MessageResponse` and cannot draw a chip. Result: fixed. Criterion 1 now asserts the text the Subtasks section passes to the expansion (`ULT-151.1, ULT-151.2, ULT-151.3`, no `[object Object]`). Criteria 4 and 5 observe the chips and the selection in the running app. The existing fast tests cover the chain: `test/web/mentions.test.ts` turns a dotted task ID in a comma list into a `#task-<ID>` link, and `extensions/backlog/test/web/mention.test.ts` renders that link as the chip with its label, title and ID.
- Documentation gap: `extensions/backlog/README.md` line 38 says "its Dependencies and Subtasks sections stay as they are", which becomes false. Result: fixed. Criterion 6 requires the README update, and the Files list names the README.
- Minor (gap): the Outcome said "each subtask as the task chip", but a subtask that the board does not hold stays its text. Result: fixed. The Outcome, the non-goals and "Choices I made" now state that an unknown or archived subtask stays its plain ID.
- No criterion requires a post-landing check. No other documentation gap.

Approved by the user on 2026-12-19 in #322592. Draft: Draft 2 (unapproved), #322592. Status: To implement. Implementation branch requested in /repo/src.

The user corrected Draft 1 in message 3176: the task IDs in the Description of a task detail show as task chips by the task ID expansion, and the Subtasks section uses the same expansion. Rejected: plain subtask IDs with the links left to ULT-36 (Draft 1), because the user expects the task ID expansion in the Subtasks section.

Refinement review outcome for Draft 2: criterion 1 now asserts the subtask IDs passed to the expansion, because the web suite mocks the message renderer and cannot draw a chip; criteria 4 and 5 observe the chips and the selection in the running app, and the existing expansion tests cover the chip renderer. Criterion 6 requires the README update (it says the Subtasks section stays as it is today). A subtask that the board does not hold stays its plain ID (Outcome, non-goals and a choice). For Draft 1, the guard tests passed before the change as the draft stated.

Approved visuals attached: subtasks.png (desktop, dark) and subtasks-phone.png (390 px, dark).

### Implementation evidence

- Criterion 1: `extensions/backlog/test/web/board.test.ts`, test "shows each subtask by its ID through the task ID expansion, in one comma-separated line". At e0cb6dc90 before the change it failed: the Subtasks section read `[object Object], [object Object], [object Object]`. At 944023f2a it passed: the view holds `ULT-151.1, ULT-151.2, ULT-151.3` and no `[object Object]`.
- Criterion 2: `extensions/backlog/test/web/board.test.ts`, test "shows no Subtasks section for a task with no subtasks". Passed before the change and after it.
- Criterion 3: `extensions/backlog/test/server.test.ts`, test "returns each subtask with its ID and title, as the CLI gives it". Passed before the change and after it; the action passes the CLI subtask objects through unchanged.
- Criterion 4: In a scratch server from this worktree with the branch code, ULT-151's task detail shows the Subtasks section with three task chips, each with the label `cleanup`, its title and its ID, separated by commas and wrapped at the card width as the approved mock shows. The chips use the same task ID expansion and computed style as a task ID in the Description section. Screenshot: [subtasks-branch.png](../assets/ULT-176/subtasks-branch.png). Phone (390 px): [subtasks-branch-phone.png](../assets/ULT-176/subtasks-branch-phone.png). Compare with [subtasks.png](../assets/ULT-176/subtasks.png).
- Criterion 5: In the same run, selecting the ULT-151.1 chip opened the task detail of ULT-151.1 on the Backlog surface: header ID `ULT-151.1`, title "Remove the dead extensions and features", page title ending in `Backlog`.
- Criterion 6: `extensions/backlog/README.md` says in "Task IDs in messages" that the Subtasks section of a task detail shows each subtask as the same chip, and in "A card's marks" that the Dependencies section stays plain IDs and the Subtasks section shows each subtask as the task chip.
- Drift: none.

Review, #327432, range e0cb6dc90..944023f2a: APPROVED
- [P3] Phone comma wraps onto its own line, extensions/backlog/web.tsx:1218: no change: the wrap comes from the existing chip renderer, the approved phone mock shows the same wrap, and the task has a non-goal of not changing the chip's look.
- [P3] Desktop screenshot truncates the second chip title, backlog/assets/ULT-176/subtasks-branch.png: no change: the conversation side panel narrowed the card in the screenshot, and the chip truncation is existing chip behavior.
Decisions: none
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-19T17:07:26Z

---

Landing audit #327708 checked 944023f: passed.
- Criterion 1: met. extensions/backlog/test/web/board.test.ts holds the subtask test with the three {id, title} objects. The commit message records the failing run at e0cb6dc90 and the passing run at 944023f2a.
- Criterion 2: met. extensions/backlog/test/web/board.test.ts holds the test 'shows no Subtasks section for a task with no subtasks'. The commit message records that it passed before and after the change.
- Criterion 3: met. extensions/backlog/test/server.test.ts holds the test 'returns each subtask with its ID and title, as the CLI gives it'. The commit message records that it passed before and after the change, and refs.ts keeps the { id, title } subtask shape.
- Criterion 4: met. The task notes hold the running-app evidence and the Markdown image link ../assets/ULT-176/subtasks-branch.png, and the file exists in backlog/assets/ULT-176/.
- Criterion 5: met. The task notes record that selecting the ULT-151.1 chip opened the ULT-151.1 task detail on the Backlog surface.
- Criterion 6: met. The README diff names the Subtasks section and its chip in 'Task IDs in messages', and says in 'A card's marks' that Dependencies stays plain IDs and Subtasks shows each subtask as the task chip.
- Criterion 7: met. The Review section #327432 covers range e0cb6dc90..944023f2a, which ends at the submitted tip. It has only P3 findings, each with a reason for no change.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 6750d89adb0d91a7c8af37243919ffe5065f5a9e on ulti-agent-main (#24069), 2 commits.

The Subtasks section of a task detail now renders each subtask through the task ID expansion, so each known subtask shows as its task chip and selects that task. The task detail contract takes the subtasks as the CLI returns them, with an ID and a title. Fast tests prove the subtask line, the absent section for an empty list and the server subtask shape. The README describes the chip and keeps Dependencies as plain IDs. The running-app check showed the chips on ULT-151 and opened ULT-151.1 from its chip. A code review approved the tip with only P3 findings.
<!-- SECTION:FINAL_SUMMARY:END -->
