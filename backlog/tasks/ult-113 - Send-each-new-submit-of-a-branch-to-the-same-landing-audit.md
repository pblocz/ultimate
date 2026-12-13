---
id: ULT-113
title: Send each new submit of a branch to the same landing audit
status: Done
assignee: []
created_date: '2026-12-13T16:56:33Z'
updated_date: '2026-12-13T22:33:33Z'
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
- [x] #1 A second submit of one branch sends its input to the conversation of the first submit and starts no second audit conversation. Check: one fast test that runs two submits of one branch and asserts one audit conversation that takes both inputs.
- [x] #2 A submit of another branch starts its own audit conversation. Check: one fast test that runs two branches and asserts two audit conversations.
- [x] #3 The input of a branch's first submit names no previous commit, and the input of a later submit names the commit that the conversation's last verdict covered. Check: one fast test that runs two submits and asserts the previous-commit line of each input.
- [x] #4 A submit whose answer gave no verdict does not move that commit. Check: one fast test of the gate with an answer that holds no JSON block, which asserts that the stored commit is unchanged.
- [x] #5 The `landing-audit` definition tells the audit to compare the previous commit with the new one, and to check a criterion again when what its earlier verdict rested on changed. Check: one test that reads `extensions/backlog/agents/landing-audit.md` and finds both statements.
- [x] #6 `extensions/backlog/README.md` says that a branch has one audit conversation for all its submits and what a later input gives the audit, and its three sentences that name one conversation for each submission are corrected. Check: read the README; it holds the new text and no sentence that a submit starts an audit conversation.
- [x] #7 A passed audit still writes the same line on the task, with one line for each criterion. Check: the existing fast test `records a passed audit` in `extensions/backlog/test/audit.test.ts` passes with its assertions unchanged.
- [x] #8 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

Implementation in #32068, branch ultimate/07e051-32068, tips e1cb4a217, 3bd168e1f and 79d384f8.

## Cards 183 and 184

Card 183, two decisions, option a on both: [user]
- A submit of a commit whose audit ended with a technical error records its verdict on the task, after the technical record. `extensions/backlog/audit.ts` skips a record only when the task holds a verdict for the same audit and commit, so a technical record no longer stands in for a verdict. This changes the duplicate check that the non-goals froze.
- The change to `extensions/backlog/test/server.test.ts` is approved as a scope change. Its fake of the gate's sources gains `covered: noEffect`, and the task's Files list does not name that file.

Card 184 was the approval of the whole task in refinement; the four decisions it settled are in the implementation notes above.

## Drift from the approved plan

- `extensions/backlog/test/server.test.ts` is outside the Files list, approved on card 183.
- The duplicate check changed, approved on card 183.
- `extensions/backlog/test/e2e/landing-audit.test.ts`: the case `blocks by code a task out of progress, archived or missing, and committed files with uncommitted changes` asserted one audit conversation for its submit, which the new rule changes. It now asserts that the submit reuses the branch's conversation and reads the submit's own input. The plan names this file for the number of audit children; this is the same assertion, moved.
- The definition also gained one sentence about the closing of the profile: no. The definition's first paragraph now names the previous commit among the input's facts, and its "Earlier audits" section says the gate writes one record for each commit it gives a verdict on.

## Acceptance criteria: evidence

