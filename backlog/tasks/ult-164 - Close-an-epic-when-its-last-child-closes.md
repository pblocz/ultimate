---
id: ULT-164
title: Close an epic when its last child closes
status: To refine
assignee: []
created_date: '2026-12-18T13:08:37Z'
labels:
  - ledger
milestone: m-0
dependencies: []
type: enhancement
ordinal: 198000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Follow-up of ULT-160 ("Define the levels of work items and use them in refinement"). The user moved the close of an epic out of ULT-160 (card 2910 in #296700) and asked to file it as a follow-up task.

## Problem

Every epic closes by hand today. ULT-34 stays open with 13 of 14 children Done. ULT-95 closed 1.5 days after its last child, and ULT-116 closed 9.5 hours after its last child (doc-3). After ULT-160, an approved epic has the status `In progress` and no branch of its own, so no landing closes it.

## Options seen in ULT-160

- An automatic close: when the Backlog extension closes a task after its landing, it also closes the parent epic if no child stays open.
- A close by hand with a written rule in the ledger skill: after a landing, the starter checks the parent and closes it.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
