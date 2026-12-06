---
id: ULT-34.7
title: Audit the process and the criteria in a landing gate
status: To refine
assignee: []
created_date: '2026-12-06T14:04:21Z'
updated_date: '2026-12-06T16:29:36Z'
labels:
  - workflow
milestone: m-0
dependencies:
  - ULT-34.2
  - ULT-34.5
  - ULT-34.6
parent_task_id: ULT-34
priority: medium
type: feature
ordinal: 41000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Part of the scoped task workflow (parent task, decisions 8 to 10).

The user's words: "trigger a quick agent as the first step of landing, not to review the code, but to assess if the process was fulfilled and that the acceptance criteria were met."

Outcome: a landing gate refuses a submission whose task process is not complete, and returns the reasons to the branch.

Known scope:
- Code checks: the task was approved (`To implement`, then `In progress`), and each scope change cites an ask the user answered.
- A small, fast, read-only agent checks two questions separately: does the evidence prove each criterion, and does each change serve a criterion.
- It reads the task, the commit list and the diff stat. It does not review code quality.
- A fail returns its reasons like a failed check. The override from ULT-34.6 applies.

Refine this task before implementation.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
