---
id: ULT-160
title: Define the levels of work items and use them in refinement
status: To refine
assignee: []
created_date: '2026-12-18T01:35:46Z'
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
