---
id: ULT-67
title: Check task relationships and milestone during refinement
status: Done
assignee: []
created_date: '2026-12-08T00:58:07Z'
updated_date: '2026-12-08T02:22:08Z'
labels: []
milestone: m-0
dependencies: []
ordinal: 80000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words from #48531: "you read dependencies, but actually you don't know if there is another card that might be dependent or overlapping". The user wants refinement to cover "this depends on something, something depends on me, and relate it to me, plus the milestone."

The user asked to add the check to Step 1 of `extensions/backlog/skills/refine-task/SKILL.md`, record applicable related cards and why they matter in the ready-task template, and record approved dependency and milestone changes after the final approval in Step 8. Ask separately before an edit to another card. Keep the check in refinement. ULT-56 covers automatic discovery before refinement.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Step 1 checks the current task's recorded dependencies before scope questions. Check: trace Step 1 with `backlog task view ULT-34.7 --json` and confirm the agent can read each listed dependency.
- [x] #2 Step 1 finds direct dependents by exact task ID. Check: run `backlog task list --json` in the ledger folder and trace the dependency match for `ULT-34.7`. Confirm it finds `ULT-34.9`.
- [x] #3 Step 1 uses multiple ledger searches and reads relevant matches. Check: trace the searches for `refinement skill` and `ready task template` for ULT-67. Show the task reads for ULT-56 and ULT-57.
- [x] #4 The check uses completed tasks as context, not as targets for dependency edits. Check: trace the ULT-57 match and confirm the plan can cite it without proposing an edit to ULT-57.
- [x] #5 Step 1 checks whether the milestone fits. Check: trace ULT-67 with its `m-0` milestone and a fixed example of the same task with an unsuitable milestone. Confirm the first needs no change and the second proposes a fitting existing milestone.
- [x] #6 The check proposes a new dependency only when the work requires an order. Check: use fixed examples of a missing dependency in each direction and a non-blocking overlap. Confirm only the two order requirements yield proposed links.
- [x] #7 The ready-task template records non-blocking context only when it matters. Check: draft Scope for a fixed overlap and for a task without a related match. Confirm that only the first has **Related tasks** with an ID and a reason.
- [x] #8 The agent asks separately about an edit to another task. Check: walk through a proposed reverse dependency and confirm that its own ask comes before the final approval.
- [x] #9 Step 8 writes only approved changes and only after final approval. Check: trace a proposed milestone change, an approved dependency change on another task, and a declined change. Show the planned tool calls after approval, and confirm there are no write calls with the final card pending or declined. Do not execute the calls.
- [x] #10 A dependency edit preserves unrelated links. Check: trace the planned `deps` list for a task with one approved addition, one approved removal, and one unrelated existing dependency. Confirm that the unrelated dependency stays in the list.
- [x] #11 A split does not copy the original task's dependencies or milestone to its children by default. Check: walk through the planned `create` calls for a split with approved changes on the original task. Confirm no child inherits those changes.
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
### Problem

Step 1 reads dependencies that the current task already lists. A refinement agent can miss a task that depends on it, unrecorded links, overlaps, or a milestone that does not fit.

