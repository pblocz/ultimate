---
id: ULT-34.9
title: Close the ledger task when its work lands
status: Done
assignee: []
created_date: '2026-12-06T14:15:57Z'
updated_date: '2026-12-11T02:59:41Z'
labels:
  - coding-workflow
  - ledger
  - workflow
milestone: m-0
dependencies:
  - ULT-34.5
  - ULT-34.7
parent_task_id: ULT-34
priority: low
type: enhancement
ordinal: 46000
complexity: 3
effort: 3
uncertainty: 4
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Part of the scoped task workflow (ULT-34). Replaces ULT-4, which is archived, so that the task is a child of ULT-34.

A landing is the moment the durable record must match the code. Nothing checks the ledger today, so a task can stay In Progress after its work lands and the record rots.

The branch-task link (ULT-34.5) and the landing gate (ULT-34.7) already name the task that a submission lands. This task keeps the rest: when the work lands, the task closes with its evidence, and the ledger and the code agree.

Refine this task before implementation.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A landed implementation branch closes its task into the last configured status. The ledger commit subject is `Ledger: close TASK-1`, and the task file is its only change. Check: `pnpm test:e2e extensions/backlog/` after a real landing.
- [x] #2 The final summary starts with `Landed as <sha> on <target> (#<lander>), N commits`, then `pushed to <remote>/<target>` when the push succeeded, then the override reasons when the submit had any. Check: the same suite reads the final summary of the task.
- [x] #3 The final summary holds the sentences of the `landing-audit` answer below the landing line. Check: the same suite, with a fixed audit answer.
- [x] #4 Only the criteria that the audit found met are checked. A criterion that an override accepted stays unchecked and appears in the summary with its reason. Check: the same suite, with an override that accepts one unmet criterion.
- [x] #5 No Definition of Done item is checked. Check: the same suite reads the task file.
- [x] #6 An audit answer without a closing summary does not stop the submit: the task closes with the landing line alone, and a warning names the audit. Check: the same suite, with a fixed answer without a summary, and the recorded warnings.
- [x] #7 A landing whose submission has no kept verdict writes no ledger. Check: the same e2e suite.
- [x] #8 A second delivery of the same landing event writes no second ledger commit. Check: the same e2e suite delivers the event twice.
- [x] #9 A landing of a refinement branch, and a landing of a branch with no task link, write no ledger. Check: the same e2e suite.
- [x] #10 A task in another status than the in-progress one is not moved, and the branch gets a note with the task ID and its status. Check: the same e2e suite, with a status change after the audit.
- [x] #11 A close leaves a note in the branch with the task ID, the status it closed into and the ledger commit. Check: the same e2e suite.
- [x] #12 The extension README and step 7 of the `ledger` skill describe the automatic close. Check: read `extensions/backlog/README.md` and `extensions/backlog/skills/ledger/SKILL.md`.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

A ledger task stays in the in-progress status after its work lands. The board then shows work as unfinished that is already on the target branch, and the record rots.

**Why:** the parent epic ULT-34 ends its flow with the move to the last status at landing. ULT-34.7 built the landing gate and wrote "Do not write the ledger from the gate, and do not close the task. ULT-34.9 owns the close." Step 7 of the `ledger` skill tells the branch to close the task after the landing, but `workspace submit` concludes the branch, so the branch cannot do it reliably.

### Outcome

When a branch with an implementation task lands, the task closes into the ledger's last configured status (`Done` in this project), with a final summary that names the landing and cites the evidence that the audit judged.

### Approach

The backlog extension already reacts to branch events: after a start, it moves the task into the in-progress status of `backlog.workflow`. A second reaction listens for `workspaces.landed`, which the lander emits in the commit that records the outcome, and closes the task of the landed branch. The ledger write reuses the close path of the `backlog` tool, and its commit holds the task file only. Its subject reads `Ledger: close <task>`.

A landing also happens when only the push fails, so the close does not depend on the push.

The audit gate keeps its per-criterion verdict for the submission, so the reaction after the merge checks exactly the criteria that the evidence proved. The `landing-audit` agent writes the closing summary as part of its answer, from the material it already read, and the reaction writes the landing line above it.

```mermaid
flowchart LR
  sub["workspace submit"] --> gate["backlog.audit<br/>Evidence and Scope"]
  gate -- block --> fix["Branch fixes it"]
  gate -- pass --> checks["Lander checks"]
  checks -- fail --> fix
  checks -- pass --> merge["Merge into the target"]
  merge --> landed["workspaces.landed"]
  landed --> close["Close the ledger task"]
  close --> ledger["Last status, final summary,<br/>ledger commit"]
  close --> note["Note in the branch"]
  merge -.-> push["The push can fail:<br/>the task still closes"]
```

The final summary of the task then reads:

```
Landed as 1c4bc01 on ulti-agent-main (#93372), 3 commits, pushed to origin/ulti-agent-main.

The close reacts to workspaces.landed, which the lander emits in the commit that
records the outcome, and writes the ledger from the audited verdict. The audit gate
now keeps its per-criterion verdict for each submission. A missing closing summary
does not stop a submit: the warning names the audit so the gap can be looked at.
```

