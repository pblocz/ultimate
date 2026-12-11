---
id: ULT-87
title: Set the task type when you create a task on the board
status: Done
assignee: []
created_date: '2026-12-11T02:13:52Z'
updated_date: '2026-12-11T03:39:26Z'
labels: []
milestone: m-0
dependencies: []
ordinal: 102000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Let a person give a task its type when they create it on the board. The follow-up to ULT-38 (the type chip on the card).

Today the board's New task form takes a title, a description, a status and a milestone. It has no Type field, so a task created on the board has no type, and its card shows no type chip. A type comes only from a conversation that writes it (refinement records one) or from the CLI. 44 of the 96 tasks in the ledger have no type.

The ledger reports its configured types with `backlog config get types` (bug, feature, enhancement, task, chore, docs, spike, epic). The board's createTask action passes six options to the CLI and none of them is the type.

The form should offer the configured types and pass the chosen one to createTask, which adds `--type`. The color map and the chip that show the type on a card are in ULT-38 and do not change here.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The board read returns the ledger's configured types, including a type that is not one of the eight defaults. Check: `pnpm test extensions/backlog/`, in the board read case.
- [x] #2 The New task dialog lists None and then the configured types in the ledger's order. Check: `pnpm test:e2e extensions/backlog/`, in the board write case that opens the dialog.
- [x] #3 A task created with a type holds that type in the ledger. Check: the same suite reads the created task's file.
- [x] #4 A task created with Type left at None holds no type. Check: the same suite.
- [x] #5 Type and Status share a row, and Milestone has its own full-width row below. Check: a screenshot of the dialog from the e2e run, next to `new-task-dialog.png`.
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

A person who creates a task on the Backlog board cannot say what kind of work it is. The New task dialog takes a title, a description, a status and a milestone, and the `createTask` action sends those four to the Backlog CLI. The CLI accepts a type with `--type`, but the board never sends one. So a task started on the board has no type, and 45 of the 98 tasks in the ledger have none.

**Why:** "Let a person give a task its type when they create it on the board." Success: a task started on the board carries its type from the start, and the card shows the type chip that ULT-38 adds.

### Outcome

The New task dialog offers the ledger's configured types in a Type select, and a task created from the dialog holds the type it names.

### Approach

The board read gains the configured types, read with `backlog config get types` next to the statuses, so a project's own type reaches the form without a source change. The board cache already keys on the ledger revision, and that revision includes `config.yml`, so a changed type list is read again. The dialog fills a Type select from that list, with None first, and `createTask` passes the choice to the CLI with `--type`. Type sits beside Status, and Milestone takes its own full-width row. The approved look is `backlog/assets/ult-87/new-task-dialog.png`.

### Scope

**Size:** small change. One folder.

**Non-goals:**
- Do not show the type on a card or in the task view. ULT-38 "Show the task type as a badge on a Backlog card" owns the chip.
- Do not change the type of an existing task. ULT-14 "Edit a task from the Backlog board" owns the edit form.
- Do not change the `backlog` tool. Its `create` and `edit` already take `type`.
- Do not add a Type filter, a group or a column to the board.

**Files:**
- `extensions/backlog/refs.ts`: the type list of the board read, and the type of the create input.
- `extensions/backlog/server.ts`: the board read returns the types, and `createTask` passes `--type`.
- `extensions/backlog/actions.tsx`: the Type select in the New task form, beside Status, with Milestone on its own row.
- `extensions/backlog/web.tsx`: the dialog gets the types from the board.
- `extensions/backlog/README.md`: the `createTask` signature and the fields that the board read returns.
- `extensions/backlog/test/`: the board read case and the board write e2e case.

**Related tasks:**
- ULT-38 "Show the task type as a badge on a Backlog card": it adds the type to the board read and draws the chip that shows this type. The two tasks touch the same files and need no order.

### Decisions

1. The place of the Type field: beside Status, with Milestone on its own full-width row. Rejected: one row of three fields, because each field is 117 px wide at dialog width and 100 px at phone width, where "enhancement" is cut. [user]

### Choices I made

