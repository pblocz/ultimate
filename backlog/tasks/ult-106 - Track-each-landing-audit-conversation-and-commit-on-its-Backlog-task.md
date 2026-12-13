---
id: ULT-106
title: Track each landing audit conversation and commit on its Backlog task
status: Done
assignee: []
created_date: '2026-12-13T02:24:32Z'
updated_date: '2026-12-13T04:33:56Z'
labels: []
milestone: m-0
dependencies: []
type: feature
ordinal: 132000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Record the conversation ID and the commit checked for each landing audit on its Backlog task. This lets follow-up audit agents find and read the previous audits.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 An audit that passes appends one committed comment to the task, authored `landing-audit`, that starts `Landing audit #<audit> checked <short commit>: passed.`, then one line for each acceptance criterion with its verdict and its reason. Check: the case `records a passed audit` in `test/audit.test.ts`; when the gate returns, the ledger holds one new commit whose only change is the task file, the worktree is clean, and the file holds that header and each criterion's own line.
- [x] #2 A blocked audit appends one comment that starts `Landing audit #<audit> checked <short commit>: blocked.` and holds each criterion's verdict and reason, met and unmet, and each extra file with its reason. Check: the case `records a blocked audit`, with an answer that meets one criterion, leaves another unmet and names one extra file: one comment, that header, the met line, the unmet line with its reason, and the extra file with its reason.
- [x] #3 A record whose findings all pass says `passed with findings` and keeps both reasons of each accepted finding: the audit's reason and the accepted reason. Check: the case `records an accepted finding`, with an override reason and an answer that accepts one criterion and one extra file: that header, each line still reads unmet, and each line holds both reasons.
- [x] #4 An answer with no valid JSON block appends one comment that starts `Landing audit #<audit> checked <short commit>: technical error, no verdict.`, with no criterion line. Check: the case `records a technical error`.
- [x] #5 An audit that ends without an answer appends the same technical-error record. Check: the case `records an audit without an answer`.
- [x] #6 A gate that blocks before an audit runs writes no record and starts no audit. Check: the case `records nothing for a block by code`, on the task out of progress, the archived task, the missing task and the committed file with uncommitted changes: the gate blocks, the audit effect is not called, the task holds no comment, and the ledger's HEAD does not move.
- [x] #7 A second gate run for the same submission appends no second record, also with a new gate instance and new sources. Check: the case `does not repeat a record`.
- [x] #8 A new submission of the same commit appends its own record, with its own audit ID. Check: the case `records each submission`.
- [x] #9 A record the ledger cannot commit leaves the ledger as it was and does not change the verdict. Check: the case `leaves the ledger as it was`, once with uncommitted changes in the task file and once with a `pre-commit` hook that fails: the gate result is unchanged, and the file, the index and HEAD match their state before the gate.
- [x] #10 A failed record write reports a host warning that names the task and the audit. Check: the case `warns when the record fails`.
- [x] #11 The board's task detail prints each comment's body as text. Check: a case in `test/web/board.test.ts` with two comments in the CLI's shape prints both bodies and no `[object Object]`.
- [x] #12 The `landing-audit` definition lists exactly the tools `read`, `bash` and `codemode`. Check: a case in `test/audit.test.ts` reads the definition file's frontmatter and compares the list.
- [x] #13 The persona's earlier-audit section states the reuse condition, names the audit and the commit, says why a criterion was checked again, and says to check again when the earlier text or the commit cannot be recovered. Check: a case in `test/audit.test.ts` reads the definition and finds each of those statements.
- [x] #14 The persona's read-only rule keeps codemode to reads and forbids `ultimate.action`. Check: a case in `test/audit.test.ts` reads the definition and finds both statements.
- [x] #15 A file of the branch worktree that the submit does not commit keeps its content and stays uncommitted after the gate. Check: the case `leaves unrelated changes alone`.
- [x] #16 The Workspaces gate contract states that a gate may commit the target branch and must not change the submitted worktree or the lander's documents. Check: read `extensions/workspaces/api.ts`; the `LandingGateContext` doc comment holds both statements.
- [x] #17 The extension README explains the record and when a later audit may reuse a verdict. Check: read `extensions/backlog/README.md`; it holds that text.
- [x] #18 Step 6 of the ledger skill tells the branch to read the last record before it submits again. Check: read `extensions/backlog/skills/ledger/SKILL.md`; step 6 holds that instruction.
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

