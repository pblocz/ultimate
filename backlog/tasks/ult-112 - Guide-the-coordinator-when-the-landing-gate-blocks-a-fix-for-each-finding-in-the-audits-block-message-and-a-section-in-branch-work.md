---
id: ULT-112
title: >-
  Guide the coordinator when the landing gate blocks: a fix for each finding in
  the audit's block message, and a section in branch-work
status: Done
assignee: []
created_date: '2026-12-13T16:40:13Z'
updated_date: '2026-12-13T17:05:34Z'
labels: []
dependencies: []
ordinal: 138000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
User's words: "the question is how we got here and how to avoid this in the future. How can we guide the coordinator in the future", then "lets do 1. on 'When the landing gate blocks' to branch-work".

Evidence: #19169 (ULT-108) and #18974 (ULT-95.10) answered audit blocks with overrides and resubmits instead of fixes. #18974 made commit 2c05114e1 (one blank line) to get a new tip with three new override attempts, left that commit unreviewed, kept open review findings as "Not done" or "Needs the user's decision", and put nine extra files only in the override reason, not as a scope change in the notes.

Causes found:
- The lander's hint after a block (`extensions/workspaces/lander.ts`) leads with "Retry with `workspace submit` and `override`"; "fix the cause" appears only after all attempts are used.
- The backlog gate's block message gives the audit's reason for each finding but not how to fix it.
- No coordinator skill says what to do when a gate blocks.

Direction from the user:
1. The backlog gate's block message ends each finding with its fix: an extra file needs an approved scope change in the task notes, after the user approves it; an unmet criterion needs evidence or a recorded user decision; the review criterion needs the new range sent to the same reviewer and a `Review follow-up` line, and each open P0 to P2 finding needs `fixed in`, `no change:` or `user decision:`.
2. A section "When the landing gate blocks" in `extensions/coding-workflow/skills/branch-work/SKILL.md`, general for any gate: fix the cause with a commit or a notes edit; ask the user for each decision and record it; do not commit only to get a new tip; do not start a gate's audit by hand; do not resubmit an unchanged tip; use an override only to point to a user decision that is already recorded.

Constraint: `coding-workflow` must not depend on the optional `backlog` extension, so the audit-specific fixes stay in the backlog gate.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The backlog block message gives the fix after each blocking finding: the evidence-or-decision fix for an unmet task criterion and for an unmet row not in the task, the scope-change-or-remove fix for an extra file, and the submit-again fix for a `Decision` finding. Check: a fast test of `decide` and `blockMessage` asserts each line; before the change the lines have no fix.
- [x] #2 A finding that does not block (an accepted finding, an unchanged listed file) gets no fix, and the ledger record does not change. Check: the existing record tests pass unchanged, and a fast test asserts no `fix` on passing findings.
- [x] #3 After a gate block with attempts left, the lander's hint names the fix first and the override second, with the count of attempts left. Check: a fast test of the hint function in `gates.test.ts`; the e2e attempts parser still reads the count.
- [x] #4 `branch-work` has the section "When the landing gate blocks" with the seven rules of the plan, and the backlog README and `docs/worktrees.md` point to the fix-first order. Check: inspect the three files.
- [x] #5 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
- [x] #6 The `landing-audit` instructions count a user decision recorded in the task notes as meeting a criterion, quoted in the reason, and do not count a decision that only the branch or the override reason states; the `ledger` skill and `branch-work` tell the branch to record the evidence, the changes of plan and the decisions in the notes before the submit. Check: the definition test in `audit.test.ts`; inspect the two skills.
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
Current code: the backlog gate's block message gives each finding with the audit's reason and no fix. The lander's hint after a gate block leads with "Retry with `workspace submit` and `override`". `branch-work` says nothing about a blocked submit.

Change:
1. `decide` in `extensions/backlog/audit.ts` gives each blocking finding a `fix`, by its kind, and `blockMessage` prints it after the reason. The fixes:
   - Unmet criterion (a task criterion or a row not in the task): "Fix: add the evidence that the criterion asks for, in a commit or the task notes. If it cannot be met before the landing, ask the user and record the decision in the task notes."
   - Extra file: "Fix: if the file belongs to the change, ask the user to approve the scope change and record it in the task notes. If not, remove the change to the file."
   - `Decision`: "Fix: none in the branch; the audit's answer disagrees with itself. Submit again."
   `AuditFinding` in `refs.ts` gets the optional `fix`. The ledger record, the findings note and the landing cards do not change.
2. The lander's hint (`extensions/workspaces/lander.ts`) comes from a function in `gates.ts` and names the fix first: "Fix the cause of each block and submit again. Use `override` only for a block that cannot be fixed before the landing: give a reason for each failed gate ID you name. N of 3 override attempts left for this tip." The text after the last attempt does not change.
3. `extensions/coding-workflow/skills/branch-work/SKILL.md` gets a section "When the landing gate blocks", general for any gate: read each finding; fix the cause with a commit or a notes edit; ask the user for each decision that you cannot make and record the answer; do not commit only to get a new tip; do not start a gate's audit by hand; do not resubmit an unchanged tip, except after a technical error or a gate's own error; use an override only to point to a user decision that is already recorded.
4. The backlog README and `docs/worktrees.md` say the same in one line each.

