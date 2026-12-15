---
id: ULT-136
title: Add a field to the Start branch dialog for extra instructions
status: To refine
assignee: []
created_date: '2026-12-15T21:32:41Z'
updated_date: '2026-12-15T21:38:27Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #248000. Decision [user, card 2475]: the Start branch dialog gets an optional text area labelled `Extra instructions (optional)`, below the Model controls, in the New task description's look. Its text goes at the end of the branch's first input, as a second paragraph after `Start work on ledger task ULT-n.`. It is not stored in the ledger or in branch settings, and the field starts empty at each opening. The approved mock is `start-branch-dialog-phone.png` at 390x844 (and `start-branch-dialog-desktop.png`).

Facts checked in the code: `StartBranchSession` in `extensions/backlog/actions.tsx` sends `Start work on ledger task ${task.id}.` as `text` to `lineage.startBranch`; `lineage/server.ts` trims `text` and uses it as the branch's prompt. The README sentence about the start text (line 84) needs the field. `extensions/backlog/skills/ledger/SKILL.md` does not name the start text. No design document conflicts. Related, no order: ULT-14 (Edit a task from the Backlog board), which changes the same `actions.tsx` dialogs.
<!-- SECTION:NOTES:END -->
