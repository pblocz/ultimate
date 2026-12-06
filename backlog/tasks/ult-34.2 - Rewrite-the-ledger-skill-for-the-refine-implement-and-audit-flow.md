---
id: ULT-34.2
title: Rewrite the ledger skill for the refine, implement and audit flow
status: Done
assignee: []
created_date: '2026-12-06T14:04:20Z'
updated_date: '2026-12-06T19:47:49Z'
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
- [x] #1 The skill explains the workflow from idea to close. Check: trace capture, refinement, approval, implementation, audit, and close against ULT-34 without assuming that a project mandates this workflow.
- [x] #2 The skill explains basic ledger use without repeating optional create fields. Check: trace read and write operations against the current tool help.
- [x] #3 The skill refers to `refine-task` for the Definition of Ready. Check: follow the reference and confirm the skill does not copy the format.
- [x] #4 The skill shows the current manual actions for planned steps. Check: trace branch start with a task ID, the manual status transition, pre-submit audit, and manual close after landing.
- [x] #5 The skill distinguishes planned automation from current behavior. Check: trace the board button to ULT-34.10, the branch link and status transition to ULT-34.5, the audit gate to ULT-34.7, and automatic close to ULT-34.9.
- [x] #6 The skill assigns the manual pre-submit audit to an independent read-only agent. Check: its instructions give separate checks for missing proof and changes outside approved scope.
- [x] #7 The project `AGENTS.md` states the project’s mandatory workflow. Check: trace a user idea through separate refinement, approval, implementation, audit, and close. Compare the four status names with `backlog config get statuses`.
- [x] #8 The project `AGENTS.md` requires direct user approval for a scope change. Check: trace the stop, the ask, and the record of the answer before work resumes.
- [x] #9 The project `AGENTS.md` keeps the existing placement and `plan` rules. Check: compare these rules with the old project skill.
- [x] #10 The project `AGENTS.md` keeps task decisions in the task and lasting decisions in `docs/` and `AGENTS.md`. Check: compare the destinations with ULT-34 decision 12.
- [x] #11 The project `AGENTS.md` names the CLI option for approved unsupported writes. Check: trace a request to set type `epic` to the CLI option and to ULT-34.11.
- [x] #12 The extension README refers to the skill. Check: follow its reference to `skills/ledger/SKILL.md`.
- [x] #13 The host loads `ledger` from the extension after both commits land. Check: inspect the skill path in a fresh project conversation.
- [x] #14 The implementation changes only the allowed paths. Check: compare both commit diffs with the Files list.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [x] #4 Scope map clean, or each scope change approved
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

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed from one worktree submission (#29000, submission 29000-2e41a11-mxc958sr): the source commit 62a318d9 in /repo/src and the parent commit 2e41a11 in /repo, merged by the lander as 11752669 and 8f23859. The lander fast-forwarded the submodule before the parent.

The extension skill holds the workflow from idea to close. It refers to refine-task for the task format, names the manual steps and the tasks that automate them (ULT-34.5, ULT-34.7, ULT-34.9, ULT-34.10), and gives the pre-submit audit to an independent read-only subagent with separate verdicts for proof and scope. extensions/backlog/README.md refers to the skill. The project AGENTS.md holds the four-status workflow, the scope-change ask, the placement and plan rules, the destinations for decisions, and the CLI option with ULT-34.11. The project copy of the skill is deleted.

Evidence:
- CI=true pnpm check passes; CI=true pnpm test extensions/backlog/ passes with 21 tests (audit #29813, and the auditor reran them).
- backlog config get statuses prints "To refine, To implement, In progress, Done", the same four names AGENTS.md uses.
- /opt/ultimate/extensions/backlog/skills/ledger/SKILL.md is the same file as the landed /repo/src/extensions/backlog/skills/ledger/SKILL.md (same device and inode), and /workspace/.ultimate/skills/ledger no longer exists, so a fresh conversation loads ledger from the extension.
- The source commit lists extensions/backlog/README.md and extensions/backlog/skills/ledger/SKILL.md. The parent commit lists the deleted project skill, AGENTS.md and the src pointer. Both match the Files list.
<!-- SECTION:FINAL_SUMMARY:END -->
