---
id: ULT-136
title: Add a field to the Start branch dialog for extra instructions
status: In progress
assignee: []
created_date: '2026-12-15T21:32:41Z'
updated_date: '2026-12-15T21:56:23Z'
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
- [ ] #1 The dialog shows a text area labelled `Extra instructions (optional)` below the Model controls. Check: one fast test in `extensions/backlog/test/web/branch-start.test.ts` renders the dialog and finds the text area with its label and an empty value.
- [ ] #2 Each opening starts with the field empty. Check: one fast test in the same file types text, closes the dialog, opens it again, and finds the field empty.
- [ ] #3 An empty field or a field with only spaces and line breaks sends `Start work on ledger task <id>.` and the rest of the request as today. Check: one fast test in the same file checks the exact `text` and the request for both fields; the unchanged existing request test also passes on the base revision.
- [ ] #4 Text in the field becomes the end of the branch's first input: `Start work on ledger task <id>.`, then a blank line, then the typed text without outer whitespace and with inner line breaks kept. Check: one fast test in the same file types two lines with leading and trailing spaces, clicks Start, and reads the exact `text` argument.
- [ ] #5 A failed start keeps the typed text in the field. Check: one fast test in the same file rejects the start, and the dialog stays open with the typed text.
- [ ] #6 The built dialog matches the approved mock: the text area sits after Model in the input frame with three rows, and at 390x844 Start is inside the viewport. Check: a browser screenshot of the built dialog at 390x844 and at desktop width, next to `../assets/ULT-136/start-branch-dialog-phone.png` and `../assets/ULT-136/start-branch-dialog-desktop.png`.
- [ ] #7 `extensions/backlog/README.md` explains the Extra instructions field and that its text follows the start sentence in the branch's first input. Check: read the "Starting a branch from the board" section and confirm both.
- [ ] #8 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

placeholder
<!-- SECTION:NOTES:END -->