1. **A second submit of one branch sends its input to the conversation of the first submit and starts no second audit conversation.** `extensions/backlog/test/audit-run.test.ts`, "sends a second submit of a branch to the conversation of the first": two submits of branch 5 reach conversation 901 both times, one child is created, and the later submit opens the audit record once. Failed on base: [901, 902].
2. **A submit of another branch starts its own audit conversation.** Same file, "starts an audit conversation for each branch": branches 5 and 6 reach 901 and 902. It passed on the base revision as well, as the regression for behaviour that must not change.
3. **The first input names no previous commit, and a later input names the commit that the last verdict covered.** Same file, "names in a later input the commit that the conversation last covered": `Previous commit: none`, then `Previous commit: "aaaaaaa"`. Failed on base: no such line. Also end to end in `extensions/backlog/test/e2e/landing-audit.test.ts`, "blocks unmet criteria and extra files, then passes what the audit accepts for an override reason": one audit conversation takes both inputs, `inputs[0]` holds `Previous commit: none` and `inputs[1]` holds the tip that the blocked verdict covered.
4. **A submit whose answer gave no verdict does not move that commit.** `audit-run.test.ts`, "keeps the covered commit when the answer gives no verdict": after a pass covers aaaaaaa, an answer with no JSON block leaves `{ conversation: 901, commit: 'aaaaaaa' }`, and the next input names aaaaaaa. Failed on base: no stored record. `audit.test.ts`, "keeps the commit that a verdict covered, and none for an answer without a verdict": the gate keeps the commit for a pass and keeps none for a rejected answer or a `NoAnswer`. Failed on base.
5. **The `landing-audit` definition tells the audit to compare the previous commit with the new one, and to check a criterion again when what its earlier verdict rested on changed.** `audit.test.ts`, "tells the audit what a later submit in its own conversation adds": reads `extensions/backlog/agents/landing-audit.md` and finds `A later input names the previous commit as well`, `Compare the previous commit with the new tip` and `Check a criterion again when what your earlier verdict rested on changed`. Failed on base: the text was absent.
6. **The README says that a branch has one audit conversation for all its submits and what a later input gives, and its three sentences that name one conversation for each submission are corrected.** Read in this tree: step 4 says "The gate starts one audit conversation for the branch" and "Every later submit of the same branch sends one more input to that conversation, and the input also names the previous commit: the commit that the conversation's last verdict covered" (`README.md:171`); the `backlog.audits` paragraph maps each branch, with the commit its last verdict covered, and says "a branch has at most one audit" (`:183`); the sidebar paragraph says one line "while its audit runs" (`:194`). `rg -n "each submission|one submission|per submission|for each submit|Its first input|Every audit appends"` over `extensions/backlog/README.md`, `agents/landing-audit.md` and `audit.ts` finds no hit. The duplicate-rule paragraph now gives the rule for each commit, the accepted reasons of a later override and the technical record (`:190`).
7. **A passed audit still writes the same line on the task, with one line for each criterion.** `audit.test.ts`, "records a passed audit", with its assertions unchanged: the header `Landing audit #41 checked <commit>: passed.` and the two criterion lines. It passes in this tree and passed on the base revision.
8. **The change passed a recorded code review.** The Review sections below; the last covers the submitted tip 79d384f8 with APPROVED and no open finding.

## Verification in this tree, tip 79d384f8

- `pnpm test --run extensions/backlog/`: 8 files, 118 tests passed.
- `pnpm test:e2e --run extensions/backlog/test/e2e/landing-audit.test.ts`: 12 tests passed.
- `pnpm exec vp check --no-fmt extensions/backlog/`: no warnings, lint errors or type errors in 21 files.
- Mutation and base runs: the commit messages of e1cb4a21 and 3bd168e1 hold the commands and their results. The final range run gave 40 mutants, 39 killed, 1 survivor at `audit.ts:491`, which changes `startsWith` to `endsWith`; the comment body of a technical record is exactly that text, so the two agree for every record the gate writes, and the mutant is equivalent.

## Review

Review, #32993, range 42c140d6a..e1cb4a21: NEEDS CHANGES
- [P2] a verdict after a technical error on the same commit is never recorded, `extensions/backlog/audit.ts:482`: fixed in 3bd168e1
- [P2] the README stated the duplicate rule wrongly, `extensions/backlog/README.md:190`: fixed in 3bd168e1
- [P3] false sentences in the definition and in the duplicate-check comment, `extensions/backlog/agents/landing-audit.md:28` and `:40`, `extensions/backlog/audit.ts:484`: fixed in 3bd168e1 and 79d384f8
- [P3] the e2e test read the audit's first input, which was the earlier direct gate run, and did not assert the reuse, `extensions/backlog/test/e2e/landing-audit.test.ts:487`: fixed in 3bd168e1
- [P3] the recorded base run named 4 tests and the file had 7, commit e1cb4a21: fixed in the message of 3bd168e1, which records the base run of all 32 tests of both files
- [P3] the fast test counts document writes, `extensions/backlog/test/audit-run.test.ts:217`: no change: it is the only assertion that kills the mutant that removes the early return of `startAudit`, because the transaction's own re-check returns the existing record before a child is created; the reviewer withdrew the finding
- [P3] a gate in flight during the upgrade starts a second audit, `extensions/backlog/audit.ts:610`: no change: it happens once and does not stop the gate
- [P3] `extensions/backlog/test/server.test.ts:1191` is outside the Files list: user decision: approved on card 183, option a
Decisions: the user chose option a on both questions of card 183: a verdict follows a technical record of the same commit, and the one line in `extensions/backlog/test/server.test.ts` is approved.

