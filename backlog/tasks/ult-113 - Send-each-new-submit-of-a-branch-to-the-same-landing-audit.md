---
id: ULT-113
title: Send each new submit of a branch to the same landing audit
status: To implement
assignee: []
created_date: '2026-12-13T16:56:33Z'
updated_date: '2026-12-13T20:59:04Z'
labels: []
milestone: m-0
dependencies: []
ordinal: 139000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
User's words: "it seems to be that similar to the reviewer, it might be worth continuing using the same landing-audit, rather than starting a new one?" and "Separate task".

Today `startAudit` in `extensions/backlog/audit.ts` starts a new audit conversation for each submission (`backlog.audits` maps a submission to its audit). A new audit reads the earlier audit records in the task comments. The idea: send a new submit of the same branch and task to the earlier audit conversation as a follow-up, the way a branch sends a new range to the same reviewer.

Points for refinement: an audit that keeps its earlier verdict may not check again; the conversation grows with each submit; the ledger records stay the durable record.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A second submit of one branch sends its input to the conversation of the first submit and starts no second audit conversation. Check: one fast test that runs two submits of one branch and asserts one audit conversation that takes both inputs.
- [ ] #2 A submit of another branch starts its own audit conversation. Check: one fast test that runs two branches and asserts two audit conversations.
- [ ] #3 The input of a branch's first submit names no previous commit, and the input of a later submit names the commit that the conversation's last verdict covered. Check: one fast test that runs two submits and asserts the previous-commit line of each input.
- [ ] #4 A submit whose answer gave no verdict does not move that commit. Check: one fast test of the gate with an answer that holds no JSON block, which asserts that the stored commit is unchanged.
- [ ] #5 The `landing-audit` definition tells the audit to compare the previous commit with the new one, and to check a criterion again when what its earlier verdict rested on changed. Check: one test that reads `extensions/backlog/agents/landing-audit.md` and finds both statements.
- [ ] #6 `extensions/backlog/README.md` says that a branch has one audit conversation for all its submits and what a later input gives the audit, and its three sentences that name one conversation for each submission are corrected. Check: read the README; it holds the new text and no sentence that a submit starts an audit conversation.
- [ ] #7 A passed audit still writes the same line on the task, with one line for each criterion. Check: the existing fast test `records a passed audit` in `extensions/backlog/test/audit.test.ts` passes with its assertions unchanged.
- [ ] #8 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

Today every submit of an implementation branch starts a new landing audit conversation. A later audit reads the earlier audits from the task's comments, so it starts from nothing of its own.

**Why:** the user's words: "it seems to be that similar to the reviewer, it might be worth continuing using the same landing-audit, rather than starting a new one?" Success: one branch talks to one audit conversation, and that audit sees what changed since the submit it audited before.

### Outcome

A branch has one audit conversation for all its submits. Each later submit gives it the previous commit and the new commit, and it checks again what those commits changed.

### Approach

The gate keeps the audit conversation of each branch and, with it, the commit that the conversation's last verdict covered. The first submit of a branch starts the conversation and the small task that shows it under the branch. Every later submit sends one more input to that conversation. A later input repeats every fact of the first input and adds the previous commit. The stored commit moves only when an answer gives a verdict, so a rejected answer leaves it and the next audit compares from the last commit that a verdict covers. The `landing-audit` definition gains a section that tells the audit to compare the two commits and to check a criterion again when what its earlier verdict rested on changed. The line the gate writes on the task, the block message, the override and the closing verdict stay as they are. An audit record that the previous version stored must not stop the gate.

### Scope

**Size:** small change, `extensions/backlog`.
**Milestone:** m-0 "Backlog extension".

**Non-goals:**
- Do not change the line the gate writes on the task, its duplicate check, or the closing verdict. A second submit of the same commit writes no new line.
- Do not trim, restart or compact an audit conversation that has grown.
- Do not change how a submit waits for its audit, the gate deadline, or the override.
- Do not add UI. The sidebar keeps one `landing-audit` line under the branch.
- Do not use one conversation for two branches.

