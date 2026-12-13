---
id: ULT-113
title: Send each new submit of a branch to the same landing audit
status: To refine
assignee: []
created_date: '2026-12-13T16:56:33Z'
updated_date: '2026-12-13T20:52:36Z'
labels: []
dependencies: []
ordinal: 139000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
User's words: "it seems to be that similar to the reviewer, it might be worth continuing using the same landing-audit, rather than starting a new one?" and "Separate task".

Today `startAudit` in `extensions/backlog/audit.ts` starts a new audit conversation for each submission (`backlog.audits` maps a submission to its audit). A new audit reads the earlier audit records in the task comments. The idea: send a new submit of the same branch and task to the earlier audit conversation as a follow-up, the way a branch sends a new range to the same reviewer.

Points for refinement: an audit that keeps its earlier verdict may not check again; the conversation grows with each submit; the ledger records stay the durable record.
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
Refinement in progress, #195282. The user settled four points of the idea. First, one audit conversation per branch is the change itself, and one `landing-audit` line in the sidebar for the whole branch instead of one line for each submit is not a problem. [user] Second, the record stays as it is: each audit appends the record whose first line is `Landing audit #<audit> checked <commit>:`, and the duplicate rule does not change, so two submits that audit the same commit can share one record; a later change can remove them. [user] Third, the `landing-audit` definition gains a section for a later submit in the same conversation. [user] Fourth, the gate puts the previous commit and the new commit in the input of a later submit, so the audit compares the two and checks again what changed since the earlier verdict. [user]

Refinement in progress, #195282. Refinement review finding 1, the second submit of the same commit: the user chose to change nothing in the gate's duplicate check. A second submit of the same commit therefore writes no new line on the task, and the task keeps the first verdict. The landing summary still records the override reason. [user, option a] The other review findings are resolved in the draft: the stored layout, the version and the migration left the task, with one constraint kept (a record the previous version stored must not stop the gate); the criterion about the previous commit now names the commit that the last verdict covered; the README criterion names each sentence that becomes false; the criterion about the task line names the existing test and its unchanged assertions; and the test mechanism left the choices.
<!-- SECTION:NOTES:END -->
