---
id: ULT-87
title: Set the task type when you create a task on the board
status: To refine
assignee: []
created_date: '2026-12-11T02:13:52Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
