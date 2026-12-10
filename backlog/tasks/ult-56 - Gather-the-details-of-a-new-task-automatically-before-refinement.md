---
id: ULT-56
title: Gather the details of a new task automatically, before refinement
status: To refine
assignee: []
created_date: '2026-12-07T00:30:25Z'
updated_date: '2026-12-09T19:57:29Z'
labels:
  - ledger
  - workflow
  - automations
milestone: m-0
dependencies: []
ordinal: 67000
complexity: 3
effort: 4
uncertainty: 4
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

## Triage 2026-12-09, checked at b7587a56

Origin: #39360, "I want you to add a task that is A refinement light. So the idea right now is that we have a refinement skill that is super, um, that is pretty thorough and it goes point by point on the open question refining the the task. I want to do a like pre-refinement step. That is an automated step. So basically when I create a task, it should go find, gather all the details about it, like code related related task, potent potential related task, potential questions, etc. and then record all this." Created in b7080ed62. Siblings: none.

Record: type none; no criteria and no plan (the Definition of Done holds its four default items); one open point in the task, the three trigger options in the notes.

Estimate: complexity 3, effort 4, uncertainty 4; likely split.
- Two owner folders: `extensions/backlog` for the event or the write hook, and `extensions/automations` for the trigger. A change in a skill folder adds a third. No criteria and no plan, and three trigger options are open.

Claims tested:
- "No automation event says a task was created.": holds. Evidence: `sed -n '16,60p' extensions/automations/triggers.ts` lists the 10 `TRIGGER_EVENTS` and none names a task or the ledger, and `grep -rn defineEvent extensions/backlog/` prints nothing.
- "The backlog extension emits no event, and its `refs.ts` has actions only.": holds for the event part. Evidence: `grep -rn emit extensions/backlog/` prints nothing, and `extensions/backlog/refs.ts` holds `actionRef` entries plus one `docRef` (`AuditReportsDoc`) and no event.
- "A new task adds a `backlog.task.created` event to the backlog extension.": holds, the name does not exist. Evidence: `grep -rn "task.created|backlog.task" --include=*.ts --include=*.tsx` prints only test and task-record matches.
- "Related tasks, not refined yet: ULT-34.5 (...), ULT-34.10 (board button that starts the branch), ULT-31 (...)": false for ULT-34.10. Evidence: `git log -- 'backlog/tasks/ult-34.10 -*'` prints `450a9750a 2026-12-08 Ledger: close ULT-34.10` and `grep '^status:'` prints `Done`. ULT-34.5 and ULT-31 are still `To refine`.
- "ULT-34.11 gives the write path for the description, so a section can be appended.": holds. Evidence: `extensions/backlog/server.ts:699` lists `description` among the edit fields, and ULT-34.11 is Done on the board.
- "The `backlog` tool `edit` writes the description, the notes (appended) and the plan (replaced).": holds. Evidence: `extensions/backlog/server.ts:699`, `:719` (notes appended) and `:720` (plan replaces).
- "`TaskDetail` has `description`, `acceptanceCriteria`, `definitionOfDone`, `implementationPlan`, `implementationNotes`, `comments` and `finalSummary`.": holds. Evidence: `extensions/backlog/refs.ts:17-26`, which also holds `dependencies` and `subtasks`.
- "the extension README says refinement writes the spec into the plan field and keeps the description as the idea in the user's words": holds. Evidence: `extensions/backlog/README.md:165`.
- Other claims: 6 hold, 1 not checked (the end-to-end run of option 2: a watched script that polls the ledger and fires an automation).
- Title: the title and the description agree. The automatic part is still absent, and the gathering now exists as the manual `triage-task` skill.

Paths checked: `extensions/automations/triggers.ts`, `extensions/automations/types.ts`, `extensions/backlog/refs.ts`, `extensions/backlog/server.ts`, `extensions/backlog/README.md`, `extensions/backlog/skills/refine-task/SKILL.md`, `extensions/backlog/skills/ledger/SKILL.md`.

Context:
- Today: the backlog extension emits no event, and its `createTask` and `edit` write through the Backlog CLI and commit (`extensions/backlog/server.ts`). `extensions/automations/triggers.ts:16` holds 10 event triggers, and `extensions/automations/types.ts:12-15` holds `cron`, `at` and `every` schedules, so option 2 has its parts and I did not run them together.
- Today: the gathering exists as the `triage-task` skill at `data/shared/skills/triage-task` of the parent repository, added in `dcc0156` on 2026-12-09 as "a hands-off pre-step for refinement"; an agent starts it, not the creation of a task. `grep -n "Triage" extensions/backlog/skills/refine-task/SKILL.md` prints nothing, so refinement reads no such section today.
- ULT-67 (Done) leaves this work to this task: "Do not add automatic discovery before refinement. ULT-56 owns that work."
- Decided: "Where does ULT-56 sit in the ledger?: Standalone in m-0" (#39360). Decided: "None of those seem to be a dependency. None of them touch the actual refinement." (#39360).
- The description quotes the user's message in cleaned form and drops "I want you to add a task that is A refinement light" (#39360, entry 39384).
- ULT-31 (To refine) asks to move the ledger skill into the extension; `extensions/backlog/skills/ledger/SKILL.md` is tracked, so that part landed while the task stays `To refine`.
- related: ULT-75 (To refine), the same gathering for the whole board, with "ULT-56 covers related code for a newly created task only". related: ULT-8 (To refine), the automation trigger around ledger tasks.
- Milestone: m-0 "Backlog extension"; it fits, because ULT-34.3, ULT-67 and ULT-75 in it share the owner folder `extensions/backlog` and the subject of this task.

Suggestions:
- type: `feature`, because the task asks for a new automated step and `backlog/config.yml:10` configures `feature`.

Questions for the user:
- Does this task own only the automatic trigger, now that `triage-task` does the gathering by hand, or does it own both?, because the skill landed in `dcc0156` with no ledger task and the description still asks for the whole step.
- Which trigger does the task take: the conversation that creates the task, a watched script, or a new `backlog.task.created` event?, because the code has no ledger event today and each choice sets a different owner folder.
- Where does the pre-refinement record live: appended to the implementation notes, as this note is, or in its own section of the description?, because the tool appends the notes and replaces the description.

Not checked: the end-to-end run of an automation that polls the ledger and fires (`script.ask`, `Schedule` `every`), because the task reads these as options and a run needs a live automation. The UI, because the task changes no surface. The three trigger options were not tried against a live host.

Correction to the triage note above: the `Other claims` line counts the seven `holds` results that the note lists one by one. No further claim was tested. The claim that was not tested is the end-to-end run of option 2, as `Not checked` says.
<!-- SECTION:NOTES:END -->
