---
id: ULT-136
title: Add a field to the Start branch dialog for extra instructions
status: Done
assignee: []
created_date: '2026-12-15T21:32:41Z'
updated_date: '2026-12-15T22:10:44Z'
labels:
  - backlog
  - ui
milestone: m-0
dependencies: []
priority: medium
ordinal: 169000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Add a task to the backlog and start a refinement to add a input box to the start branch in the backlog so I can input extra instructions for the branch that is starting. For example, if a task was refined a while ago and has been changing, I can put a message saying the this thing might have drifted, check it before implementation, as an example."
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The dialog shows a text area labelled `Extra instructions (optional)` below the Model controls. Check: one fast test in `extensions/backlog/test/web/branch-start.test.ts` renders the dialog and finds the text area with its label and an empty value.
- [x] #2 Each opening starts with the field empty. Check: one fast test in the same file types text, closes the dialog, opens it again, and finds the field empty.
- [x] #3 An empty field or a field with only spaces and line breaks sends `Start work on ledger task <id>.` and the rest of the request as today. Check: one fast test in the same file checks the exact `text` and the request for both fields; the unchanged existing request test also passes on the base revision.
- [x] #4 Text in the field becomes the end of the branch's first input: `Start work on ledger task <id>.`, then a blank line, then the typed text without outer whitespace and with inner line breaks kept. Check: one fast test in the same file types two lines with leading and trailing spaces, clicks Start, and reads the exact `text` argument.
- [x] #5 A failed start keeps the typed text in the field. Check: one fast test in the same file rejects the start, and the dialog stays open with the typed text.
- [x] #6 The built dialog matches the approved mock: the text area sits after Model in the input frame with three rows, and at 390x844 Start is inside the viewport. Check: a browser screenshot of the built dialog at 390x844 and at desktop width, next to `../assets/ULT-136/start-branch-dialog-phone.png` and `../assets/ULT-136/start-branch-dialog-desktop.png`.
- [x] #7 `extensions/backlog/README.md` explains the Extra instructions field and that its text follows the start sentence in the branch's first input. Check: read the "Starting a branch from the board" section and confirm both.
- [x] #8 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

The Start branch dialog always sends the same first input to the new branch: `Start work on ledger task ULT-n.`. The user cannot add a message for this start, such as a reminder that a task refined some time ago may have drifted. The user must write that message after the branch starts.

**Why:** "Add a task to the backlog and start a refinement to add a input box to the start branch in the backlog so I can input extra instructions for the branch that is starting. For example, if a task was refined a while ago and has been changing, I can put a message saying the this thing might have drifted, check it before implementation, as an example." Success: the branch reads the extra instructions at the start.

### Outcome

The Start branch dialog has an optional Extra instructions field. Its text is part of the branch's first input.

### Approach

Add an optional text area to `StartBranchSession` in `extensions/backlog/actions.tsx`, after the Model controls. It uses the New task description field's look: the dialog's `input` frame, three rows (`min-h-16`), vertical resize, and the placeholder `Anything the branch should know before it starts`. The label is `Extra instructions (optional)`. The approved look is the mock at 390x844 in ![start-branch-dialog-phone.png](../assets/ULT-136/start-branch-dialog-phone.png) and at desktop width in `../assets/ULT-136/start-branch-dialog-desktop.png`.

When the trimmed text is not empty, Start sends one `text` with `Start work on ledger task ULT-n.`, a blank line, and the trimmed text. Otherwise it sends the current text unchanged. `lineage.startBranch` already takes any `text` and uses it as the branch's prompt. The dialog mounts at each opening, so the field starts empty.

### Scope

**Size:** small change, one extension, `extensions/backlog`.

**Non-goals:**
- Do not store the extra instructions in the ledger, in branch settings, or on the task.
- Do not change the `branch` tool, the composer's Branch mode, or `lineage.startBranch`.
- Do not add the field to the task details or another surface.
- Do not keep the text for the next opening of the dialog.
- Do not add attachments or mentions to the field.

**Files:**
- `extensions/backlog/actions.tsx`: the field in the dialog and the assembled start text.
- `extensions/backlog/test/web/branch-start.test.ts`: the cases for the field and the start text.
- `extensions/backlog/README.md`: the field and the start text in the dialog section.

**Related tasks:**
- ULT-14 Edit a task from the Backlog board: it changes the same `actions.tsx` dialogs later. No order is needed.

### Decisions

1. The dialog gets an optional text area labelled `Extra instructions (optional)`, below the Model controls, in the New task description's look. [user, card 2477]
2. The typed text goes at the end of the branch's first input, after `Start work on ledger task ULT-n.` and a blank line. It is not stored in the ledger or in branch settings. [user, card 2477]

