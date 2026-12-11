---
id: ULT-83
title: >-
  Restructure the refine-task skill: scope first, ask only what changes the
  build
status: Done
assignee: []
created_date: '2026-12-10T20:01:13Z'
updated_date: '2026-12-11T01:14:57Z'
labels: []
milestone: m-0
dependencies: []
ordinal: 98000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words, from the review of the refinement sessions in #96219:

"They do seem very thorough, but also takes ages and are very heavy and sometimes it feels very narrow very fast. I feel that we need a better approach."

"The process we based in https://github.com/obra/superpowers/tree/main/skills/brainstorming but clearly it is going too indepth too fast."

"Edge cases grow until the design is too complex. This is also something that should be avoided and captured." The principle, from #46709: "edge cases should not make normal working more hard".

On visuals: "the main issue here for me is that I need to request it, instead of something that the agent provides, which consumes effort." Reference: https://x.com/karpathy/status/2105819303471976479

On "Never decide anything yourself": "it is about WHEN a question is raised who answers it, not if a question is raised at all" (the user, not the parent of the branch).

On one question at a time: "it is much better to drip feed the questions one by one. It still should go from scope to details and only ask as needed."

Data from the review of 25 refinement sessions (6 to 10 December): 505 question cards, median 20 per session, maximum 49; 57% answered with the recommended option and no note; 86 cards for non-goals, files and criteria, almost all "Yes"; finished tasks with 430 to 3,000 words of plan and 10 to 44 criteria.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `SKILL.md` has 150 lines or fewer. Check: `wc -l extensions/backlog/skills/refine-task/SKILL.md`
- [x] #2 `SKILL.md` lets the agent ask a question only when the answer changes what gets built and nothing already answers it; every other choice is a call stated with a reason. Check: read the section
- [x] #3 `SKILL.md` asks one question per message, from the scope to the details, sent to the user. Check: read the section
- [x] #4 `SKILL.md` describes the first message and the playback of each settled part. Check: read the section
- [x] #5 `SKILL.md` makes the agent show a visual without a request, and links `references/visuals.md` with a note on when to read it. Check: read the section
- [x] #6 `SKILL.md` holds the edge-case rule. Check: read the section
- [x] #7 The approval card holds the non-goals, the files, the criteria and "Calls I made", and no separate card asks for them. Check: `rg "each as their own ask" extensions/backlog` prints nothing, and `assets/ready-task.md` holds "Calls I made"
- [x] #8 A small change skips the review. Check: read the section
- [x] #9 `agents/refinement-review.md` uses three piles (answered, minor, the user) and reports too much detail. Check: read the file
- [x] #10 Every file in `references/` appears in the table of reference files in `SKILL.md`, with a note on when to read it. Check: compare `ls skills/refine-task/references` with the table
- [x] #11 `README.md` and `skills/ledger/SKILL.md` hold no description of the old flow. Check: `rg "two piles" extensions/backlog` prints nothing
- [x] #12 The e2e test `extensions/backlog/test/e2e/branch-task.test.ts` passes. Check: run it
- [x] #13 One test refinement with a scripted user, like the ULT-50 test in #33285, runs on the new skill. Its number of cards, its time and its draft length go into the task notes next to the old median of 20 cards. Check: the note in the task
- [x] #14 `skills/refine-task/references/examples.md` holds annotated examples of a good ready task (a UI change, a contract change, a small change), and `SKILL.md` Step 6 tells the agent to read it before each draft. Check: read both files
- [x] #15 The override files `/shared/skills/refine-task/` and `/home/node/.ultimate/agents/refinement-review.md` are deleted after the landing. Check: `ls /shared/skills/refine-task /home/node/.ultimate/agents/refinement-review.md` fails for both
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

Refinement sessions take 1 to 12 hours, with a median of 20 question cards and up to 49. They go into detail before the scope is settled, edge cases make the design larger, and the user must ask for each visual. The cause: `refine-task` removed the rule of its source, the `brainstorming` skill of obra/superpowers, "state your call and your reason as a proposal they can correct", and made every detail a question for the user.

**Why:** "They do seem very thorough, but also takes ages and are very heavy and sometimes it feels very narrow very fast." Success: a refinement goes from the scope to the details, asks only as needed, one question per message, and gives visuals without a request.

### Outcome