### Scope

**Size:** one branch, `extensions/backlog`.

**Non-goals:**
- Do not reopen a task when a landing fails. The close runs after the merge, so a failed landing never moved the task.
- Do not change the gate's verdicts, its block messages or its findings notes. ULT-34.7 owns them.
- Do not add a setting to turn the close off.
- Do not change the board or the task card. They show the status they read.
- Do not stop a submit because the audit answer has no closing summary.

**Files:**
- `extensions/backlog/audit.ts`: the verdict is kept for the submission.
- `extensions/backlog/server.ts`: the close after a landing.
- `extensions/backlog/refs.ts`: the types of the kept verdict.
- `extensions/backlog/agents/landing-audit.md`: the closing summary it writes.
- `extensions/backlog/README.md`: the close after landing.
- `extensions/backlog/skills/ledger/SKILL.md`: step 7 matches the automatic close.
- `extensions/backlog/test/server.test.ts`: the answer with and without a summary.
- `extensions/backlog/test/e2e/landing-audit.test.ts`: the close after a real landing.

**Related tasks:**
- ULT-34.7 (Done) Audit the process and the criteria in a landing gate: it builds the gate and the verdict that this close reads.
- ULT-34.6 (Done) Add landing gates and a submit override to the lander: it emits the event this close reacts to.

### Decisions

1. Where the close runs: after the merge, from `workspaces.landed`. [user] Rejected: inside the `backlog.audit` gate, because a gate passes before the checks, the merge and the push, so a failed landing would leave a closed task with no code on the target.
2. What the final summary holds: the `landing-audit` agent writes it, and the extension writes the landing line above it. [user] Rejected: a summary built from the landing event alone, because it repeats the commit subjects and says nothing about the evidence.
3. Which criteria the close checks: only the ones that the audit found met. A criterion that an override accepted stays unchecked, and its reason goes into the summary. [user] Rejected: checking every criterion, because the record would claim a criterion that the audit found unmet.
4. A missing closing summary: the submit still lands. The task closes with the landing line alone, and the host records a warning that names the audit, so the gap can be looked at. [user]

### Choices I made

- An implementation branch only. A refinement branch, or a landing with no task link, writes no ledger.
- A landing whose submission has no kept verdict writes no ledger. A landing from before this change has none, so old landings stay for a manual close.
- A task that is already in the last configured status is skipped, so a second delivery of the same landing changes nothing.
- A task in another status than the in-progress one is not moved. The branch gets a note with the task ID and its status.
- The close needs the criteria numbers of the task to match the audit's. A task whose criteria changed in between is not closed, and the branch gets a note.
- The Definition of Done items stay unchecked, because the audit judges only the acceptance criteria.
- A failed ledger write is reported as a notice and a note in the branch. It is not retried.
- A close leaves a note in the branch: the task ID, the status it closed into and the ledger commit.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
From ULT-4. The user's words: another task can be the landing integration, so there is an automated process when landing something on the task. But that is really not necessary, as the project has no automated landing today.

## Triage 2026-12-09, checked at 23e0161c

Origin: #17425, "Archive and recreate", and #2146, "Another task can be the landing integration, so there is an automated process when landing something on the task, but that is really not necessary as we have seen that right now the project itself does not have any landing." Created in 97731648f. Siblings: ULT-34.10 (same commit, recreated from ULT-26).

Record: type enhancement; no criteria and no plan; no open points.

Estimate: complexity 3, effort 3, uncertainty 4; one branch.
- The change stays in `extensions/backlog` and touches `server.ts`, `audit.ts`, `README.md`, `skills/ledger/SKILL.md` and the audit tests, five or more files in one owner folder. Uncertainty 4, because the sentence that justifies the task is false today and two design points need the user.

Claims tested:
- "the project has no automated landing today" (notes): false. Evidence: `git ls-files extensions/coding-workflow/lander.tsx extensions/workspaces/refs.ts` returns both files, and `extensions/workspaces/api.ts:66` declares `registerGate(id, gate)`. ULT-34.6 (Done) added the landing gates.
- "Nothing checks the ledger today": false. Evidence: `extensions/backlog/README.md:141` starts "## The landing audit", which registers the gate `backlog.audit`, and `extensions/backlog/audit.ts:250-252` blocks a submit unless the task has status `In progress`.
- "a task can stay In Progress after its work lands and the record rots": holds. Evidence: `grep -rn "close" extensions/backlog/audit.ts` returns no close of a task, and `grep -rn "action: 'close'" extensions` returns nothing outside `extensions/backlog`.
- "when the work lands, the task closes with its evidence, and the ledger and the code agree" (the change to make, absent today): holds. Evidence: the two commands above, and `grep -rn "SubmissionLanded" extensions web server lib` returns only tests and the dream automations, so no extension writes the ledger on landing.
- "Replaces ULT-4, which is archived": holds. Evidence: `git show --name-status 97731648f` shows `R092 backlog/tasks/ult-4 - ... -> backlog/archive/tasks/ult-4 - ...`.
- "The branch-task link (ULT-34.5) and the landing gate (ULT-34.7) already name the task that a submission lands": holds. Evidence: `extensions/backlog/server.ts:926-927` reads `settings.task` in the `start-task` reactor, and `audit.ts:250-252` reads the task of the submit. ULT-34.5 is Done with 25/25 criteria and ULT-34.7 Done with 44/44.
- Title: the title and the description agree.

