---
id: ULT-56
title: Gather the details of a new task automatically, before refinement
status: To refine
assignee: []
created_date: '2026-12-07T00:30:25Z'
updated_date: '2026-12-07T00:34:34Z'
labels:
  - ledger
  - workflow
  - automations
milestone: m-0
dependencies: []
ordinal: 67000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "The idea right now is that we have a refinement skill that is pretty thorough and it goes point by point on the open question refining the task. I want to do a pre-refinement step. That is an automated step. So basically when I create a task, it should go find, gather all the details about it, like code related, potential related tasks, potential questions, etc. and then record all this. This should be additive, so it should be added as its own custom section that is pre-refinement, so it can be refined and verified during the proper refinement."

## Problem

Refinement does the gathering and the deciding in the same step. The refinement branch reads the system and asks each open question to the user. The user wants a light step before it, so the facts are already on the task when the real refinement starts.

## What the user asked for

- An automated step that runs when a task is created.
- It finds the details of the task: related code, potentially related tasks, potential questions.
- It records them on the task.
- The record is additive: its own custom section, named pre-refinement.
- The proper refinement reads that section, refines it, and verifies it.

No acceptance criteria yet. This task is in `To refine`.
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
Check these during refinement.

**Trigger.** No automation event says "a task was created". The events are `workspaces.landed`, `workspaces.check`, `health.changed`, `models.login-changed`, `update.applied`, `update.refused`, `cloud.backup`, `lineage.branched`, `conversations.compacted` and `automations.escalated`. The backlog extension emits no event, and its `refs.ts` has actions only. The automated step needs one of these:
1. It runs in the conversation or branch that creates the task.
2. A watched script polls the ledger and fires an automation with the `ask` trigger.
3. A new task adds a `backlog.task.created` event to the backlog extension.

**Related tasks, not refined yet.** ULT-34.5 (branch and task link), ULT-34.10 (board button that starts the branch), ULT-31 (ledger skill moves to the extension and documents the flow).

**Already done, and the step uses them.** ULT-34.11 gives the write path for the description, so a section can be appended. ULT-34.3 is the refinement skill; the extension README says refinement writes the spec into the plan field and keeps the description as the idea in the user's words.

**Fields the section can use.** `TaskDetail` has `description`, `acceptanceCriteria`, `definitionOfDone`, `implementationPlan`, `implementationNotes`, `comments` and `finalSummary`. The `backlog` tool `edit` writes the description, the notes (appended) and the plan (replaced).
<!-- SECTION:NOTES:END -->
