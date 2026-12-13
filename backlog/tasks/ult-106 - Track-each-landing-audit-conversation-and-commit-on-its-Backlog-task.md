---
id: ULT-106
title: Track each landing audit conversation and commit on its Backlog task
status: To refine
assignee: []
created_date: '2026-12-13T02:24:32Z'
updated_date: '2026-12-13T03:24:26Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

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
<!-- SECTION:NOTES:END -->