The landing gate `backlog.audit` audits every submit of an implementation branch with a read-only agent. The verdict reaches the branch, the landing card and the `backlog.audits` document, and nothing of it reaches the Backlog task. So each new submit starts the audit from nothing: it cannot see what an earlier audit of the same task already proved, and the person who reads the task sees no audit at all.

**Why:** the user's words: "we might also need to have the audit agent recorded on the task itself, so follow-up audit agents can read the previous conversations, the previous audits." Success: the task holds one record per audit, and a later audit reuses the evidence that is still valid instead of redoing it.

### Outcome

Every landing audit of an implementation branch appends one record to its Backlog task, and the `landing-audit` agent reads those records and reuses the verdicts whose evidence did not change.

### Approach

The gate holds the audit's JSON answer, so it builds the record and commits it before it returns the verdict. The record is one comment per audit, in the task's comment field, authored `landing-audit`: the audit conversation, the commit checked and the verdict, then one line for each acceptance criterion with its verdict and its reason, then one line for each extra file with its reason. The lander reads the target after the gates, so the record's commit is in the base it merges onto. A record the ledger cannot commit leaves the task file as it was, reports a host warning that names the task and the audit, and does not change the verdict. A gate that never answers writes nothing: the runner reports a deadline without waiting for the gate, and a cancel stops it.

The gate takes its remaining effects through the injected sources that already give it the branch link, the task and the workflow: the branch worktree, the audit run, the record write, the findings and the kept verdict. So `extensions/backlog/test/audit.test.ts` drives the whole gate in the fast suite, with a temporary ledger, the production ledger writer, a scripted Backlog CLI and fake effects, and no server.

The `landing-audit` definition adds `codemode` and a section on earlier audits. It reads the task's earlier records. It reuses an earlier verdict, met or unmet, only when neither the commits since that audit's commit nor anything else the earlier audit read changes what the criterion rests on: the task's own text, the divergence and the override reason. It names the audit and the commit. Otherwise it checks the criterion again and says why. When it cannot recover the earlier text or resolve the commit, it checks again. Codemode is for reads only: `ultimate.action` and the tools that change state stay out.

The comment field never matched the CLI's shape. `TaskDetail.comments` is typed as text, while the CLI returns one object per comment with `body`, `author` and `createdAt`, so the board's task detail prints `[object Object]` for any task that has a comment. The detail takes the CLI's shape and prints each body, and its look does not change.

The Workspaces gate contract says only that a gate must not change the checkout. The task states the boundary it relies on, so a later gate knows what it may write.

```mermaid
flowchart LR
  A[Submit] --> B[Gate backlog.audit]
  B --> C[Audit conversation, read-only]
  C --> D[JSON verdict]
  D --> E[Record comment on the task]
  B -->|status or worktree check fails| X[Block, no audit, no record]
  E --> F[Next audit reads the records]
```

### Scope

**Size:** one branch, `extensions/backlog`, plus the gate contract text in `extensions/workspaces`.

**Non-goals:**
- Do not change the lander, the gate runner, the landing card or the audit's JSON answer and parser. ULT-34.6 and ULT-34.7 own them.
- Do not change what a gate may decide, or the deadline and cancel behavior.
- Do not write a record when the gate blocks before an audit runs: a wrong status, an archived or missing task, or an uncommitted file that the submit commits.
- Do not write a record when the gate never reached an answer: a deadline, a lander cancel or a host close.
- Do not change the block message, the branch note or the landing card.
- Do not change the close of a landed task or its final summary. ULT-34.9 owns them.
- Do not record the audit's closing summary: the close already writes it.
- Do not put the listed files that did not change in the record: the landing card shows them.
- Do not show the author or the time of a comment in the board.
- Do not let an agent write the ledger.

