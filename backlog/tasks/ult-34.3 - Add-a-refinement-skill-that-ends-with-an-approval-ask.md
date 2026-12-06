---
id: ULT-34.3
title: Add a refinement skill that ends with an approval ask
status: Done
assignee: []
created_date: '2026-12-06T14:04:20Z'
updated_date: '2026-12-06T15:20:46Z'
labels:
  - workflow
milestone: m-0
dependencies: []
parent_task_id: ULT-34
priority: high
type: feature
ordinal: 37000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Part of the scoped task workflow (parent task, decisions 3 to 5).

The user's words: "the workflow I was thinking is to have a dedicated skill later for refinement, so I can start a dedicated refinement conversation." And: "The conclusion of this branch should be the movement from refinement to to implement. This can be just an ask so the user just needs to click a button."

Outcome: a refinement skill turns a `To refine` task into a task that meets the Definition of Ready. It ends with an ask card, and the user's click moves the task to `To implement`.

Known scope:
- The refinement conversation reads the system and writes no code.
- It splits a task that does not fit the size into separate tasks or children, with the user's approval.
- ULT-20 (Plannotator plan review) may later give a better approval surface.

Refine this task before implementation.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The refine-task skill lives in extensions/backlog/skills/refine-task/, with no copy in /workspace/.ultimate/skills/. Check: ls both folders; the host's skill list shows one refine-task.
- [x] #2 The skill's output is the Definition of Ready of ULT-34 decision 5, plus a Why field. Check: assets/ready-task.md holds Why, Outcome, Size, Non-goals, Decisions, Files, Boundary and the criteria with checks.
- [x] #3 The skill writes no code and writes the ledger once, after the user's click. Check: Steps 7 and 8 and the Rules of SKILL.md.
- [x] #4 The approval is recorded as a note until the ledger lists To implement, then as that status too. Check: Step 8 of SKILL.md.
- [x] #5 The refinement-review agent ships in extensions/backlog/agents/ and the skill starts it before the approval. Check: the host's subagent list shows refinement-review; Step 6 of SKILL.md.
- [x] #6 The skill was tested on ULT-34.1, ULT-34.2 and ULT-33, and the gaps the tests found are fixed. Check: the test reports in #19665, #19639 and #19679 and the notes of this task.
- [x] #7 The frontmatter meets the skill-creator rules. Check: node check of name, folder and description length; python3 is not on this machine.
- [x] #8 pnpm check passes. Check: pnpm check in /repo/src.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Decided in #17425: build this skill first, with skill-creator. The skill carries the refined-task format (ULT-34 decision 5). Test cases are real ideas: ULT-34.1, ULT-34.2 and one older idea; the user's review of each refined task is both its approval and the skill's evaluation. Until ULT-34.1 lands, the approval ask records the approval in the task, because the To implement status does not exist yet.

Outcome (#19026), commit 05ea5a43 in /repo/src.

Decisions by the user in #19026:
1. The skill lives in the backlog extension only (1b). /opt/ultimate is a mount of /repo/src, so it loaded with no update and no restart.
2. The refined spec goes in the plan field; the criteria go in the acceptance criteria field (2a).
3. The user reviews a draft in the conversation; the ledger gets one write after the click (3a).
4. ULT-34.11 created for the backlog tool's missing edit fields (4a).
5. A builder check runs on every refinement, as its own agent definition in the extension, named refinement-review (5a).
6. The method follows obra/superpowers skills/brainstorming, mapped onto the ledger; the table in SKILL.md holds the mapping.

Test: three read-only subagents refined ULT-34.1 (#19665), ULT-34.2 (#19639) and ULT-33 (#19679) with the skill. Gaps they found, now fixed: no fallback without the subagent tool; no order for the asks; the idea state undefined for the old statuses; no Why field; dropped cuts had no place (now notes, Rejected:); `user` marks on open recommendations; no definition of a component; checks that depend on counts; configured strings copied by hand; em-dashes in the template; cut axes only by component. Not fixed, by choice: a hazard rule for a task that edits a live skill (too specific).

The user stopped the approval round: this branch builds the skill, and the approval of the three test tasks is not its scope. Their answers are notes on ULT-34.1, ULT-34.2, ULT-31 and ULT-33. The skill's ask card and the approval write ran only as far as the question round; the approval card itself was not run end to end.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The refine-task skill and the refinement-review agent ship in the backlog extension (commit 05ea5a43 in /repo/src). The skill turns a ledger idea into a task that meets the Definition of Ready of ULT-34, with a Why field added. Its method follows the obra/superpowers brainstorming skill, and it ends with one approval ask. The host lists both at once, because /opt/ultimate is a mount of /repo/src. Three read-only test refinements (ULT-34.1, ULT-34.2, ULT-33) found eleven gaps, and the skill fixes them. pnpm check passes. The frontmatter was checked with node, because python3 is not on this machine. Not proven: the approval card and the write after it have not run end to end, because the user stopped the approval round as out of scope. The first real refinement proves them. Follow-ups: ULT-34.11 (tool edit fields); scope notes on ULT-34.1, ULT-34.2, ULT-31 and ULT-33.
<!-- SECTION:FINAL_SUMMARY:END -->
