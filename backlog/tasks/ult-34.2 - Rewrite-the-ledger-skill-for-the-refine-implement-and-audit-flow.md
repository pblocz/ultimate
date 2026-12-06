---
id: ULT-34.2
title: Rewrite the ledger skill for the refine, implement and audit flow
status: In progress
assignee: []
created_date: '2026-12-06T14:04:20Z'
updated_date: '2026-12-06T19:33:15Z'
labels:
  - workflow
milestone: m-0
dependencies:
  - ULT-34.1
  - ULT-34.3
parent_task_id: ULT-34
priority: high
type: docs
ordinal: 36000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Part of the scoped task workflow (parent task, decisions 2 to 7 and 12).

Outcome: the `ledger` skill describes the new flow, and agents follow it.

Known scope:
- The flow from idea to `Done`, with the role of each status.
- The Definition of Ready (decision 5) as the task format.
- Scope changes during the work go to the user as asks, and the answer is recorded in the task.
- Where decisions go: one task's decisions in that task, lasting decisions in `docs/` and `AGENTS.md`.
- Write the format at about 80% of ASD-STE100: one requirement in each criterion, one name for each thing, non-goals as commands.

ULT-31 moves this skill into the backlog extension after this task.

Refine this task before implementation.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The skill explains the workflow from idea to close. Check: trace capture, refinement, approval, implementation, audit, and close against ULT-34 without assuming that a project mandates this workflow.
- [ ] #2 The skill explains basic ledger use without repeating optional create fields. Check: trace read and write operations against the current tool help.
- [ ] #3 The skill refers to `refine-task` for the Definition of Ready. Check: follow the reference and confirm the skill does not copy the format.
- [ ] #4 The skill shows the current manual actions for planned steps. Check: trace branch start with a task ID, the manual status transition, pre-submit audit, and manual close after landing.
- [ ] #5 The skill distinguishes planned automation from current behavior. Check: trace the board button to ULT-34.10, the branch link and status transition to ULT-34.5, the audit gate to ULT-34.7, and automatic close to ULT-34.9.
- [ ] #6 The skill assigns the manual pre-submit audit to an independent read-only agent. Check: its instructions give separate checks for missing proof and changes outside approved scope.
- [ ] #7 The project `AGENTS.md` states the project’s mandatory workflow. Check: trace a user idea through separate refinement, approval, implementation, audit, and close. Compare the four status names with `backlog config get statuses`.
- [ ] #8 The project `AGENTS.md` requires direct user approval for a scope change. Check: trace the stop, the ask, and the record of the answer before work resumes.
- [ ] #9 The project `AGENTS.md` keeps the existing placement and `plan` rules. Check: compare these rules with the old project skill.
- [ ] #10 The project `AGENTS.md` keeps task decisions in the task and lasting decisions in `docs/` and `AGENTS.md`. Check: compare the destinations with ULT-34 decision 12.
- [ ] #11 The project `AGENTS.md` names the CLI option for approved unsupported writes. Check: trace a request to set type `epic` to the CLI option and to ULT-34.11.
- [ ] #12 The extension README refers to the skill. Check: follow its reference to `skills/ledger/SKILL.md`.
- [ ] #13 The host loads `ledger` from the extension after both commits land. Check: inspect the skill path in a fresh project conversation.
- [ ] #14 The implementation changes only the allowed paths. Check: compare both commit diffs with the Files list.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
**Why:** “I want to avoid scope creep that has been happening a lot.” Keep ideas separate from work that the user approves.

**Outcome:** The backlog extension explains the workflow from idea to landing, and the project `AGENTS.md` states which rules apply here.

**Size:** One task. Land the extension through one branch in `/repo/src`. Then update the project files and the `src` pointer in the parent repository.

**Non-goals:**
- Do not require every project to adopt this project's rules.
- Do not copy the tool fields or the Definition of Ready.
- Do not change application code, branch skills, ledger config, or task data in the implementation diff.
- Do not add ULT-30 tool reads or the location and commit details reserved for ULT-31.

**Decisions:**
1. The extension skill explains the workflow from idea capture through refinement, approval, implementation, audit, and close. Show how to do the work now. Label planned mechanisms with their task IDs. [user, #19026 and #27520]
2. The project `AGENTS.md` states which parts of the workflow this project requires. Keep the ledger location, status rules, idea and placement rules, the boundary with `plan`, scope approval rules, and the places that hold decisions. Do not repeat the skill's manual steps there. [user, ULT-34 and #27520]
3. Rewrite and move the skill in this task. Remove the old project copy. [user, #19026]
4. Refer to `refine-task` for the task format. Leave the optional create fields in the tool help. [user, ULT-34.2 and #27520]
5. In the project instructions, name the CLI option for approved writes that the extension cannot make. Cite ULT-34.11 for the missing `edit` fields. [user, #27520]
6. Add one reference to the skill in the extension README. [user, #27520]
7. Until ULT-34.7, an independent read-only agent audits the work before submission. Do not add a new agent definition. [user, #27520]
8. Name the current read actions where a step uses them. Describe the supported writes. Follow the ledger’s configured statuses and explain when `refine-task` can set `To implement`. [call: current interfaces and `refine-task`]
9. Land the extension before removing the project copy, which overrides it. Verify both commits before closing this task. [call: skill precedence and checkout rules]

**Files:**
- `/repo/src/extensions/backlog/skills/ledger/SKILL.md`: add the workflow and instructions for basic use.
- `/repo/src/extensions/backlog/README.md`: add one reference to the skill.
- `/workspace/AGENTS.md` (parent repository): update the Project ledger section.
- `/workspace/.ultimate/skills/ledger/SKILL.md` (parent repository): remove the old skill.
- `src` (parent repository): record the landed submodule pointer.

**Boundary:**
```mermaid
flowchart LR
  rules["Project AGENTS.md: rules for this project"] -- "Refers to" --> skill["Backlog extension: workflow and use"]
```
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Depends on ULT-34.3 (#17425): the ledger skill refers to the refinement skill for the task format instead of repeating it.

Decided by the user in #19026, during the test of the refine-task skill (ULT-34.3). Not an approval of this task: it still needs its own refinement.
- Rewrite and move in one task: the rewritten skill lands at extensions/backlog/skills/ledger/ next to refine-task, and the project copy at /workspace/.ultimate/skills/ledger/ is deleted. This removes the move from ULT-31.
- The skill describes the target flow; each step whose mechanism is not built yet names the task that builds it (ULT-34.5, ULT-34.7).

Approved by the user on 2026-12-06 in #27520. The user explicitly approved the revised draft in chat and instructed the branch to update the ledger.
Rejected: split the rewrite from the move: the user already chose one task. A separate move delays activation because the project copy overrides the extension skill until removal.
Rejected: limit the extension skill to tool commands: the user chose to keep the reusable workflow and its interim manual steps in the skill.
Rejected: repeat the optional create fields in the skill: the tool help already documents them.

Implementation branch #29000.
<!-- SECTION:NOTES:END -->