**Files:**
- `extensions/backlog/audit.ts`: build the record from the verdict, record it, restore the task file when its commit fails, record an audit that gave no verdict, and take the gate's effects from its injected sources.
- `extensions/backlog/server.ts`: supply those effects from Workspaces, Subagents, Lineage and the harness, and write the record comment with the clean-file check and the warning.
- `extensions/backlog/refs.ts`: the CLI's shape of a task comment in the task detail.
- `extensions/backlog/web.tsx`: print each comment's body in the task detail.
- `extensions/backlog/agents/landing-audit.md`: `codemode`, the earlier-audit section, and the read-only rule for codemode.
- `extensions/backlog/README.md`: the record and when a later audit can reuse a verdict.
- `extensions/backlog/skills/ledger/SKILL.md`: step 6 reads the last record before a new submit.
- `extensions/backlog/test/audit.test.ts` (new): the gate's record behavior.
- `extensions/backlog/test/server.test.ts`: the record writer and the comment shape.
- `extensions/backlog/test/web/board.test.ts`: the task detail prints a comment.
- `extensions/workspaces/api.ts`: the gate contract states what a gate may write.
- `extensions/workspaces/README.md`: the same boundary in the gate section.

**Related tasks:**
- ULT-34.7 Audit the process and the criteria in a landing gate: it built the gate and the persona that this task extends.
- ULT-34.9 Close the ledger task when its work lands: it writes the final summary and the close, which this task leaves alone.

### Decisions

1. The gate writes the record, never an agent: the audit agent stays read-only. [user]
2. One record per audit. It holds the audit conversation, the commit checked, and the verdict and reason of every acceptance criterion, met or not, and not only the findings, so a later audit can reuse the evidence. [user]
3. The record lives in the task's comment field, authored `landing-audit`, so it stays out of the notes that the persona reads as evidence. [user]
4. `landing-audit` adds `codemode`, so an auditor can open an earlier audit's conversation when the findings are not enough. Codemode also carries `ultimate.action`; the persona forbids it, and this task adds no tool restriction outside Backlog. [user]
5. A later audit reuses an earlier verdict when the commits since its commit and the rest of what that audit read change nothing that the criterion rests on, and it says so. Otherwise it checks again and says why. [user]
6. Every acceptance criterion is proved by a fast test in `pnpm test extensions/backlog/`, or by reading a document. No criterion needs a server, a real landing or the live app. [user]
7. A gate may commit the ledger on the target branch, and the contract says so. It may not change the submitted branch's worktree or the lander's documents. [user]

### Choices I made

- The gate's effects come from its injected sources, as the branch link, the task and the workflow already do, so a fast test drives the whole decision in-process.
- The record writer lives in `server.ts` beside the other ledger writes.
- The record's comment names the short commit, as the lander's own messages do.
- The verdict word follows what the record shows: `passed` when every criterion is met and there is no extra file, `passed with findings` when at least one finding is accepted, and `blocked` otherwise. A record that still blocks keeps the lines of the findings that were accepted.
- The gate writes the record before it returns, so a block and a pass are recorded the same way, and the lander's base includes the commit.
- A task file with uncommitted changes is left alone with a warning, as the close does, and the record is not attempted.
- The persona keeps the `fast` family and `read` and `bash`, and adds `codemode` for reads only.
- The task detail keeps its look: it prints the comment bodies as it prints text today.

### Post-landing check

Open the landed task in the Backlog surface and read its Comments section: it shows the audit record. In the ledger checkout, `git log --format=%H <landing sha>` lists the record's commit.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #173203. The record is written by the gate, never by an agent: the gate receives the audit's JSON answer, so it builds the text and writes the ledger. The audit agent stays read-only. [user, message 1982]