### Choices I made

- The field trims leading and trailing whitespace and keeps line breaks inside. A text of only spaces or line breaks adds nothing, as an empty field does. Reason: `lineage.startBranch` trims the prompt, and a blank paragraph adds no instruction.
- The empty field shows the placeholder `Anything the branch should know before it starts`. Reason: it says what the optional field is for, in the style of the New task description field.

**Post-landing checks:** none.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #248000. Decision [user, card 2475]: the Start branch dialog gets an optional text area labelled `Extra instructions (optional)`, below the Model controls, in the New task description's look. Its text goes at the end of the branch's first input, as a second paragraph after `Start work on ledger task ULT-n.`. It is not stored in the ledger or in branch settings, and the field starts empty at each opening. The approved mock is `start-branch-dialog-phone.png` at 390x844 (and `start-branch-dialog-desktop.png`).

Facts checked in the code: `StartBranchSession` in `extensions/backlog/actions.tsx` sends `Start work on ledger task ${task.id}.` as `text` to `lineage.startBranch`; `lineage/server.ts` trims `text` and uses it as the branch's prompt. The README sentence about the start text (line 84) needs the field. `extensions/backlog/skills/ledger/SKILL.md` does not name the start text. No design document conflicts. Related, no order: ULT-14 (Edit a task from the Backlog board), which changes the same `actions.tsx` dialogs.

Approved by the user on 2026-12-15 in #248000 (card 2478). The approved mocks are attached as `../assets/ULT-136/start-branch-dialog-phone.png` and `../assets/ULT-136/start-branch-dialog-desktop.png`.

Refinement review: independent review skipped, because the change is one module, `extensions/backlog`, and one field on the dialog's existing request; the behavior is settled by the approved mock and the code facts. Final criteria check: criteria 1 to 5 each name one fast test at the dialog boundary in the existing web suite; each fails before the change, except the unchanged existing empty-field request test, which passes on the base revision. Criterion 6 is a screenshot observation, obtainable before submission from a browser run as ULT-34.13 did. Criterion 7 is an observation of the README. Criterion 8 is the standard review criterion. No criterion needs a post-landing check. Documentation check: `extensions/backlog/README.md` holds the dialog's behavior and is in the Files list with criterion 7; no design or architecture document holds the start text, the ledger skill names no start text, no settings key changes, and no lasting design decision is left out.

Implementation evidence, branch ultimate/2d418b-250140, commit 1395e5bf6 (base 6b55b86db).

Failing run: `pnpm test --run extensions/backlog/test/web/branch-start.test.ts` on base 6b55b86db with the new tests added: 5 failed (each "no Extra instructions field"), 22 passed. Passing run: same command at 1395e5bf6: 27 passed. `pnpm test --run extensions/backlog/`: 177 passed in 8 files. `pnpm exec vp check --no-fmt extensions/backlog/actions.tsx extensions/backlog/test/web/branch-start.test.ts`: no warnings, lint errors or type errors. Mutation: `pnpm test:mutation --mutate extensions/backlog/actions.tsx:620-620,679-683,686-686,793-802 --testFiles extensions/backlog/test/web/branch-start.test.ts --ignoreStatic`: 6 killed, 0 survived, 0 no coverage. The first run had one survivor (StringLiteral on the textarea className at actions.tsx:795); an assertion on the class in the first new test fixed it and the re-run killed all 6.

Criterion 1: met. Test `shows an empty Extra instructions text area labelled below the Model controls` in `extensions/backlog/test/web/branch-start.test.ts:834` (fails on base, passes at 1395e5bf6) asserts one label with `htmlFor="backlog-start-branch-extra"` and text `Extra instructions (optional)`, an empty value, `rows` 3, and that the field renders after the Model group.
Criterion 2: met. Test `starts each opening with an empty Extra instructions field` (:851) types text, presses Cancel, remounts, reopens and finds the value empty (fails on base, passes at 1395e5bf6).
Criterion 3: met. Test `sends only the start sentence when Extra instructions holds no text or only whitespace` (:863) types spaces and line breaks and asserts the exact start request `{text: 'Start work on ledger task ULT-1.', settings: {task: 'ULT-1'}, path: '/project/src'}` (fails on base, passes at 1395e5bf6). The unchanged existing test `sends the agreed request: the task text, its ID as the task setting, the shown folder, no starter` passed on base 6b55b86db (in the 22 passed) and at 1395e5bf6.
Criterion 4: met. Test `appends the trimmed Extra instructions after a blank line, keeping inner line breaks` (:878) types two lines with outer spaces and asserts the exact `text` `Start work on ledger task ULT-1.\n\nThe task may have drifted since it was refined.\nCheck it against the code first.` (fails on base, passes at 1395e5bf6).
Criterion 5: met. Test `keeps the typed Extra instructions when the start fails` (:893) rejects the start, asserts the shown reason and the kept value `Check it before implementation.` (fails on base, passes at 1395e5bf6).
Criterion 6: met. Built dialog screenshots from a throwaway e2e on a faux server with Chromium on this worktree, deleted after the run: 390x844 field box x 41, y 565.5, width 308, height 96; Start box x 292.75, y 698.5, width 56.25, height 32, bottom 730.5 inside 844. Desktop 1280x900: field box x 457, y 582.8125, width 366, height 81.375; Start bottom 733.2 inside 900. No page errors. The text area sits after Model, in the input frame with three rows, next to the approved mocks start-branch-dialog-phone.png and start-branch-dialog-desktop.png. ![built Start branch dialog at 390x844](../assets/ULT-136/built-start-branch-dialog-phone.png) ![built Start branch dialog at desktop width](../assets/ULT-136/built-start-branch-dialog-desktop.png)
Criterion 7: met. Read `extensions/backlog/README.md`, "Starting a branch from the board": the Extra instructions paragraph describes the field, its placeholder and its three rows; the Start paragraph says the text follows the start sentence in the branch's first input after a blank line.
Criterion 8: met by the Review section below.