- The select starts at None, as the Milestone select does: a create that ignores it records no type, so the current flow does not change.
- The options show the ledger's words in lowercase, as the Status select shows its statuses.
- The list is part of the board read, not a new action: the dialog opens from the board's data, and one read is enough.
- The select is never empty: a ledger with an empty type list gets the CLI's default list, because the CLI prints its defaults.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Refinement 2026-12-11, approved in #107095

Approved by the user on 2026-12-11 in #107095.

The approved mock is `backlog/assets/ult-87/new-task-dialog.png`: the dialog with Type beside Status, at dialog width and at phone width.

Rejected: one row of three fields (Type, Status, Milestone), because each field is 117 px at dialog width and 100 px at phone width, where "enhancement" is cut.
Rejected: Type on its own full-width row above Status and Milestone, because it adds a row and leaves a long milestone title in half the width.

Facts checked while refining:
- `backlog config get types` prints the configured list, a project's own types included, and the CLI accepts exactly those with `--type`; a ledger with an empty `types` list gets the CLI's default seven.
- The board read caches by ledger revision, and the revision includes `config.yml`, so a changed type list is read again.
- The ledger held 98 tasks, 45 of them without a type, at 2026-12-11.

Follow-up to ULT-38 "Show the task type as a badge on a Backlog card". No dependency and no milestone change.

## Implementation 2026-12-11

The New task dialog offers Type beside Status, and Milestone on its own full-width row. The board read returns `types`, read with `backlog config get types`, and `createTask` passes a chosen type with `--type`.

Evidence, on the implementation branch:

- Criterion 1: `pnpm test extensions/backlog/` passed, 67 tests. The board read case returns `types: ['bug', 'feature', 'migration']`, in the ledger's order, with `migration` outside the CLI's seven defaults.
- Criterion 2: `pnpm test:e2e extensions/backlog/` passed, 23 tests. The dialog's Type select lists `None`, `enhancement`, `bug`, `migration`, the order the test ledger configures.
- Criterion 3: the same e2e test reads `backlog/tasks/task-2 - Ship-the-board-writes.md` and finds `type: enhancement`.
- Criterion 4: the same e2e test creates a task with Type left at None and finds no `type` line in its file.
- Criterion 5: the dialog at 1280 px and at 390 px. The screenshot from the e2e run is [board-new-task-dialog.png](assets/ult-87/board-new-task-dialog.png), and at phone width [board-new-task-dialog-phone.png](assets/ult-87/board-new-task-dialog-phone.png), next to the approved `new-task-dialog.png` in the same folder.

`pnpm check` passed: format, lint, types, import boundaries, the extension graph and the Pi couplings.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 0e73838da7f8a6d8488248d79e3342567ed05d43 on main (#30170), 1 commits.

- Override for backlog.audit: Every finding names a path outside the ULT-87 Files list, and each one is the local ulti-agent-main merged into src at the lander's instruction after the previous submit ("Merge local ulti-agent-main of src into your workspace's src, resolve, verify and submit again"). The merge commit is d82367be, its second parent is 818b0488, and those paths are other tasks' code, tests, ledger records and screenshots, not ULT-87 work. The ULT-87 change is the eight files the Files list names, plus the two backlog/assets/ult-87 dialog screenshots. pnpm check, pnpm test extensions/backlog/ (71 passed) and pnpm test:e2e extensions/backlog/ (24 passed) ran on the merged tree.

The New task dialog now offers Type beside Status, with Milestone on its own full-width row. The board read returns the ledger's configured types from `backlog config get types`, and `createTask` passes a chosen type with `--type`, and sends no type for None. Evidence: `pnpm test extensions/backlog/` returned `types: ['bug', 'feature', 'migration']` in the ledger's order, with `migration` outside the CLI defaults. `pnpm test:e2e extensions/backlog/` read the dialog options as None, enhancement, bug, migration, found `type: enhancement` in the created task file, and found no type line for a create left at None. The e2e run wrote the dialog screenshots at 1280 px and 390 px beside the approved mock, and both match it. The checks ran again on the merged tree: 71 unit tests and 24 e2e tests passed. Limit: the two screenshots are noted as `assets/ult-87/...`, which may not resolve from `backlog/tasks/`, where other tasks use `../assets/...`. The 29 changed files outside the Files list arrived with the merge of the local `ulti-agent-main` into `src`, as the lander instructed, and the override reason accepts them.
<!-- SECTION:FINAL_SUMMARY:END -->
