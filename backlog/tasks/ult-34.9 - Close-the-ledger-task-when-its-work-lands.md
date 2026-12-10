---
id: ULT-34.9
title: Close the ledger task when its work lands
status: To refine
assignee: []
created_date: '2026-12-06T14:15:57Z'
updated_date: '2026-12-09T19:45:10Z'
labels:
  - coding-workflow
  - ledger
  - workflow
milestone: m-0
dependencies:
  - ULT-34.5
  - ULT-34.7
parent_task_id: ULT-34
priority: low
type: enhancement
ordinal: 46000
complexity: 3
effort: 3
uncertainty: 4
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Part of the scoped task workflow (ULT-34). Replaces ULT-4, which is archived, so that the task is a child of ULT-34.

A landing is the moment the durable record must match the code. Nothing checks the ledger today, so a task can stay In Progress after its work lands and the record rots.

The branch-task link (ULT-34.5) and the landing gate (ULT-34.7) already name the task that a submission lands. This task keeps the rest: when the work lands, the task closes with its evidence, and the ledger and the code agree.

Refine this task before implementation.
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
From ULT-4. The user's words: another task can be the landing integration, so there is an automated process when landing something on the task. But that is really not necessary, as the project has no automated landing today.

## Triage 2026-12-09, checked at 23e0161c

Origin: #17425, "Archive and recreate", and #2146, "Another task can be the landing integration, so there is an automated process when landing something on the task, but that is really not necessary as we have seen that right now the project itself does not have any landing." Created in 97731648f. Siblings: ULT-34.10 (same commit, recreated from ULT-26).

Record: type enhancement; no criteria and no plan; no open points.

Estimate: complexity 3, effort 3, uncertainty 4; one branch.
- The change stays in `extensions/backlog` and touches `server.ts`, `audit.ts`, `README.md`, `skills/ledger/SKILL.md` and the audit tests, five or more files in one owner folder. Uncertainty 4, because the sentence that justifies the task is false today and two design points need the user.

Claims tested:
- "the project has no automated landing today" (notes): false. Evidence: `git ls-files extensions/coding-workflow/lander.tsx extensions/workspaces/refs.ts` returns both files, and `extensions/workspaces/api.ts:66` declares `registerGate(id, gate)`. ULT-34.6 (Done) added the landing gates.
- "Nothing checks the ledger today": false. Evidence: `extensions/backlog/README.md:141` starts "## The landing audit", which registers the gate `backlog.audit`, and `extensions/backlog/audit.ts:250-252` blocks a submit unless the task has status `In progress`.
- "a task can stay In Progress after its work lands and the record rots": holds. Evidence: `grep -rn "close" extensions/backlog/audit.ts` returns no close of a task, and `grep -rn "action: 'close'" extensions` returns nothing outside `extensions/backlog`.
- "when the work lands, the task closes with its evidence, and the ledger and the code agree" (the change to make, absent today): holds. Evidence: the two commands above, and `grep -rn "SubmissionLanded" extensions web server lib` returns only tests and the dream automations, so no extension writes the ledger on landing.
- "Replaces ULT-4, which is archived": holds. Evidence: `git show --name-status 97731648f` shows `R092 backlog/tasks/ult-4 - ... -> backlog/archive/tasks/ult-4 - ...`.
- "The branch-task link (ULT-34.5) and the landing gate (ULT-34.7) already name the task that a submission lands": holds. Evidence: `extensions/backlog/server.ts:926-927` reads `settings.task` in the `start-task` reactor, and `audit.ts:250-252` reads the task of the submit. ULT-34.5 is Done with 25/25 criteria and ULT-34.7 Done with 44/44.
- Title: the title and the description agree.

Paths checked: `extensions/backlog/server.ts`, `extensions/backlog/audit.ts`, `extensions/backlog/README.md`, `extensions/backlog/skills/ledger/SKILL.md`, `extensions/workspaces/api.ts`, `extensions/workspaces/refs.ts`, `extensions/coding-workflow/lander.tsx`.

Context:
- Today: the landing audit runs before the merge and blocks a submit unless the task is `In progress` and the evidence proves each criterion. It sends its findings to the branch as a note and never closes the task. `extensions/workspaces/refs.ts:72` declares the event `workspaces.landed`, which no code uses to write the ledger.
- ULT-34.7 (Done) leaves the close to this task: "Do not write the ledger from the gate, and do not close the task. ULT-34.9 owns the close."
- ULT-34.6 (Done) leaves the close to this task: "Do not write override notes to a task or close a task. ULT-34.9 owns task closure."
- ULT-43 (Done) leaves the close to this task: "Do not change the ledger close after a landing. ULT-34.9 owns it."
- The ledger skill waits for this task: `extensions/backlog/skills/ledger/SKILL.md:38` says "Automatic close is planned in ULT-34.9."
- Decided: the task is part of ULT-34 and its content replaces ULT-4, which is archived (commit 97731648f and the archive note of ULT-4).
- related: ULT-34.7, the same landing gate `backlog.audit` in `extensions/backlog/audit.ts`, with a different outcome: it audits and does not close.
- related: ULT-8, an automated workflow around ledger tasks, with a different outcome: it triggers work when a task is created, not a close after a landing.
- Milestone: m-0 fits, because it holds ULT-34.7 and ULT-34.2, with the same owner folder `extensions/backlog` and the same subject.

Questions for the user:
- Does the close run before the merge, in the audit gate, or after the merge, from the `workspaces.landed` event? The code offers both ways, and a gate passes before the code lands.
- When a submit overrides a blocked audit, does the close still move the task to `Done`, and what does it record? The gate holds the override reason, and the close is the durable record.

Not checked: the audit end-to-end suite `extensions/backlog/test/e2e/landing-audit.test.ts`, so the runtime behaviour comes from reading the code; the board and the other UI surfaces; no repro, because the task holds no bug or repro.
<!-- SECTION:NOTES:END -->