Paths checked: `extensions/backlog/server.ts`, `extensions/backlog/audit.ts`, `extensions/backlog/README.md`, `extensions/backlog/skills/ledger/SKILL.md`, `extensions/workspaces/api.ts`, `extensions/workspaces/refs.ts`, `extensions/coding-workflow/lander.tsx`.

Context:
- Today: the landing audit runs before the merge and blocks a submit unless the task is `In progress` and the evidence proves each criterion. It sends its findings to the branch as a note and never closes the task. `extensions/workspaces/refs.ts:72` declares the event `workspaces.landed`, which no code uses to write the ledger.
- ULT-34.7 (Done) leaves the close to this task: "Do not write the ledger from the gate, and do not close the task. ULT-34.9 owns the close."
- ULT-34.6 (Done) leaves the close to this task: "Do not write override notes to a task or close a task. ULT-34.9 owns task closure."
- ULT-43 (Done) leaves the close to this task: "Do not change the ledger close after a landing. ULT-34.9 owns it."
- The ledger skill waits for this task: `extensions/backlog/skills/ledger/SKILL.md:38` says "Automatic close is planned in ULT-34.9."
- Decided: the task is part of ULT-34 and its content replaces ULT-4, which is archived (commit 97731648f and the archive note of ULT-4).
- related: ULT-34.7, the same landing gate `backlog.audit` in `extensions/backlog/audit.ts`, with a different outcome: it audits and does not close.
- related: ULT-8, an automated workflow around ledger tasks, with a different outcome: it triggers work when a task is created, not a close after a landing.
- Milestone: m-0 fits, because it holds ULT-34.7 and ULT-34.2, with the same owner folder `extensions/backlog` and the same subject.

Questions for the user:
- Does the close run before the merge, in the audit gate, or after the merge, from the `workspaces.landed` event? The code offers both ways, and a gate passes before the code lands.
- When a submit overrides a blocked audit, does the close still move the task to `Done`, and what does it record? The gate holds the override reason, and the close is the durable record.

Not checked: the audit end-to-end suite `extensions/backlog/test/e2e/landing-audit.test.ts`, so the runtime behaviour comes from reading the code; the board and the other UI surfaces; no repro, because the task holds no bug or repro.

Approved by the user on 2026-12-11 in #100738.

Refined with `refine-task`. The three open points of the triage are closed as decisions 1 to 3, and the user added decision 4.

Rejected: closing inside the `backlog.audit` gate: a gate passes before the checks, the merge and the push, so a failed landing would leave a closed task with no code on the target.
Rejected: reopening the task on `workspaces.landing-failed`: an undo path with two ledger writes and a status that moves to `Done` and back on screen.
Rejected: a closing summary built from the landing event alone: it repeats the commit subjects and says nothing about the evidence.
Rejected: checking every acceptance criterion at the close: the record would claim a criterion that the audit found unmet.
Rejected: stopping a submit whose audit answer has no closing summary. The user's words: "we shouldn't use edge cases to derive how this works. We should probably add some logging, maybe a warning that the submit did not have any summary, so we can then look at that."
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 8f111cf87d5522b33f7cc11a1cf5d793455ca92f on ulti-agent-main (#102653), 2 commits: 8a0d32ae "Close audited ledger tasks after landing" and the merge 8f111cf8. The task stayed In progress because the close feature landed inside this same submit, so no close of its own ran.

Evidence, at this close:
- `vitest run --config test/e2e/vitest.config.ts extensions/backlog/` prints 5 files and 23 tests passed in 58.89 s, with exit code 0. This is the suite that criteria 1 to 11 name, including `landing-audit.test.ts` with its 11 tests: a close after a push that writes only the task file, a duplicate landing that writes nothing, a missing audit summary, a status changed after the audit, and a criterion changed text with the same number.
- Criterion 12: `extensions/backlog/README.md` holds the section "Close a task after landing" at lines 159 to 167, and step 7 of `extensions/backlog/skills/ledger/SKILL.md` is "Close after landing (Done)".
- The feature works on a live landing: ULT-85 closed itself when 78503a3f landed, with six criteria checked and the commit subject `Ledger: close ULT-85`.
- A later landing, e19e0981 from the parent repository, wrote no close. That is the papercut this task does not cover: a branch started in `/repo` holds the ledger in `/repo/src`, so the close needs the ledger's checkout, not the branch's.
<!-- SECTION:FINAL_SUMMARY:END -->
