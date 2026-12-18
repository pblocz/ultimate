---
id: ULT-169
title: >-
  Add a codemode action kind to automations that runs a script in a background
  context conversation
status: To refine
assignee: []
created_date: '2026-12-18T23:42:45Z'
labels:
  - automations
  - codemode
  - extension
dependencies: []
type: feature
ordinal: 202000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words, in conversation #313018:

"Another action I have been floating is a code mode action. So you could write a short script and it will run with the same approach as code mode. So it's an in-between. It's a script but it's running inside Ultimate. So it would have all the capabilities of Ultimate of like creating events and maybe even triggering branches, etc."

"If we went this way we wouldn't even need to separate it, right? We could just write a single automation that does the check and then triggers a branch or even creates [the task], because in the end the original goal was to create a backlog task and start the refinement, so the automation could do all that itself in code."

"The new code mode action can have that shallow conversation that we have discussed to have that as the context." The user also suggested that the action selects the family or the standing agent that it acts on behalf of.

The first use is the Pi release check of ULT-168, "Receive webhooks as events and start a Pi upgrade refinement from a script check": one automation checks the seven `@earendil-works/*` packages, creates the `To refine` task and starts its refinement branch.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
