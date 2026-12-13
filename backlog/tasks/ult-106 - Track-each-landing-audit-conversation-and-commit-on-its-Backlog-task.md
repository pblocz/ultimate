---
id: ULT-106
title: Track each landing audit conversation and commit on its Backlog task
status: To refine
assignee: []
created_date: '2026-12-13T02:24:32Z'
updated_date: '2026-12-13T02:54:48Z'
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
<!-- SECTION:NOTES:END -->