Refinement in progress, #173203. One record per audit, appended to the task notes. It holds the audit conversation ID, the commit checked, the verdict, and each finding with its reason (unmet criteria, extra files, accepted findings). The `landing-audit` definition adds `codemode`, so an auditor can also open an earlier audit's conversation. [user, message 1988, choosing option b]

Refinement in progress, #173203. The record lives in the task's comment field, written by the gate with `--comment-author landing-audit`. The comment field keeps the record out of the task notes, which the persona names as an evidence source. [user, message 1990, option a]

Refinement in progress, #173203. A later audit does not ignore the earlier records and redo the work. It compares the commit that each earlier record names with the current tip, and it reuses earlier evidence that is still valid when the commits between them change nothing that the criterion rests on. Otherwise it checks again and says why. So each record holds the evidence of every criterion, met or not, and not only the findings. [user, message 1990]

Refinement in progress, #173203. Refinement review findings, each resolved in the draft. The reuse rule covers an earlier verdict that was met and one that was unmet, because a finding that was fixed must be checked again when its evidence changed; the reuse condition now names the commits and the task's own text. A blocked record keeps the lines of the findings that were accepted, and its word stays `blocked` while any finding blocks. An audit that the gate cancels (host close or lander cancel) writes no record, because the same conversation resumes at the next gate run; a deadline stops the audit and records a technical error. The checks now name the value each criterion proves: the committed task file and its clean worktree, a verdict that meets some criteria and fails one, an accepted criterion and an accepted extra file, the gate's technical error result, an unchanged ledger for a missing task, a second submission at the same commit, both causes of a failed record write, two comment objects in the CLI's shape, and the tools that the audit conversation is offered. A record whose commit fails now restores the task file, so the ledger is not left dirty.

Refinement in progress, #173203. The review report holds two findings for the user, and both are already settled. Codemode carries `ultimate.action`, a write path that the persona forbids but cannot remove; the user chose codemode at message 1988 after that cost was named, so the task states the read-only rule and does not widen to a tool restriction outside Backlog. The exact number of persona sections and the ledger commit subject are gone from the draft, as the review asked. Criterion 11 (an audited submit still lands) stays: it is the regression check for behavior that must not change, and the draft now asserts the record's commit in the target's history.

Refinement in progress, #173203. An end-to-end test is not evidence for an acceptance criterion: every criterion is proved by a fast test in `pnpm test extensions/backlog/` or by reading a document. [user, message 1996] To make the record behavior provable there, the gate takes its effects from `AuditSources`: the branch worktree, the audit run, the record write, the findings card and note, and the kept verdict. `test/audit.test.ts` (new) drives the whole gate in-process with a temporary ledger, a scripted Backlog CLI and fake effects. The landing of an audited submit moved to the plan's Post-landing check. The task-detail comment shape fix stays, because the record must show in the board.

Refinement in progress, #173203. The Workspaces gate contract is clarified: a gate must not change the submitted branch's worktree or the lander's documents, and it may commit the ledger on the target branch, which the lander reads after the gates. Files: `extensions/workspaces/api.ts` and `extensions/workspaces/README.md`. [user, message 1999, option a]

Refinement in progress, #173203. Second refinement review, every finding resolved in the draft. A record is written only when the gate itself reaches an answer: the runner reports a deadline without waiting for the gate, a lander cancel stops the audit, and a host close keeps it for the next gate run, so none of those three writes a record. The criteria are split one requirement each and name their case: a passed record, a blocked record, an accepted finding, a technical error, an audit without an answer, no record for a block by code, no repeat record, one record per submission, a failed write leaving the ledger as it was, the warning, the task detail, the tool list, the reuse rule, the read-only rule, unrelated worktree files, the contract text, the README and the ledger skill. The reuse rule also names the divergence and the override reason, and says to check again when the earlier text or the commit cannot be recovered. The fast tests use the production record writer with a temporary ledger and a scripted CLI, at least once for a pass and once for a failure.

