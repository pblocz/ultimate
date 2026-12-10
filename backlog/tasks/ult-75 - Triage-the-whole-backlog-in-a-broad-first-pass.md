---
id: ULT-75
title: Triage the whole backlog in a broad first pass
status: To refine
assignee: []
created_date: '2026-12-09T02:31:49Z'
updated_date: '2026-12-09T20:04:32Z'
labels:
  - backlog
  - skills
  - workflow
milestone: m-0
dependencies: []
ordinal: 90000
complexity: 3
effort: 3
uncertainty: 4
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Triage 2026-12-09, checked at 82edf0dc

Origin: #57808, "Okay, let's call it backlog triage then. So I was thinking ... to implement some kind of dedicated triage skill and maybe later an automation that will do this first pass ...", and "So it should be as a hands-off thing, it should be recording on the task itself as on the node as a proposal. So it can be reviewed during the refinement" (entry 74175, `ultimate.entries(57808, { before: 74190 })`). Created in cd18ee2d. Siblings: none.

Record: type none; no criteria and no plan; 4 open points in the task.

Estimate: complexity 3, effort 3, uncertainty 4; likely split.
- The change touches `extensions/backlog/skills/triage-task/` (the skill and its script) and the untracked draft at `/home/node/.ultimate/skills/triage-task/`, which is two owner folders. All 4 open points need the user.

Claims tested:
- "Nothing reads the whole ledger": false. Evidence: `grep -n -i 'milestone\|relationship' extensions/backlog/skills/refine-task/SKILL.md` prints line 46, "Read the board with `ultimate.action('backlog', 'board')`: it lists the statuses, the tasks and the milestones"; and `grep -l '^## Triage' backlog/tasks/*.md | wc -l` returns 41, so a broad first pass already runs on this board, one task at a time.
- "a pass over 46 open tasks can make up to 46 commits": false today. Evidence: `grep -h '^status:' backlog/tasks/*.md | sort | uniq -c` prints 47 "To refine" and 41 "Done", so the board holds 47 open tasks.
- "`extensions/backlog/skills/ledger/SKILL.md` is tracked in the extension now": holds. Evidence: `git ls-files extensions/backlog/skills/` lists that file.
- "ULT-31 says 'The skill is not in the extension: it is the project skill'": holds. Evidence: `grep -n 'is not in the extension'` on the ULT-31 task prints line 26 with that sentence; its own triage note at line 54 already marks the sentence false.
- "ULT-56 covers related code for a newly created task only": holds. Evidence: `sed -n '1,40p'` of the ULT-56 task prints "An automated step that runs when a task is created."
- "ULT-8, ULT-56 and ULT-67 already hold parts of this work": holds. Evidence: ULT-67 holds `status: Done`, and `extensions/backlog/skills/refine-task/SKILL.md:58` holds the section "Check the relationships and the milestone".
- "No acceptance criteria yet. This task is in `To refine`": holds. Evidence: the task-context script prints `RECORD: criteria 0/0 checked; Definition of Done 0/4 checked; plan no` and `status: To refine`.
- Title: the title and the description agree.

Paths checked: `extensions/backlog/skills/ledger/SKILL.md`, `extensions/backlog/skills/refine-task/SKILL.md`, `extensions/backlog/skills/`.

Context:
- Today: `extensions/backlog/skills/` holds only `ledger` and `refine-task`, and `git ls-files | grep -i triage` lists only this task file. A triage skill does exist outside the checkout, at `/home/node/.ultimate/skills/triage-task/SKILL.md` with `scripts/task-context.mjs`; `git log` shows 42 commits named "Ledger: triage", and 41 tasks hold a `## Triage` note.
- ULT-8 (To refine) leaves the automation to itself and the pass to this task: "ULT-75 (To refine) leaves the automation to this task: 'The trigger: the user asks, or an automation runs it. ULT-8 explores the automation.'"
- Decided: "it should be recording on the task itself as on the node as a proposal. So it can be reviewed during the refinement" (#57808, entry 74175).
- related: ULT-56, the same pre-refinement gathering step with a different unit (one new task, not the whole board).
- related: ULT-8, the automation trigger around ledger tasks; this task holds the pass itself.
- related: ULT-67 (Done), the relationship and milestone check, which now runs inside refinement and not on the whole board.
- Milestone: m-0 "Backlog extension"; it fits, because ULT-56, ULT-67 and ULT-31 in it share the owner folder `extensions/backlog` and the subject of this task.

Suggestions:
- type: `feature`, because the task has no type and the configured types hold `feature` for a new capability; it becomes an `epic` only if the user approves the parent option in open point 1.

Questions for the user:
- The draft skill at `/home/node/.ultimate/skills/triage-task/` and its 41 `## Triage` notes already do this pass. Is that draft the work of this task, so the task is now to land it in `extensions/backlog/skills/`, or does this task start a new design? The code and the ledger do not record who wrote the draft or which task holds it.
- The draft writes a note even when a task has no proposal (Step 8: "If the task has nothing to report, still write the note"), and this task says "A task with no proposal gets no note". Which rule stands? Both are in writing today and the facts do not settle it.

Not checked: no repro, because the task is not a bug. The 12 checks under "The checks in this task" were not tested against the board, because each one is a check that the future skill must run, not a statement about the code today. `scripts/task-context.mjs` was not run from the ledger checkout as a test of the draft. The 42 triage commits were counted, not read one by one.
<!-- SECTION:NOTES:END -->