Unchanged: what blocks, what an override can accept, the override count, the audit instructions, the ledger record.

Files:
- `extensions/backlog/audit.ts`
- `extensions/backlog/refs.ts`
- `extensions/backlog/README.md`
- `extensions/backlog/test/server.test.ts`
- `extensions/workspaces/gates.ts`
- `extensions/workspaces/lander.ts`
- `extensions/workspaces/test/gates.test.ts`
- `extensions/coding-workflow/skills/branch-work/SKILL.md`
- `docs/worktrees.md`

Checks: `pnpm test` on the changed test files, the full fast suite, `pnpm check`. Landing: by hand, local fast-forward of `ulti-agent-main`, no push.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in this conversation (#25959), user answers on card 151:
- Lander hint: change it, name the fix first (user).
- How the gate knows a review finding: no detection, "overkill and very prone to errors" (user). Each kind of finding gets one general fix.
- What an override can accept: out of scope, "not the problem we are trying to fix" (user).
Choice made in refinement: an unchanged resubmit stays allowed after a technical error or a `Decision` finding, because those are errors of the audit.

Scope change (user, on card 157): "the workflow should be to record all the evidence in the task, and the audit should read it and consider it. That means that the criterion won't be unmet, because the evidence would already be on the task." Added to the change:
- `extensions/backlog/agents/landing-audit.md`: a criterion is met when the task notes record the user's decision to land without its evidence (quoted in the reason); a decision that only the branch or only the override reason states does not count; a post-landing criterion is met with such a decision.
- `extensions/backlog/skills/ledger/SKILL.md`: record every change of plan, approved extra file and user decision in the notes before the submit; no override for them.
- `branch-work`: record first; rule 7 now says no override for a finding that a record can settle.
- `extensions/backlog/test/audit.test.ts`: the definition test for the new rules.
- Approved files added to the Files list: those three, plus the README line in `extensions/backlog/README.md`.
Separate task (user, card 157): the same audit conversation for each submit of a branch is ULT-113.

Review, #30143, range c6de1f49d..7046ddb91: NEEDS CHANGES
- P1 branch-work rule 6 forbade a same-tip resubmit after a notes fix and the same-tip override: fixed in 95f4477a7 and 40064e89a.
- P2 ledger skill kept command results in commit messages only: fixed in 95f4477a7.
- P2 audit example showed an override for a post-landing check: fixed in 95f4477a7.
- P2 a user decision could waive the review criterion: user decision (card 164): "No", the review cannot be skipped; fixed in 95f4477a7 and 40064e89a.
- P2 failing runs on the old code not recorded: fixed in 95f4477a7.
- Rule 7 condition outside the plan: fixed in 95f4477a7.

Review follow-up, #30143, range 7046ddb91..95f4477a7: NEEDS CHANGES
- P2 the review exception covered only rows that the audit adds, not the review criterion that a task lists: fixed in 40064e89a.
- P1 rule 6 still ended with an unconditional sentence: fixed in 40064e89a.

Review follow-up, #30143, range 95f4477a7..40064e89a: APPROVED. No open findings.

Evidence by criterion (commits 7046ddb91, 95f4477a7, 40064e89a): 1 and 2 server.test.ts block message and passing-finding tests; 3 gates.test.ts hint test (fails against the old hint text); 4 inspect branch-work, backlog README, docs/worktrees.md; 5 this Review section; 6 audit.test.ts definition test (fails on the base instructions), inspect the ledger skill. `pnpm test --run` 250 files, 1696 tests; `pnpm check` passed; mutation on the changed lines of audit.ts and gates.ts: no survivor after the note-line assertion.

Landing: by hand, local fast-forward of `ulti-agent-main`, no push (user).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed by hand at the user's request: local fast-forward of `ulti-agent-main` to 1a70425cf, no push. No landing audit ran.

The backlog gate's block message now ends each blocking finding with its fix: evidence or a recorded user decision for an unmet criterion, an approved scope change in the task notes or a removed change for an extra file, a new submit for a `Decision` finding. The lander's hint after a gate block names the fix before the override. `branch-work` has the section "When the landing gate blocks": record first, fix each cause, ask the user and record the answer, no commit only for a new tip, no audit by hand, a same-tip resubmit only after a gate input changed or a gate error, an override only for a block that cannot be fixed before the landing and naming the recorded user decision. The `landing-audit` instructions count a user decision recorded in the task notes as meeting a criterion, except the review criterion, which a user decision or an override cannot skip; one review finding can still be settled by a user decision. The `ledger` skill tells the branch to record each check, change of plan and decision in the notes before the submit.

Evidence: fast tests for the block lines, the passing findings, the hint (fails against the old text) and the audit instructions (fail on the base); `pnpm test --run` 250 files, 1696 tests; `pnpm check` passed; mutation on the changed lines with no survivor. Review #30143 approved after two follow-up rounds. Follow-up idea: ULT-113, the same audit conversation for each submit of a branch.
<!-- SECTION:FINAL_SUMMARY:END -->
