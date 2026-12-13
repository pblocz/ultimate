---
id: ULT-113
title: Send each new submit of a branch to the same landing audit
status: To refine
assignee: []
created_date: '2026-12-13T16:56:33Z'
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
