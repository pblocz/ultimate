---
id: ULT-28
title: Show the Git state of a checkout in a status-line chip
status: To Do
assignee: []
created_date: '2026-12-06T12:42:10Z'
updated_date: '2026-12-06T12:43:38Z'
labels:
  - ui
  - git
milestone: m-3
dependencies: []
priority: medium
ordinal: 28000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "it would be good to have a automated fetch and show how many pull requests have diverged". They mean an automated fetch in the background and a chip that shows how far the checkout is from its upstream branch, the way editors show "3 commits ahead, 5 behind", not a count of open pull requests. No such task existed; ULT-7 covered branch targeting and ULT-11 added a status-line chip for model usage. Grounding: a fetch changes the user's checkout, so it must run in the repository of the conversation's cwd, on the server, not from the browser, and a checkout may have no upstream at all. The count needs no GitHub API or token: the fetch updates the remote-tracking ref. The chip belongs in the status line beside the existing items, with the phone overflow.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Decision: "diverged" means commits ahead and behind the upstream branch, as editors show them ("3 commits ahead, 5 behind"), not a count of open pull requests. No GitHub API or token is needed for the count: it comes from the fetch's remote-tracking ref. An open pull request count is out of scope for ULT-28.
<!-- SECTION:NOTES:END -->
