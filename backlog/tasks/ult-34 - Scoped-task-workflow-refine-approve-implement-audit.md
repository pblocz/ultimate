---
id: ULT-34
title: 'Scoped task workflow: refine, approve, implement, audit'
status: To refine
assignee: []
created_date: '2026-12-06T14:04:16Z'
updated_date: '2026-12-09T19:41:41Z'
labels:
  - workflow
milestone: m-0
dependencies: []
priority: high
type: epic
ordinal: 34000
complexity: 3
effort: 4
uncertainty: 4
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "I want to avoid scope creep that has been happening a lot." Then: "The entry point is always an idea from me, as I want to record it to not forget, but this means that the backlog mixes ideas and defined tasks."

The research and the decisions come from branch #17425.

## Problem

Today all 19 open tasks are ideas without acceptance criteria. The branch that implements a task also writes its scope during the work. ULT-25 shows the result: it closed, reopened and closed again, its criteria grew from 8 to 12, and criterion #11 removed what #5 added. Nothing recorded what was out of scope. The research agrees: agents fill gaps with their own assumptions, bundle requirements, and report work as finished when it is not (EPIC, arXiv 2610.07534). They also implement more than the request asked for (FeatBench, arXiv 2509.22237).

## Flow

```mermaid
flowchart TD
  idea["Idea from the user"] --> tr[("To refine")]
  tr --> ref["Refinement branch: writes the task, no code"]
  ref --> ok{"Ask card: approve?"}
  ok -- "yes" --> ti[("To implement")]
  ok -- "change it" --> ref
  ti --> impl["Implementation branch with task: ULT-n"] --> ip[("In progress")]
  ip --> sc{"Scope change?"}
  sc -- "yes" --> ask{"Ask card to the user"} --> impl
  sc -- "no" --> sub["workspace submit"]
  sub --> gate{"Landing gate: process audit"}
  gate -- "fail" --> impl
  gate -- "pass" --> chk{"Lander checks"}
  chk -- "fail" --> impl
  chk -- "pass" --> done[("Done")]
```

## Decisions

1. The statuses are `To refine`, `To implement`, `In progress` and `Done`. `In Review` is removed, because no task ever used it.
2. `To refine` holds ideas: the user's words and the problem, without criteria. Capture is fast, so no idea gets lost.
3. Refinement is a separate step. A refinement skill starts a refinement conversation. Later the board button starts it in a new branch. Refinement writes no code.
4. Refinement ends with an ask card. The user's click moves the task to `To implement`.
5. A task is ready (Definition of Ready) when it has:
   - an outcome in one sentence;
   - non-goals as "Do not" commands;
   - numbered closed decisions, with nothing left for the implementer to decide;
   - acceptance criteria with one requirement each, and the command or check that proves each one;
   - the files that the work may change;
   - a boundary diagram when the task touches more than one component;
   - a size that fits one branch, which the user can approve or reject in two minutes.
6. Implementation starts in a new branch from the approved task. The branch carries the task as a parameter, and the task moves to `In progress` automatically.
7. A scope change during the work goes to the user as an ask, and the work stops until the user answers. The answer is recorded in the task. The branch and its parent never decide scope. New work that the branch finds becomes a proposed idea in its report.
8. Fixed-rule checks run as code in the landing: the task state, approved scope changes, and the tests. Tests stay in `lander.checks`.
9. A process audit agent runs as a landing gate, before the merge. It judges only two things: does the evidence prove each criterion, and does each change serve a criterion. It does not review code quality. It checks completeness and scope separately, so the work cannot pass one check by failing the other.
10. A blocked submit can be overridden only with a reason that cites an ask the user answered. The override shows on the landing card and in the task.
11. Branches take optional parameters that extensions add. The backlog extension adds `task`. `workspace submit` takes an `override`, and extensions can add landing gates.
12. A decision about one task is recorded in that task. A lasting project decision goes into the design docs (`docs/`) and `AGENTS.md`, not into Backlog decision records.
13. A parent task that groups work has the type `epic`.

## Rejected

- Backlog drafts for ideas: the tool and the board do not support them, and each idea would need a promotion step.
- Backlog decision records: lasting decisions belong in `docs/` and `AGENTS.md`.
- Milestone descriptions for decisions: a description cannot be edited after `milestone add`, and the board does not show it.
- A lander check script that compares changed files with a Files list: the lander cannot ask, and the task format is not stable yet.
- The audit only as a skill rule in the branch: a branch can skip a rule, so the audit runs in the lander.
- The refinement branch moves the task itself: the user approves with one click.

## Sources

Research in #17425: EPIC framework (arXiv 2610.07534), FeatBench (arXiv 2509.22237), Karpathy's post on ASD-STE100 and diagrams (x.com/karpathy/status/2105819303471976479), webSTE100 by Vishal Mysore (measure each property separately), Anthropic's Claude Code best practices (hooks over instructions), Google small CLs, Shape Up appetite.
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
Start decisions from #17425:
1. ULT-34.3 (refinement skill) goes first, built with skill-creator and tested on real ideas. ULT-34.2 depends on it.
2. The ULT-34 tasks follow the new flow by hand from now on: refine, user approval by ask, implement, scope changes as asks. The written rules arrive with ULT-34.2.
3. Core changes (ULT-34.4, ULT-34.6, ULT-34.8) are small generic extension points that do nothing until used. The policy (audit gate, refinement skill, task link) lives in the backlog extension.
4. Process tasks first (ULT-34.3, 34.1, 34.2, 34.8). The mechanics (34.4 to 34.7) start after the process has run on a few tasks.
5. Each task runs in its own branch.

