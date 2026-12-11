---
id: ULT-83
title: >-
  Restructure the refine-task skill: scope first, ask only what changes the
  build
status: In progress
assignee: []
created_date: '2026-12-10T20:01:13Z'
updated_date: '2026-12-11T01:02:09Z'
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
- [ ] #1 `SKILL.md` has 150 lines or fewer. Check: `wc -l extensions/backlog/skills/refine-task/SKILL.md`
- [ ] #2 `SKILL.md` lets the agent ask a question only when the answer changes what gets built and nothing already answers it; every other choice is a call stated with a reason. Check: read the section
- [ ] #3 `SKILL.md` asks one question per message, from the scope to the details, sent to the user. Check: read the section
- [ ] #4 `SKILL.md` describes the first message and the playback of each settled part. Check: read the section
- [ ] #5 `SKILL.md` makes the agent show a visual without a request, and links `references/visuals.md` with a note on when to read it. Check: read the section
- [ ] #6 `SKILL.md` holds the edge-case rule. Check: read the section
- [ ] #7 The approval card holds the non-goals, the files, the criteria and "Calls I made", and no separate card asks for them. Check: `rg "each as their own ask" extensions/backlog` prints nothing, and `assets/ready-task.md` holds "Calls I made"
- [ ] #8 A small change skips the review. Check: read the section
- [ ] #9 `agents/refinement-review.md` uses three piles (answered, minor, the user) and reports too much detail. Check: read the file
- [ ] #10 Every file in `references/` appears in the table of reference files in `SKILL.md`, with a note on when to read it. Check: compare `ls skills/refine-task/references` with the table
- [ ] #11 `README.md` and `skills/ledger/SKILL.md` hold no description of the old flow. Check: `rg "two piles" extensions/backlog` prints nothing
- [ ] #12 The e2e test `extensions/backlog/test/e2e/branch-task.test.ts` passes. Check: run it
- [ ] #13 One test refinement with a scripted user, like the ULT-50 test in #33285, runs on the new skill. Its number of cards, its time and its draft length go into the task notes next to the old median of 20 cards. Check: the note in the task
- [ ] #14 `skills/refine-task/references/examples.md` holds annotated examples of a good ready task (a UI change, a contract change, a small change), and `SKILL.md` Step 6 tells the agent to read it before each draft. Check: read both files
- [ ] #15 The override files `/shared/skills/refine-task/` and `/home/node/.ultimate/agents/refinement-review.md` are deleted after the landing. Check: `ls /shared/skills/refine-task /home/node/.ultimate/agents/refinement-review.md` fails for both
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
<!-- SECTION:NOTES:END -->