**Files:**
- `extensions/backlog/audit.ts`: the conversation of each branch, the commit its last verdict covered, and the later input.
- `extensions/backlog/server.ts`: the gate's write of the commit that a verdict covered.
- `extensions/backlog/agents/landing-audit.md`: the later-submit section.
- `extensions/backlog/README.md`: the conversation of a branch, the later input and the later-submit rule.
- `extensions/backlog/test/audit-run.test.ts` (new) and `extensions/backlog/test/audit.test.ts`.
- `extensions/backlog/test/e2e/landing-audit.test.ts`: the number of audit children for a branch.

**Related tasks:**
- ULT-106 "Track each landing audit conversation and commit on its Backlog task": it added the record and the reuse rule that a later submit now applies inside one conversation.

### Decisions

1. One audit conversation for each branch, and one sidebar line for that branch: accepted. [user]
2. The line the gate writes on the task and its duplicate check stay as they are. A second submit of the same commit writes no new line. [user]
3. The definition gains a section for a later submit. [user]
4. The gate gives a later submit the previous commit and the new commit. [user]

### Choices I made

- The previous commit is the commit that the conversation's last verdict covered, not the tip of the last submit. A rejected answer proves nothing, so a later audit compares from the last commit a verdict covers.
- A later input repeats every fact of the first input, plus the previous commit. The target, the divergence and the override reason differ for each submit.
- A fast test of the audit run, with no server start, is the check for the reuse. The reuse is the behaviour, and the gate's own tests cover the rest.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #195282. The user settled four points of the idea. First, one audit conversation per branch is the change itself, and one `landing-audit` line in the sidebar for the whole branch instead of one line for each submit is not a problem. [user] Second, the record stays as it is: each audit appends the record whose first line is `Landing audit #<audit> checked <commit>:`, and the duplicate rule does not change, so two submits that audit the same commit can share one record; a later change can remove them. [user] Third, the `landing-audit` definition gains a section for a later submit in the same conversation. [user] Fourth, the gate puts the previous commit and the new commit in the input of a later submit, so the audit compares the two and checks again what changed since the earlier verdict. [user]

Refinement in progress, #195282. Refinement review finding 1, the second submit of the same commit: the user chose to change nothing in the gate's duplicate check. A second submit of the same commit therefore writes no new line on the task, and the task keeps the first verdict. The landing summary still records the override reason. [user, option a] The other review findings are resolved in the draft: the stored layout, the version and the migration left the task, with one constraint kept (a record the previous version stored must not stop the gate); the criterion about the previous commit now names the commit that the last verdict covered; the README criterion names each sentence that becomes false; the criterion about the task line names the existing test and its unchanged assertions; and the test mechanism left the choices.

Approved by the user on 2026-12-13 in #195282.

Rejected: a line on the task for each submit, told apart by the submission. The user chose to leave the gate's duplicate check as it is, so a second submit of the same commit writes no new line.

Refinement review report: the review was not independent in the intended way, because the `refinement-review` agent failed on a usage limit of its model. The same definition ran on `anthropic/claude-opus-5-5`. It reported 1 finding for the user, 4 minor findings, 1 answered finding and 3 "too much" findings.

- The user, the second submit of the same commit: settled by decision 2, which keeps the line and its duplicate check. The consequence is in the non-goals and in criterion 6, because the README sentence about accepted reasons now holds only for the first line.
- Too much, the stored layout, the version and the migration: removed from the Approach, the choices and the criteria. One constraint stays in the Approach: a record the previous version stored must not stop the gate.
- Minor, criterion 3 and the choice disagreed on the previous commit: criterion 3 now names the commit that the last verdict covered.
- Minor, more README sentences become false: criterion 6 names the map sentence, step 4, and the sentence about one sidebar line for each submission.
- Too much, criterion 7 repeated an existing test: kept as the regression that the task line does not change, and the words "unchanged on the base revision" left it.
- Minor, what a later input holds: a choice and a line of the Approach say that it repeats every fact and adds the previous commit.
- Too much, the test mechanism in a choice: removed. The choice now says "a fast test of the audit run, with no server start".
- Answered, two submits at the same time and the restart: no change. One lander runs the gates of a source in order, and the request id of a submit removes a duplicate input after a restart.

No criterion needs a check after the landing. Every criterion can be proved in the branch.
<!-- SECTION:NOTES:END -->
