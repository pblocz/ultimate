---
id: ULT-57
title: Align the ready task template with the research on a good task
status: Done
assignee: []
created_date: '2026-12-07T02:08:51Z'
updated_date: '2026-12-07T13:51:32Z'
labels:
  - ledger
  - skills
milestone: m-0
dependencies: []
priority: medium
type: enhancement
ordinal: 68000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "I think we might be missing some points here for like the problem, for example. Or even going from high level to low level?" Then: "Let's create a new task for improving the quality of the task template. Add all these investigations with the sources, it is important, add the sources to that task as an investigation document. Then during refinement the whatever is doing the refinement will explore the sources and all this investigation to come to the decision of what the actual scope is going to be."

## Problem

The template of a ready task holds eight parts. It does not hold the problem, the context, the unknowns, the alternatives, the evidence that a run must return, the permitted means, or the stop and ask conditions. Two research passes found those parts in the software development sources and in the agent sources. The template also has no level above the task, and no approach between the outcome and the files.

## Investigation

`backlog/docs/investigations/doc-1 - Task-template-quality-investigation.md` (doc-1) holds both research passes with the source URLs, the comparison against the current template, a candidate combined structure, and ten questions for the refinement to settle. Refinement reads it. It holds no decision and no scope.

## What exists today

- `extensions/backlog/skills/refine-task/assets/ready-task.md`: the template.
- `extensions/backlog/skills/refine-task/SKILL.md`, Step 5: the rule for each part, and the two minute check.
- ULT-34 decision 5: the Definition of Ready.