Drift and scope: none. Changed files are `extensions/backlog/actions.tsx`, `extensions/backlog/test/web/branch-start.test.ts` and `extensions/backlog/README.md`, all inside the task's Files areas. The throwaway screenshot test was deleted and not committed.

Review, #250696, range 6b55b86db8e5bb59ed999e778872c51eb9566cea..1395e5bf6b255a416da16ec0440ce172c14c46e9: APPROVED
- [P3] No assertion on the placeholder text, extensions/backlog/test/web/branch-start.test.ts:834-849: no change: non-blocking, and the mutation run reported no survivor on the placeholder line.
Decisions: none
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-15T22:06:01Z

---

Landing audit #250787 checked 1395e5b: passed.
- Criterion 1: met. The notes record `pnpm test --run extensions/backlog/test/web/branch-start.test.ts` with 5 failed on base 6b55b86db and 27 passed at 1395e5bf6. The test `shows an empty Extra instructions text area labelled below the Model controls` asserts the label `Extra instructions (optional)`, the empty value, rows 3, and the order after the Model group.
- Criterion 2: met. The test `starts each opening with an empty Extra instructions field` in the same file types text, cancels, remounts, reopens and finds the field empty; the notes record it failed on base and passed at 1395e5bf6.
- Criterion 3: met. The test `sends only the start sentence when Extra instructions holds no text or only whitespace` checks the exact start request with whitespace-only input. The unchanged existing request test also passed on base 6b55b86db (22 passed) and at 1395e5bf6.
- Criterion 4: met. The test `appends the trimmed Extra instructions after a blank line, keeping inner line breaks` asserts the exact `text` with the start sentence, a blank line, and two trimmed lines with the inner break kept; the notes record it passed at 1395e5bf6.
- Criterion 5: met. The test `keeps the typed Extra instructions when the start fails` rejects the start and asserts the dialog stays open with the reason and the kept value; the notes record it passed at 1395e5bf6.
- Criterion 6: met. The notes give the measurements at 390x844 (Start bottom 730.5 inside 844) and at 1280x900, and hold Markdown image links to `built-start-branch-dialog-phone.png` and `built-start-branch-dialog-desktop.png`. Both files exist in `backlog/assets/ULT-136/` next to the approved mocks.
- Criterion 7: met. The README diff adds the Extra instructions paragraph and states that the trimmed text follows the start sentence in the branch's first input after a blank line, and that each opening starts with an empty field.
- Criterion 8: met. `Review, #250696, range 6b55b86db8e5bb59ed999e778872c51eb9566cea..1395e5bf6b255a416da16ec0440ce172c14c46e9: APPROVED` covers the submitted tip. Its only finding is P3, with `no change: non-blocking, and the mutation run reported no survivor on the placeholder line`.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as ede0d1d4e7baab00cafe6d2c9270828202287da1 on ulti-agent-main (#24069), 2 commits.

The Start branch dialog now has an optional Extra instructions text area below the Model controls. When it holds text, the dialog sends the start sentence, a blank line, and the trimmed text with inner line breaks kept; an empty or whitespace-only field sends the start sentence alone, and a failed start keeps the typed text. The notes record failing and passing runs of the five new fast tests, the full backlog fast suite, the check command, the mutation run, and screenshots at phone and desktop width next to the approved mocks. The README documents the field and the start text. The recorded review covers the tip. The landing and push have not happened yet.
<!-- SECTION:FINAL_SUMMARY:END -->