## Triage 2026-12-09, checked at f8161b51

Origin: #17425, "The entry point is always an idea from me, as I want to record it to not forget, but this means that the backlog mixes ideas and defined tasks.", and "I want to avoid scope creep that has been happening a lot". Created in 354181c38. Siblings: ULT-34.1 to ULT-34.8 (same commit), ULT-34.9 (later create in the same conversation).

Record: type epic; no criteria and no plan; no open points in the task.
Children: 11 of 13 Done; open: ULT-34.8, ULT-34.9. Both open children have all their dependencies Done (ULT-34.8: ULT-34.2, ULT-50; ULT-34.9: ULT-34.5, ULT-34.7).

Estimate: complexity 3, effort 4, uncertainty 4; likely split.
- The two open children span three owner folders: `extensions/coding-workflow/skills` (branch-work, coding-execution, coding-review), `extensions/workspaces` (the divergence string of `workspace submit`) and `extensions/backlog` (closing the task on landing). Neither child holds a criterion or a decision yet, so each needs the user before work starts. The notes say "Each task runs in its own branch", so the work is more than one branch.

Claims tested:
- "Today all 19 open tasks are ideas without acceptance criteria": false. Evidence: 47 task files carry `status: To refine` (the only open status), and 5 of them hold acceptance criteria: ult-27 7, ult-40 5, ult-36 4, ult-35 4, ult-38 2.
- "The statuses are `To refine`, `To implement`, `In progress` and `Done`. `In Review` is removed": holds. Evidence: `backlog/config.yml` holds `statuses: ["To refine", "To implement", "In progress", "Done"]`.
- Rejected "Backlog drafts for ideas: the tool and the board do not support them": false for the CLI. Evidence: `npx backlog draft --help` (1.57.4) lists `list`, `create`, `edit`, `archive`, `promote`; `grep -rni draft extensions/backlog/*.ts` prints nothing, so the reason holds only for the `backlog` tool and the board.
- Rejected "a description cannot be edited after `milestone add`": holds. Evidence: `npx backlog milestone --help` lists `list`, `add`, `rename`, `remove`, `archive` only.
- Rejected "the lander cannot ask": holds. Evidence: `grep -n ask extensions/coding-workflow/lander.tsx extensions/coding-workflow/landings.ts` prints nothing.
- Rejected "the task format is not stable yet": not tested. The task format now names a Files section (`extensions/backlog/skills/refine-task/SKILL.md:144`), so the reason may no longer hold; a test needs the user's judgement.
- Other claims: 2 hold, 3 not checked.
- Title: the title claims less, so the task is wider than its name: the 13 children also cover the board UI, the Start branch dialog's model family and the tool's field coverage.

Paths checked: `AGENTS.md`, `docs/`, `extensions/backlog/web.tsx`, `extensions/backlog/audit.ts`, `extensions/backlog/refs.ts`, `extensions/backlog/skills/refine-task/SKILL.md`, `extensions/coding-workflow/skills/branch-work/SKILL.md`, `extensions/coding-workflow/lander.tsx`, `extensions/coding-workflow/landings.ts`, `extensions/workspaces/README.md`.

Context:
- Today: `backlog/config.yml` holds the four statuses; a card and the detail view offer a "Start branch" button (`extensions/backlog/web.tsx:311,474`); `extensions/backlog/skills/refine-task/SKILL.md` is the refinement step; `extensions/backlog/audit.ts` runs the landing gate `backlog.audit`; the gates and `lander.checks` are documented in `extensions/workspaces/README.md:203,262`.
- The scope-ask half is still open: `grep -n -i scope extensions/coding-workflow/skills/branch-work/SKILL.md` shows no ask step, and the "Known scope" of ULT-34.8 names `branch-work`, `coding-execution`, `coding-review` and the `workspace submit` divergence string.
- Decision 3's "Later the board button starts it in a new branch" has landed in ULT-34.10 (Done): `extensions/backlog/web.tsx:311` shows `Start branch for ${task.id}`.
- Decided: "Process tasks first (ULT-34.3, 34.1, 34.2, 34.8). The mechanics (34.4 to 34.7) start after the process has run on a few tasks." and "Each task runs in its own branch." (implementation notes, from #17425).
- related: ULT-8 (To refine), the automated workflow around ledger tasks; it says "ULT-34 (scoped task workflow, #17425) is the first concrete part of this exploration".
- related: ULT-43 (Done), which shares the decision that the branch asks the user and the file `extensions/coding-workflow/skills/branch-work/SKILL.md`.
- Milestone: m-0 "Backlog extension"; it fits, because 13 of its tasks are these children and the other tasks are the backlog extension's own work.

Suggestions: none.

Questions for the user:
- Does ULT-34 close when ULT-34.8 and ULT-34.9 land, because 11 of its 13 children are Done and the epic holds no criterion to check?
- Is the stale count in the problem statement wanted, because it says "Today all 19 open tasks are ideas without acceptance criteria" while 47 tasks are open and 5 hold criteria today?
- Should the rejected drafts option be reopened, because the Backlog CLI 1.57.4 has `backlog draft create` and `backlog draft promote`?

Not checked: the two research findings (EPIC arXiv 2610.07534, FeatBench arXiv 2509.22237) need the network; the ULT-25 history that the problem statement cites needs its archived task record; the board's milestone rendering is not proven, because `grep -n milestone extensions/backlog/web.tsx | grep -i descr` prints only the tool description line and another renderer may draw a description.
<!-- SECTION:NOTES:END -->