A refinement goes from the scope to the details. It asks the user only what changes the build, one question per message, and shows visuals without a request.

### Approach

Rewrite `refine-task` with the `skill-creator` structure: `SKILL.md` holds the workflow, and the bulk material moves to `references/` with a note on when to read each file. The workflow:

1. Look before you ask: the task, the related tasks, the code and the existing behavior. Reuse the existing behavior by default.
2. A first message of about 200 words: the request in the agent's words, how the system works today, and the one question that changes the most. When the why is missing, that question is the why.
3. A conversation from the scope to the details. One question per message, sent to the user. Ask only when the answer changes what gets built and nothing answers it; every other choice is a call, stated with a reason. Play back each part when it is settled. Show a visual whenever seeing is easier than reading.
4. The approaches, in a message of their own, with a recommendation and how the work goes into the ledger.
5. Size. A small change gets a short draft and no review.
6. Draft and one review. Three piles: answered, minor (a call of the agent, listed in "Calls I made"), and the user (asked one at a time).
7. One approval card: the summary, the non-goals, the files, the criteria and "Calls I made".
8. The ledger write, then the report.

### Scope

**Size:** one branch, one component (the backlog extension's skills and agent, Markdown only).

**Non-goals:**
- Do not change the rule that questions go to the user, not to the parent of the branch.
- Do not change the rule that nothing goes into the ledger before the approval click.
- Do not change `message-decisions`, the rules of ULT-77, or the `ask_user` tool.
- Do not change the extension code, the statuses or the landing audit.
- Do not take in ULT-56 (gather the details of a new task automatically) or ULT-82 (render Markdown in the ask_user card).

**Files** (in `/repo/src/extensions/backlog/`):
- `skills/refine-task/SKILL.md`: rewrite, 150 lines at most.
- `skills/refine-task/references/relationships.md` (new): the relationship and milestone check, moved from Step 1.
- `skills/refine-task/references/visuals.md` (new): when to show and how: a mermaid diagram, a mock with the app's CSS, an HTML page in `backlog/assets/<id>/`.
- `skills/refine-task/references/ledger-write.md` (new): the ledger write after the approval, moved from Step 8.
- `skills/refine-task/references/examples.md` (new): three approved tasks at the right level of detail, with notes, added by the approved scope change of 2026-12-10.
- `skills/refine-task/assets/ready-task.md`: a shorter template, with a new "Choices I made" part.
- `agents/refinement-review.md`: three piles (answered, minor, the user), and a report of the places where the draft gives too much detail.
- `skills/ledger/SKILL.md` and `README.md`: the lines that describe the old flow.

### Decisions

1. The non-goals, the Files list and the criteria go onto the approval card, with no separate card for each. [user, #96219]
2. "Never decide anything yourself" means: a question goes to the user, not to the parent of the branch. It does not mean that every detail is a question. [user, #96219]
3. One question per message, never a report of many points, from the scope to the details, and only as needed. [user, #96219]

### Calls I made

- The limit of 150 lines is my own. `skill-creator` only sets 500 lines.
- The edge-case rule goes into `SKILL.md`: an edge case gets its own handling only when it is likely, or when it loses data or breaks work. Any other edge case uses the existing behavior or becomes a follow-up.
- The Signals table goes away.
- A minor finding of the review is a call of the agent, stated in "Calls I made", not a card.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approved by the user on 2026-12-10 in #96219. The refinement took place in that conversation, as a first test of the new style: one approval card that holds the whole draft.
Rejected: keep the current flow and only remove rules: it does not fix the narrow start.
Rejected: two levels of refinement (light and full): the short draft for a small change covers it inside one flow.

Scope change approved by the user on 2026-12-10 in #96219, after the first synthetic test (branches #96667 for ULT-34.9 and #96630 for ULT-82, run on a user override of the skill):
- The skill guides the level of detail of a draft with annotated examples of good tasks, not with a hard limit on length or on the number of criteria. New file: `skills/refine-task/references/examples.md`.
- The scope boundary (the Files list and the non-goals) stays exact. For UI work, the look (the approved mock, and the size, color, spacing and states that the user sees) is part of the task. Micromanagement is the "how" inside the boundary: line numbers, internal names, call order, helper lists.
- The override files `~/.ultimate/skills/refine-task/` and `~/.ultimate/agents/refinement-review.md` (in `/shared/skills` and the user agents folder, outside the submodule) hold the tested version. Copy them into `extensions/backlog/`, then delete the override after the landing, or the override hides the extension skill.
- Evidence for criterion 13: the first run gave 4 questions (ULT-34.9) and 2 questions (ULT-82) against a median of 20, and drafts with too much implementation detail. A second run follows with the examples.

Change approved by the user on 2026-12-10 in #96219: the task keeps each visual that backs its explanation (a diagram from the discussion, the approved mock), next to the part that it explains, and the approval card shows it. No fixed diagram section in the template, so the agent makes visuals as needed. The ULT-34.4 example in `references/examples.md` holds a boundary diagram as the reference. Applied in the override: `SKILL.md` Steps 6 and 8, `references/visuals.md`, `references/examples.md`, `assets/ready-task.md`.

Changes approved by the user on 2026-12-10 in #96219, after an Opus review of the override (branch #99351, 15 findings):
- No routine question about a split or about how the work goes into the ledger. Most earlier refinements had a clear scope and size, and the question was useless. When the discussion finds work that does not fit the scope (a change in another module, a problem next to this one), the agent proposes a follow-up task in its own question, and the ledger write creates it in the first status.
- The context of each step is the agent's message in the conversation, and the ask_user card holds a short summary and the question. Markdown and images in the card are ULT-82's work, not this task's.
- Applied as the agent's choices: the scope is played back as the normal path before any edge-case question; a vague idea gets one open question (`kind: 'text'`) first; the closed decisions include the plan, the parent, `backlog/decisions/`, the docs and the named conversations; a choice the user corrects becomes a decision; a review finding that adds scope goes to the user; the reviewer does not report a `[user]` line as too much; an update replaces its criteria with the CLI (`--acceptance-criteria`) so that no old criterion blocks the landing audit; a small change with nothing open goes straight to the approval card; "Calls I made" is now "Choices I made"; the examples have no trap lines; images wait in `/home/node/refine/<task id>/`; `verify-ui` is named.
- `rg` is not installed in this container. The checks of criteria 7 and 11 must use `grep -rn` instead.

Change approved by the user on 2026-12-10 in #96219: the refinement checks the work against the project's design documents, in four places. The skill does not name paths; the project's documentation rules (for this project, the `self-docs` skill) name where the design documents are.
- Step 1: read the design documents that the work touches; their design decisions are closed decisions.
- Step 2: a conflict with a design document is always a question for the user (follow the design, or change it), with the document and its rule named.
- Step 5: if the task changes the design, the Files list includes the design document, and one criterion checks that it explains the new design and its reason.
- Step 6: the reviewer checks the draft against the design documents; a conflict, or a design change without a document update, goes to the user.
The skill no longer reads Backlog decision records (`backlog/decisions/`): the project does not use ADRs any more. A lasting decision goes into the design documents (`references/ledger-write.md`).

Plan updated on 2026-12-11 in branch #100607, before the implementation started: the Files list names `skills/refine-task/references/examples.md` (the file that the approved scope change of 2026-12-10 added), and the template part is named "Choices I made" as that note approved. No other plan text changed.

Evidence, branch #100607, 2026-12-11. Nine files, all Markdown, in `extensions/backlog/`. Commit `e0b` of this branch holds them.

**1.** `wc -l extensions/backlog/skills/refine-task/SKILL.md` prints `134`.

**2, 3, 4, 5, 6, 8.** Read in `skills/refine-task/SKILL.md`: rule 1 (ask only what changes the build, and only when nothing answers it), rule 3 (one question per message, from the scope to the details, to the user), Step 2 (the first message of about 200 words and its one question) with Step 3 item 4 (the playback of each settled part), rule 6 (a visual without a request) with the `references/visuals.md` row of the table ("The first time rule 6 applies"), rule 4 (the edge-case rule), and Step 6 (the review, with "Skip the review for a small change" first).

**7.** `grep -rn "each as their own ask" extensions/backlog` prints nothing. The approval card carries the whole draft, and no separate card asks for the non-goals, the files or the criteria (Step 7, and the template). The template holds "Choices I made" at line 37, not "Calls I made": the approved note of 2026-12-10 renamed it, so this criterion is met one word off its text. The plan's Files list was updated the same day to say so.

**9.** `agents/refinement-review.md` gives three piles (answered with its source, minor, the user) and the "Too much" section; its last line counts the findings of each pile and the "too much" ones.

**10.** `ls skills/refine-task/references` prints examples.md, ledger-write.md, relationships.md, visuals.md; the table in `SKILL.md` names each one, with the step that reads it.

**11.** `grep -rn "two piles" extensions/backlog` prints nothing after the update of `README.md` and `skills/ledger/SKILL.md`, which now describe the new flow. (`rg` is not installed in this container; `grep -rn` was used.)

**12.** `pnpm test:e2e extensions/backlog/test/e2e/branch-task.test.ts` prints 5 passed, 1 file passed.

**14.** `skills/refine-task/references/examples.md` holds three annotated examples (a UI change, a contract change, a small change). The draft step tells the agent to read it before each draft: "Read `references/examples.md`, then copy `assets/ready-task.md`." In the shipped file the draft is Step 5 and the review is Step 6, where the plan puts both in Step 6; that is why this criterion reads one step number off.

**13.** One test refinement with a scripted user, run on this branch's `SKILL.md`:
- The ledger was a temporary Backlog.md project at `/tmp/refine-test-ULT-83` with one task in the user's words (TASK-1, "Show the milestone on the Backlog card"). The user was this conversation answering a fixed script: the recommended option for each choice, Approve at the card.
- Result: **3 questions** (2 decisions and 1 approval), **4 minutes 49 seconds** from the first question to the approval, and a draft of **86 lines / 821 words** with 7 acceptance criteria. Old baseline: median 20 questions a session, up to 49.
- It showed three visuals without a request: the unmodified running board, a mock of two options, and the approved-look mock, the last two built from the app's compiled stylesheet at 1080 px and 390 px.
- It skipped the independent review: one module, the behavior settled in the discussion, which is the skill's own small-change rule.
- Deviations of the harness, not of the skill: questions went by `agent_message` to this conversation instead of `ask_user` cards, because a card would park on the real user; the ledger was the temporary one, read and written with the CLI; the branch's skill file was read directly, and the run also read this project's own code and board, which is how it found that every card already shows the milestone.

**15.** The two override files were removed before the submit, because a landing ends this branch: `/shared/skills/refine-task/` and `/home/node/.ultimate/agents/refinement-review.md`. `ls` fails for both. A copy waits in `/tmp/refine-override-backup/` until the landing.

**Checks.** `pnpm check` exits 0: "All 1148 files are correctly formatted", "Found no warnings, lint errors, or type errors in 1008 files", 68 extensions and 162 edges with no cycle.

Correction of the evidence note above: the commit of this branch that holds the nine files is `21eb7425`, not `e0b`.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as `434596d` (merge of branch `21eb742` of #100607 into `ulti-agent-main`). The `refine-task` skill is rewritten to the tested flow: a first message of about 200 words, then a discussion from the scope to the details, one question per message, a question only when its answer changes what gets built, the agent's own choices stated with their reason, visuals without a request, and the edge-case rule. `SKILL.md` is 134 lines and moves the bulk to `references/` (the relationship check, the visuals, three annotated examples, the ledger write). The template gains "Choices I made". `refinement-review` sorts findings into three piles and reports too much detail. The extension README and the ledger skill describe the new flow.

Evidence in the task notes: `wc -l` 134; the two greps print nothing; `pnpm check` exits 0; `pnpm test:e2e extensions/backlog/test/e2e/branch-task.test.ts` passes 5 tests; one test refinement with a scripted user gave 3 questions, 4 min 49 s and an 86-line draft against the old median of 20 questions.

The audit passed with three accepted findings, all record-level and not code: criterion 7 names "Calls I made", which the approved note of 2026-12-10 renamed to "Choices I made"; criterion 14 names Step 6 for reading the examples, which the shipped numbering puts in Step 5; criterion 15 asks for the override deletion after the landing, which a branch cannot do, so both override paths were deleted just before the submit, with the user's agreement.

The two override paths are gone: `/shared/skills/refine-task/` and `/home/node/.ultimate/agents/refinement-review.md`. No override hides the landed extension skill.

Two record fixes made during the work, both approved by notes: the plan's Files list now names `skills/refine-task/references/examples.md` (added by the scope change of 2026-12-10), and `references/examples.md` names its own step as Step 5, matching the shipped numbering.
<!-- SECTION:FINAL_SUMMARY:END -->