Approved by the user on 2026-12-13 in #173203 (message 2002).
Refinement reviews: two independent `refinement-review` runs on the same draft; the report is below.
Rejected: an end-to-end test as the proof of an acceptance criterion, because the user requires each criterion to be proved by a fast test or a document.
Rejected: keeping the Workspaces gate contract untouched and writing the task record only after a landing, because a blocked audit would leave no record and the next audit could not reuse anything.
Rejected: the implementation notes for the record, because the `landing-audit` persona reads the task notes as an evidence source.
Rejected: no `codemode` for the auditor, because the user chose it so an auditor can open an earlier audit conversation.
Rejected: a technical-error record for a deadline, a cancel or a host close, because the gate never reaches an answer, the runner reports the timeout itself, a lander cancel stops the audit, and a host close keeps it for the next gate run.

## Refinement review

Two independent reviews ran. Every finding has a result below.

- **Fixed, user (e2e is not proof, second review):** every criterion is a fast test or a reading of a document. The gate takes its effects through injected sources, so `test/audit.test.ts` proves the record behavior in-process with the production writer. The landing itself moved to the Post-landing check.
- **Fixed, user (may a gate commit the target? second review):** the contract says a gate must not change the checkout, and the ledger write does. You chose to clarify the contract: decision 7, the two Workspaces files, and criterion 16.
- **Fixed, user (a record after a deadline, second review):** the runner reports a deadline without waiting for the gate, a cancel stops the audit and a host close keeps it. None of those three writes a record; only an answer the parser rejects, or an audit that ended without one, does.
- **Fixed, answered (a lander cancel does not resume the audit, second review):** the Non-goals now separate a deadline, a cancel and a host close.
- **Fixed, answered (the auditor must say why it checks again, second review):** criterion 13 holds that statement.
- **Fixed, minor (the earlier text or the commit may be unrecoverable, second review):** criterion 13 requires the rule that the auditor then checks again.
- **Fixed, minor (checks named a file, not a case, both reviews):** each criterion now names its case, and criteria 1 to 10 each assert one record.
- **Fixed, minor (a passing check leaves the author unchecked, second review):** criterion 1 reads the author from the comment.
- **Fixed, minor (a blocked record, second review):** criterion 2 asserts one comment, the exact header, the met and unmet lines, and the extra file.
- **Fixed, minor (an accepted reason could hide the verdict, second review):** criterion 3 asserts that both lines still read unmet and hold both reasons.
- **Fixed, minor (the no-answer case was missing, second review):** criterion 5 covers it.
- **Fixed, minor (a fake writer proves nothing about the real one, second review):** the gate cases use the production writer with a temporary ledger and a scripted CLI, and the records of a pass and of a failure are both real commits.
- **Fixed, minor (a replay could pass with an in-memory record, second review):** criterion 7 runs the second time with a new gate instance and new sources.
- **Fixed, minor (the write-failure criterion mixed three results, second review):** it is split into criterion 9, the ledger left as it was, and criterion 10, the warning.
- **Fixed, minor (the dirty-file case could hide its own change, second review):** criterion 9 compares the file, the index and HEAD with their state before the gate.
- **Fixed, minor (the persona's tool list passed before the change, second review):** criterion 12 compares the parsed list, and criterion 13 and 14 assert the statements.
- **Fixed, minor (an unrelated worktree file, answered finding, second review):** criterion 15 is the regression.
- **Fixed, too much (the expansion of the injected sources, second review):** the Approach names them in one clause, and the criteria carry the requirement, not the design.
- **Fixed, too much (the ledger writer must be reused, second review):** the Choices say where the writer lives, not how it is built.
- **Fixed, too much (the landing commit's parent, second review):** the Post-landing check reads the record's commit anywhere in the landing's history.
- **No change (a check that reads the persona proves instructions, not a model, both reviews):** a scripted answer proves what the fake model says, not what the auditor does. ULT-34.7 checked its persona the same way, and the criteria state that they read the definition.

New scope the discussion did not name: the task-detail comment shape fix in `refs.ts`, `web.tsx` and `test/web/board.test.ts`, because the record must show in the board. It fixes the rendering for every task comment, not only the audit records.

Implementation in #176525, commit 08d889701. Every acceptance criterion is proved by a fast test in `pnpm test extensions/backlog/` (95 passed) or by reading a document, and `pnpm check` passes.

### Evidence by criterion

1. test/audit.test.ts `records a passed audit`: the gate returns passed; the ledger gains one commit whose only change is the task file, subject `Ledger: record audit #41 of WORK-1`; the worktree is clean; the comment is authored `landing-audit`, starts `Landing audit #41 checked <tip 7>: passed.` and holds `- Criterion 1: met. ...` and `- Criterion 2: met. ...`; the file holds the same text. The same case asserts the audit input (task, ledger, worktree, target, tip, divergence), the kept verdict and that a clean pass leaves no finding and no notice.
2. `records a blocked audit`: one comment, header `: blocked.`, the met line, the unmet line with its reason, and `- src/extra.ts: extra file. The Files list does not name it.` The answer lists criterion 2 first and accepts a met criterion without an override reason: the record follows the task's order and the gate ignores the list instead of failing.
3. `records an accepted finding`: with an override reason that accepts criterion 2 and src/extra.ts, the header reads `: passed with findings.`, each line still reads `unmet`, and each holds both reasons (`Accepted: The override reason explains it.`). The kept verdict holds the accepted reason and met false.
4. `records a technical error`: an answer without a JSON block rejects with `Task audit #41: The audit answer has no fenced JSON block` and a cause, and appends `Landing audit #41 checked <tip>: technical error, no verdict.` with no criterion line.
5. `records an audit without an answer`: a NoAnswer appends the same header for audit #42, with no criterion line. The same case shows an aborted signal (deadline) and a host-close failure write nothing.
6. `records nothing for a block by code`: task out of progress, archived task, missing task, two committed files with uncommitted changes: each blocks, the audit source is not called, the task holds no comment, HEAD does not move. A branch without a worktree is a technical error and writes nothing.
7. `does not repeat a record`: a second gate instance with new sources appends no second comment, HEAD does not move.
8. `records each submission`: two submissions of the same commit append `#41` and `#42` records.
9. `leaves the ledger as it was`: a dirty task file gives the warning `could not record ... The task file has uncommitted changes.` and leaves the file, the index and HEAD as they were; a failing `pre-commit` hook leaves the file, `git diff --cached` and HEAD as they were. The verdict stays passed in both.
10. `warns when the record fails`: with a failing `pre-commit` hook the gate still passes and the host notice names `WORK-1` and `#41`.
11. test/web/board.test.ts `prints each comment of a task, in the shape the Backlog CLI returns`: two comments with body, author and createdAt print both bodies, and no `[object Object]`.
12. test/audit.test.ts `gives the audit conversation read, bash and codemode`: the parsed frontmatter `tools` equals `['read','bash','codemode']`.
13. `tells the audit to read the earlier records and when it may reuse a verdict`: the definition holds `Read the earlier records of the task before you check a criterion`, the reuse condition (`only when neither the commits since that audit's commit nor anything else that audit read changed what the criterion rests on`), `name the audit and the commit`, `say why you checked the criterion again`, and `When you cannot recover the earlier text or the commit, check the criterion again`.
14. `keeps codemode to reads and forbids ultimate.action`: the definition holds `Use \`codemode\` for reads only` and `Do not call \`ultimate.action\``.
15. `leaves unrelated changes alone`: an untracked `scratch.txt` in the branch worktree keeps its content and stays `?? scratch.txt` after the gate.
16. extensions/workspaces/api.ts: the `LandingGateContext` doc comment states that a gate must not change the submitted branch's worktree or the lander's documents and that it may commit the target branch, which the lander reads after the gates. extensions/workspaces/README.md holds the same boundary in the gate section.
17. extensions/backlog/README.md: the section `The record on the task` holds the record's shape, the technical-error case, the no-record cases, the duplicate rule, and when a later audit may reuse a verdict.
18. extensions/backlog/skills/ledger/SKILL.md step 6 tells the branch to read the last record with `ultimate.action('backlog', 'task', 'ULT-1')` before it submits again.

Regression on the gate itself: `pnpm test:e2e extensions/backlog/test/e2e/landing-audit.test.ts` passes all 12 cases with the record in place, including that the close after a landing commits only the task file.

### Drift from the approved plan

- The restore of a failed record commit lives in the record writer in `extensions/backlog/server.ts` (`recordAudit` and `restore`), not in `audit.ts` as the Files bullet says: the git state and the checkout are known there. The gate still decides the record, reports the warning and keeps the verdict.
- The duplicate check reads the task's comments for `Landing audit #<audit> checked <commit>:` instead of adding state to the `backlog.audits` document. It is per submission and survives a host restart, with no new stored shape.
- The verdict word follows the plan's Choices: `passed` when every criterion is met and no extra file, `passed with findings` only when a finding was accepted, `blocked` otherwise. A listed file that did not change therefore leaves the record at `passed` while the branch note says `passed with findings`.
- `extensions/backlog/test/server.test.ts` only gains the CLI's comment shape in its fixture and stub sources for the older block-by-code gate case; the record writer is proved in `test/audit.test.ts` with the production writer, so no second copy of that case was added.
- No file outside the plan's Files list changed. The e2e tests are unchanged.

### Mutation run

`pnpm test:mutation --mutate "extensions/backlog/audit.ts:270-345,extensions/backlog/audit.ts:385-475,extensions/backlog/server.ts:750-815" --testFiles extensions/backlog/test/audit.test.ts,extensions/backlog/test/server.test.ts`: 117 killed, 8 survived, 17 no coverage (covered score 93.6). Triage:
- Killed: the record text, the verdict word, the accepted reasons, the technical records, the duplicate check, the block paths, the kept verdict and the findings.
- Survived, static mutants `recordHeader`, `technicalRecordText` and `AUDIT_AUTHOR` (the runner reports module-level mutants as survived): verified by hand, `recordHeader` -> `{}` fails 7 cases, `technicalRecordText` -> `{}` fails 3, `AUDIT_AUTHOR` -> `''` fails 1. So they are killed.
- Survived, equivalent: `readFile(file, 'utf8')` -> `''` in `recordAudit`, because `before` is only used by `restore`, which writes the same bytes back.
- Survived, out of the diff: the `git` helper and its `maxBuffer` arithmetic, and `describe`, which this commit moved but did not change.
- No coverage: `auditPrompt`, whose text is asserted by the e2e suite (the first input names the task, the ledger, the worktree, the target, the tip and the divergence); the fast suite cannot reach it without a harness.

### Flake seen once, not caused by this change

The first whole backlog e2e run failed in test/e2e/board-writes.test.ts (`expected 'Ledger' to be 'Ledger: add milestone Release 2'`), where the poll read the seed commit before the write committed. The file passes alone, twice. Later whole-set runs failed on timeouts with a load average of 11.6 on 8 cores. Neither touches the audit gate.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 81de3a1e852869f8b74026c54ecfb770065cab85 on ulti-agent-main (#24069), 2 commits.

The landing gate `backlog.audit` now appends one committed comment to the audited task, authored `landing-audit`: the audit conversation, the short commit and the verdict, then one line for each acceptance criterion with its verdict and reason, then one line for each extra file. A rejected answer and an audit that ended without an answer write a `technical error, no verdict` record. A block by code writes nothing, a second run for the same submission appends no second record, and a record the ledger cannot commit restores the task file and its index entry, warns, and keeps the verdict. The `landing-audit` definition gains `codemode` for reads only and a section on reusing an earlier verdict; the task detail prints each comment's body; and the Workspaces gate contract states what a gate may write. The commit message reports `pnpm test extensions/backlog/` with 95 passed, `pnpm check` passing, and 12 passed in the backlog e2e audit file; the ledger notes hold the same evidence by criterion. No landing or push has happened yet.
<!-- SECTION:FINAL_SUMMARY:END -->