Review follow-up, #32993, range e1cb4a21..3bd168e1: APPROVED. Both P2 findings fixed; the P3 findings fixed, withdrawn or kept with the reasons above.

Review follow-up, #32993, range 3bd168e1..79d384f8: APPROVED. The last P3 is fixed. The three reviews cover 42c140d6a..79d384f8 with no open finding.

Corrections to the notes above, from reading them back.

- The drift bullet about the definition has one garbled sentence; it means only this: the definition's first paragraph now names the previous commit among the input's facts, and its "Earlier audits" section says that the gate writes one record for each commit it gives a verdict on. The definition has no other change, and nothing about a profile changed.
- Criterion 6 cites the `backlog.audits` paragraph at `README.md:184`, not `:183`.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-13T22:31:09Z

---

Landing audit #34267 checked 79d384f: passed.
- Criterion 1: met. `extensions/backlog/test/audit-run.test.ts:205` runs two submits of branch 5 and asserts inputs `[901, 901]` and one created child; commit e1cb4a21 records the file passing.
- Criterion 2: met. The same file at `:232` runs branches 5 and 6 and asserts inputs `[901, 902]`; commit e1cb4a21 records the file passing.
- Criterion 3: met. The same file at `:251` asserts `Previous commit: none` then `Previous commit: "aaaaaaa"`, and `audit.ts` adds the line to `auditPrompt`; the e2e case asserts both lines end to end.
- Criterion 4: met. The same file at `:261` asserts the stored record stays `{ conversation: 901, commit: 'aaaaaaa' }` after an answer with no JSON block, and `audit.test.ts` asserts `covered` stays empty for a rejected answer and a `NoAnswer`.
- Criterion 5: met. `audit.test.ts` reads `extensions/backlog/agents/landing-audit.md` and finds both statements; the definition diff holds `Compare the previous commit with the new tip` and `Check a criterion again when what your earlier verdict rested on changed`.
- Criterion 6: met. I read the README at the tip: step 4, the `backlog.audits` paragraph and the sidebar sentence give one conversation for the branch, the previous commit and one line while its audit runs. Searches for `each submission`, `per submission`, `Its first input` and `Every audit appends` find no hit.
- Criterion 7: met. `git diff` shows the test `records a passed audit` unchanged against `ulti-agent-main`, assertions included, and commit 3bd168e1 records `pnpm test --run extensions/backlog/` passing with 118 tests; the sole later commit changes one comment in `audit.ts`.
- Criterion 8: met. The Review sections of the notes cover `42c140d6a..e1cb4a21`, `e1cb4a21..3bd168e1` and `3bd168e1..79d384f8`, which ends at the tip; both P2 findings are fixed in 3bd168e1 and every P3 finding has a result.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 0b6447a1921fb6cb7191bcb7b575b646e1578ba6 on ulti-agent-main (#23144), 4 commits.

A branch now sends every submit to one landing audit conversation. The gate keys `backlog.audits` by branch and keeps the commit that the conversation's last verdict covered, so a later input names that commit and starts no second conversation. An answer without a verdict leaves the commit in place. The `landing-audit` definition and the README gained the rule for a later submit, and the gate records a verdict after a technical record of the same commit. The evidence is the commit messages, which record `pnpm test --run extensions/backlog/` passing with 118 tests, the e2e file passing with 12 tests, and `vp check` with no findings; the tests the criteria name are in this tree and assert the behaviour. The landed result is not proved yet, because the landing has not happened.
<!-- SECTION:FINAL_SUMMARY:END -->