**Why:** The user wants refinement to cover “this depends on something, something depends on me, and relate it to me, plus the milestone” (#48531).

### Outcome

Refinement checks task relationships and the milestone before scope questions, then records only approved changes.

### Approach

In Step 1, read the task and the board. Read the parent and recorded dependencies as before. Use `backlog task list --json` to find other tasks that list the current task's exact ID in `dependencies`. Run CLI reads in the ledger folder from `ultimate.action('backlog', 'location')`, not in the refinement worktree. Search the ledger several times with related terms, descriptions of the work, and other details from the scope. Use `backlog task list --search <term> --plain` for text searches. Read the relevant matches. Verify any candidates from ULT-56 against the current ledger. Check the task's milestone against the board.

In Step 5, put a relevant task ID and its reason under **Related tasks** in Scope when the relation does not require a dependency. Omit the note when no such task matters. Show the note as context in the relevant ask and include it in the final approval. Follow the existing rule to ask each decision when it comes up. Get separate approval for each proposed edit to another task before the final approval.

In Step 8, keep the current task's single approval edit. Include its milestone and full revised `deps` list only for fields with approved changes. After final approval, use a separate `backlog` edit for each other task with an approved dependency change. Change only that task's `deps` and preserve unrelated links. Do not add a dependency to record an overlap.

### Scope

**Size:** One branch. Update two Markdown files in the refinement skill.

**Non-goals:**
- Do not add automatic discovery before refinement. ULT-56 owns that work.
- Do not change application code, the board, tool interfaces, or ledger fields.
- Do not update old tasks in bulk or edit completed tasks as part of the check.
- Do not create, remove, or clear milestones.
- Do not give children the original task's links or milestone by default.

**Unchanged:** Keep the final approval gate and the existing project rules for child tasks.

**Files:**
- `extensions/backlog/skills/refine-task/SKILL.md`: Add the Step 1 check, Step 5 plan guidance, and Step 8 write instructions.
- `extensions/backlog/skills/refine-task/assets/ready-task.md`: Add the optional **Related tasks** note under Scope.

**Related tasks:**
- ULT-56: It owns automatic discovery before refinement. This check must work without it.
- ULT-57: It defines the six-section template. Add the note under Scope without adding a top-level section.

### Decisions

1. Check dependencies in both directions, overlaps, and the milestone in Step 1. Put **Related tasks** under Scope. Apply approved changes in Step 8. [user, #48531]
2. Use the existing CLI list and exact dependency IDs to find direct dependents. [user, #55719 card 959]
3. Search the ledger more than once with related terms, work, and other details. Read the relevant matches. [user, #55719 card 961, free-text answer]
4. Propose dependencies only when the work requires an order. Ask before adding a link or removing one that no longer requires that order. [user, #48531 and #55719 card 965]
5. Use open tasks for dependency changes and completed tasks for context. Do not edit a completed task. [user, #55719 card 967]
6. Keep a milestone that fits. If a better existing milestone fits, propose it. Ask before you change the milestone. [user, #48531 and #55719 card 973]
7. Show a **Related tasks** note as context, without an extra ask for the note. [user, #55719 card 969]
8. Ask separately about any edit to another task before final approval. Do not apply the edit before final approval. [user, #48531]
9. Apply each approved change to the task it names. Do not pass links or milestones to children by default. [user, #55719 card 971]
10. Keep the work in ULT-67. Change only the two skill files. Use read-only checks with live tasks or fixed examples. [user, #55719 cards 963, 973, 975, 977 and 979]
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approved by the user on 2026-12-08 in #55719 (card 981).
Rejected: split the read-only check from the template and writes: this adds a second review and delays the complete workflow.
Independent refinement review identified four decisions and one CLI path correction. The user answered the decisions in cards 965, 967, 969, and 971. CLI reads from the ledger folder match the Backlog extension and were verified in `/repo/src/backlog`.

Implementation decision on 2026-12-08 in #57935 (card 1013): the user approved one added sentence in Step 8. Read the task again just before its `deps` edit, and build the list from its current `dependencies`. This keeps a link that another branch adds during refinement (supports criterion 10).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as `b744692c` on `ulti-agent-main` in `/repo/src` (merge of `0f3a10a` from #57935). Not pushed.

**What changed:** two files, as the task limits.
- `refine-task/SKILL.md`: Step 1 gains the section "Check the relationships and the milestone". It reads each recorded dependency, finds direct dependents through `backlog task list --json` with an exact ID match, runs more than one `backlog task list --search` for overlaps, rechecks candidate tasks from ULT-56, and compares the milestone with the board. It sorts each finding into an order requirement, an overlap with no order, or no effect. Each proposal is its own ask, an edit to another task always gets its own ask, and a completed task is context only. Step 5 adds the **Related tasks** note. Step 8 writes an approved `milestone` or `deps` change, re-reads the task just before the edit, keeps every unrelated dependency, and writes each approved edit to another task with its own `backlog` `edit`. The split rule says not to copy the original dependencies or milestone to the children. The Rules gain "Never edit a completed task", and two rows go into the Signals table.
- `assets/ready-task.md`: the **Related tasks** part under Scope, with its condition.

**Evidence:** `vp check` passes on the landed tree, 1128 files formatted and no lint or type error in 986. The review of the wording asked for one added sentence in Step 8: read the task again just before its `deps` edit. The user approved it on card 1013 and it is in this task's notes.

**Divergence:** the approved Step 8 sentence, plus wording from the independent review that a completed task takes no dependency change. No milestone or dependency change.

**Pending:** the `src` pointer for this landing is not committed in `/repo`.
<!-- SECTION:FINAL_SUMMARY:END -->
