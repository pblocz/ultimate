---
id: ULT-75
title: Triage the whole backlog in a broad first pass
status: To refine
assignee: []
created_date: '2026-12-09T02:31:49Z'
labels:
  - backlog
  - skills
  - workflow
milestone: m-0
dependencies: []
ordinal: 90000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words from #57808: "Okay, let's call it backlog triage then. So I was thinking, yeah, to implement some kind of dedicated triage skill and maybe later an automation that will do this first pass of of identifying potentially outdated tasks, linking tasks to one another, like the refinement skill already has a first step that is milestone and relationship, so this one triage can also add that, adjust any Dependencies and blockers may even do a first pass on adding some details to the task that will be validated later."

The user's words on the output: "So it should be as a hands-off thing, it should be recording on the task itself as on the node as a proposal. So it can be reviewed during the refinement Think of it as the durable storage of this triage is going to be stored on the task itself." The word "node" reads as "note".

## Problem

Refinement is deep and single. It reads one task, asks its decisions and asks for an approval. Nothing reads the whole ledger. So a task can hold a false premise for weeks, because only the task that someone picks gets read.

Two examples from the board today. ULT-31 says "The skill is not in the extension: it is the project skill", and `extensions/backlog/skills/ledger/SKILL.md` is tracked in the extension now. ULT-56 covers related code for a newly created task only.

## The process as agreed

One broad pass over every open task, in two levels of cost. First, the frontmatter of every task: ID, title, status, milestone, labels, dependencies, parent and dates. Then a full read of the descriptions that the first level flags.

The checks in this task:

- Shape: near duplicate tasks; a task with no milestone; a task with no labels; a dependency on a Done task; a dependency cycle; a parent that is Done; a Done task with unchecked criteria; a title that disagrees with the description.
- Relationships: a related task without a link; a dependency in the wrong direction; a missing order requirement; a milestone that does not fit; two tasks that are one outcome; one task that is three; the next task to start in each milestone.
- Code scope, for a task whose description names a path or a symbol: each path exists; each symbol is still there; the folder around the file, and the tests beside it; the number of owner folders that the paths span; a premise that died, such as "X is missing" when X is present.

The line that divides triage from refinement: a fact is not a decision. Triage adds facts and flags. Refinement asks the user and decides.

Not in this task:

- The why, the cuts, the non-goals, the decisions and the acceptance criteria. Each one is a decision.
- A write to the ready-task sections of a task. The proposal lands in the note only.
- A question to the user. The pass is hands-off.
- A status change.

## Output: the note on the task

The durable storage of the pass is the task itself. The pass adds one note to the task, one line per proposal, with the evidence for each. Refinement reads that note and settles each proposal.

A note is a ledger write and a commit, so a pass over 46 open tasks can make up to 46 commits. A task with no proposal gets no note.

## Open for refinement

1. Placement. ULT-8, ULT-56 and ULT-67 already hold parts of this work. ULT-56 claims an additive pre-refinement section on the task, and ULT-67 runs the relationship and milestone check inside refinement. Decide if this task owns the whole-list pass and those two stay per task, or if this task becomes their parent.
2. The count: how many tasks one pass reads, and how it selects them.
3. The trigger: the user asks, or an automation runs it. ULT-8 explores the automation.
4. Staleness without a checkable premise, such as "a later task supersedes this one". That check needs a full read of each description.

No acceptance criteria yet. This task is in `To refine`.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
