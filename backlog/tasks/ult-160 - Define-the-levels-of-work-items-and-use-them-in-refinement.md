---
id: ULT-160
title: Define the levels of work items and use them in refinement
status: To refine
assignee: []
created_date: '2026-12-18T01:35:46Z'
updated_date: '2026-12-18T10:16:43Z'
labels:
  - ledger
  - skills
milestone: m-0
dependencies: []
type: enhancement
ordinal: 194000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "I think we have not formalized a process to define an epic, a feature, etc. ... I was thinking that maybe we should look at the original investigation where we found those enterprise processes and frameworks and go back and how they define like epic feature task etc so we can use that as our own framework so maybe during refinement of a task right now we are kind of doing it in terms of sizing but just having a framework in front of it. So we refine a task and we decide, oh, this is very high level and it's going to involve a lot of steps. So let's divide this into multiple tasks and that also guides how we are deciding to do the refinement."

## Problem

The ledger configures these types: bug, feature, enhancement, task, chore, docs, spike, epic. No skill or document defines what each level means or when a task becomes an epic with child tasks. Today the `refine-task` skill sizes the work as `small change` or `one branch`, and it proposes a follow-up task when work does not fit. The choice of level, and the split into several tasks, has no framework.

## Source

`backlog/docs/investigations/doc-1 - Task-template-quality-investigation.md` (doc-1) gathered the frameworks for the parts of a ready task. It touches the levels of work in a few places only: story mapping (activity, task, story), the Jira hierarchy of epic, story and subtask, the Spec Kit layers (constitution, spec, plan, tasks), and the spike. It holds no definition of epic, feature or task.

Source conversation: #295807.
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
Checked the documentation of the parent repository on 2026-12-18 for a definition of the levels of work items. `/repo/docs/` (agent core, installation limits, mutation testing, nightly mutation, prompt context, reply clarity, skills and extensions), `/repo/src/docs/` (including `workflow.md` and the architecture pages) and `/repo/plans/` hold no definition of epic, feature or task, and no rule for the choice of type or for a split. The only rule is in `/workspace/AGENTS.md`: "A parent that groups work has type `epic`." The `triage-task` skill reads the children of an epic and the `branch-work` skill mentions an epic, but neither defines the levels.

Refinement in progress, #296700. User direction (card 2896): the levels and the flow go together. The task must say how the levels are used in refinement, based on evidence of what works and what does not, from the project's own investigation notes on the refinement process and from outside sources. The user's idea: a refinement starts as a planning step. If the refinement finds the work too big, the task stays high level, the refinement creates the child tasks, and a later refinement refines each child. The levels question (epic > task, three levels, or levels plus kind definitions) is open until the investigation reports.
<!-- SECTION:NOTES:END -->
