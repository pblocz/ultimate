---
id: ULT-32
title: Warn when bash writes the ledger with the Backlog CLI
status: To refine
assignee: []
created_date: '2026-12-06T13:11:26Z'
updated_date: '2026-12-06T16:29:34Z'
labels:
  - backlog
  - agents
milestone: m-0
dependencies:
  - ULT-31
priority: medium
type: feature
ordinal: 32000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Add a warning guard on the backlog cli tool. Rather than direct block, as it might be an operation is needed, we should detect it and write a warning pointing to using the extension tool. An option even stronger might be reject the first call, give the warning, but let the agent continue if it needs to". A write through bash bypasses the extension, so nothing commits the ledger, which is the goal of ULT-10. The log shows 42 such writes after the tool existed and 10 after ULT-10 landed, the last ones in this conversation. project-git already instruments bash for git, through the coding-tools.bash point, so the same point can detect a backlog write. The guard must still allow reads, --help, a fixture ledger under /tmp, and the CLI that the extension runs itself.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
