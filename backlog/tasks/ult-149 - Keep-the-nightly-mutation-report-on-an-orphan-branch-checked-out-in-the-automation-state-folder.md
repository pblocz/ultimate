---
id: ULT-149
title: >-
  Keep the nightly mutation report on an orphan branch checked out in the
  automation state folder
status: To refine
assignee: []
created_date: '2026-12-17T16:20:02Z'
labels: []
milestone: m-4
dependencies: []
ordinal: 182000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words, thread #275989 on 2026-12-17: "It seems that what we need to do is to commit and version that file in the repo so we can actually after each rank commit it and keep a track of this incremental rank."

The user's words, conversation #279047 on 2026-12-17: "Why the fuck would we just copy it somewhere? ... Why can't you have an orphan branch with just that file and a work tree and a checkout of that branch specifically?" and "The checkout should be on the automation state and ... use the same ... that way if for some reason I need to recreate the container the checkout will be there and ... if the automation fails or anything like that, then I can come back and see if there is anything salvageable there."

Run R16 on 2026-12-17 filled the disk. Stryker's save of the partial report was cut off mid-file, and `stryker-incremental.json` in the A5 state folder was the only copy. Three nights of incremental results were lost.

The unapproved commit c30f4ef2 in `/repo` implemented a different design: it copied the report between the state folder and an unmerged branch with git plumbing. This task replaces it.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