Source conversation: #40229.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The template uses six sections in this order: Problem, Outcome, Approach, Scope, Decisions, Acceptance criteria. Check: inspect `assets/ready-task.md`.
- [x] #2 The Problem section asks what fails today and who it affects. Check: inspect the Problem prompt and its Why label in `assets/ready-task.md`.
- [x] #3 The Approach prompt asks how the selected solution achieves the Outcome before Scope gives the file details. Check: inspect the prompt and section order in `assets/ready-task.md`.
- [x] #4 One short rule limits optional detail to what changes the work. Check: inspect the rule and its three examples in `assets/ready-task.md`: a concrete case or source, a specific limit, and the proof needed.
- [x] #5 Each acceptance criterion uses plain language and gives one requirement with a repeatable check. Check: inspect the Acceptance criteria prompt in `assets/ready-task.md`.
- [x] #6 Step 5 follows the six sections without loss of the existing field rules. Check: compare `SKILL.md` Step 5 with the template and the current skill before the change.
- [x] #7 Step 5 limits the two-minute review to Problem, Scope and Approach. Check: inspect Step 5 for the limited target and permission to put longer supporting material after the task definition.
- [x] #8 Step 6 tells the agent to keep review fixes within the agreed scope. Check: walk through a reviewer who proposes an extra feature and verify that Step 6 calls for a separate decision.
- [x] #9 Step 7 includes the selected Approach in the final summary. Check: inspect Step 7 and confirm Step 8 still uses the same approval action and ledger fields.
- [x] #10 The Backlog README points to the current format. Check: inspect the refinement section and confirm it no longer lists the old fields.
- [x] #11 The template works for one or more components. Check: reformat ULT-34.1 and ULT-34.5 in the implementation report without editing the ledger. Confirm that both preserve their approved limits and only ULT-34.5 has a Boundary diagram.
- [x] #12 The Approach prompt names the existing code or pattern to reuse when the choice matters. Check: inspect the template and Step 5.
- [x] #13 The Scope prompt names existing behavior that must stay unchanged when it matters. Check: inspect the template and Step 5.
- [x] #14 The Decisions prompt puts a rejected approach next to the user's choice when the trade-off explains that choice. Check: inspect the template and Step 5.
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
**Why:** The user asked whether the template was missing "the problem" or a way to go "from high level to low level" (#40229). The current template asks for Why and Outcome. It does not ask for the current problem or explain how the selected solution achieves the Outcome. Use the useful parts of both research passes without turning the template into a long form.

**Outcome:** The `refine-task` skill uses a six-section template that connects the current problem to the selected approach and the checks that prove the result.

**Size:** One branch. Three Markdown files in the Backlog extension.

**Non-goals:**
- Do not change the final approval action, ledger fields, application code, or audit. Keep the move to `To implement` after approval.
- Do not rewrite existing entries or the investigation as part of implementation. Do not require a second template or an appendix.
- Do not add headings to cover every research topic. Do not repeat ledger metadata or general workflow rules by default.

**Decisions:**
1. Use six sections in this order: Problem, Outcome, Approach, Scope, Decisions, Acceptance criteria. Put Why under Problem. Ask what fails today and who it affects. Put Size, Non-goals, Files and the conditional Boundary diagram under Scope. Keep the Outcome to one sentence. [user, #43230 cards 640, 650, 661]
2. Use one required layout with one short rule for optional details. Add a detail only if it changes what the implementer builds, may do, or must prove. Use three examples: a concrete case or source under Problem, a specific limit under Scope, and the proof needed under Acceptance criteria. Omit optional details that do not apply. [user, #43230 cards 659, 667, 673]
3. Apply the two-minute review target only to Problem, Scope and Approach. Put longer supporting material after the task definition when it is needed. Do not apply the target to the full ledger record. [user, #43230 clarification after card 673]
4. Keep criteria in plain language. Use one requirement and a repeatable check per criterion. Store the criteria in the existing acceptance criteria field, separate from the plan. [user, #43230 cards 669, 681, 685]
5. Give the Approach as a short account of how the selected solution achieves the Outcome, before the file details. Name existing code or a pattern to reuse when the choice affects the work. Do not require references to Decision numbers in the Approach. [user, #43230 cards 650, 691, 699]
6. State in Scope what behavior must stay unchanged when it matters. Use an acceptance criterion if the behavior needs a regression check. [user, #43230 card 693]
7. If a rejected approach explains the user's choice, give the key trade-off in the relevant Decision in the plan. Keep the existing ledger notes rule for rejected cuts. [user, #43230 cards 697, 701]
8. Keep the existing design asks. Ask about the Problem only when the record leaves it unclear. Do not add a separate card to confirm the written Approach. Include the selected Approach in the final approval summary. Step 5 follows the six sections and keeps existing field rules. The README points to the current format instead of listing the old fields. [user, #43230 cards 671, 675, 681, 683, 687]
9. In Step 6, resolve a review finding with the smallest change that meets the agreed scope. If the finding needs more scope, ask for a separate decision before the draft grows. [user, #43230 cards 663, 687]
10. Keep one branch in the Backlog extension. Verify the template and the guide by inspection and two read-only worked examples. [user, #43230 cards 671, 683, 685, 687, 701]

**Files:**
- `extensions/backlog/skills/refine-task/assets/ready-task.md`: define the six sections and the optional detail rule.
- `extensions/backlog/skills/refine-task/SKILL.md`: align the draft instructions, the review rule and the final approval summary.
- `extensions/backlog/README.md`: replace the old field list with a reference to the current format.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approved by the user on 2026-12-07 in #43230 (card 703).
Rejected: template-only change: the existing skill and README would give different instructions.
Rejected: separate task for the review rule: the rule fits in the same skill and does not need a second branch.
Rejected: mandatory appendix or one line per field: optional detail fits within the six sections, and longer supporting material can follow the definition.
Research basis: doc-1 and the independent Claude Opus 5.5 primary-source review in #43230. The reviewer confirmed support for Problem before Approach and a short template that relies on existing workflow controls. The user added three checks after that review.

Implementation decision, by the user on 2026-12-07 in #46293 (card 707): the template marks the six sections with `###` headings, and the parts under Problem and Scope stay as bold labels.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as `093174a7` on `ulti-agent-main` in `/repo/src` (merge of `eb08d06` from branch #46293). Not pushed.

**What changed:**
- `assets/ready-task.md`: six `###` sections in order, Problem, Outcome, Approach, Scope, Decisions, Acceptance criteria, with bold labels under Problem and Scope (user card 707). One rule limits optional detail to what changes the work, with three examples. Scope has an optional `Unchanged` part. A Decision can carry a rejected approach with its trade-off.
- `SKILL.md`: Step 2 asks about the Problem only when the record leaves it unclear; Step 5 holds one rule per section; the two-minute check covers Problem, Approach and Scope; Step 6 keeps review fixes inside the agreed scope; Step 7 names the selected approach in the approval summary; Step 8 did not change.
- `README.md`: points to the template and Step 5, and no longer lists the old fields.

**Evidence:** All 14 acceptance criteria checked against the landed diff. Criterion 11 used a reformat of ULT-34.1 and ULT-34.5 outside the ledger; both keep their approved limits, and only ULT-34.5 has a Boundary diagram. `vp check` reported correctly formatted files. An independent read-only audit on Opus 5.5 returned APPROVE with three low-severity notes, and `eb08d06` settles them. The live host serves the new template.

**Divergence:** one decision by the user on card 707, recorded in this task. One non-goal of the ULT-34.5 example moved to `Unchanged`, with the same limit.

**Pending:** `ulti-agent-main` is not pushed, and the `src` pointer in `/repo` is not committed.
<!-- SECTION:FINAL_SUMMARY:END -->
