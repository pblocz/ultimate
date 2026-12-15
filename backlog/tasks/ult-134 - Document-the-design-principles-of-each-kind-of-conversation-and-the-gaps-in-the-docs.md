---
id: ULT-134
title: >-
  Document the design principles of each kind of conversation and the gaps in
  the docs
status: To refine
assignee: []
created_date: '2026-12-15T13:45:37Z'
labels:
  - architecture
  - docs
milestone: m-8
dependencies: []
type: docs
ordinal: 166000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words (#244900): "the reason I want to update all this is to In a follow-up iteration, actually clean up some of these inconsistencies in the implementation, but for now this is a documentation task to document the design principles and anywhere that we are not we are missing the documentation."

The user's view of a branch (#244900): "a branch is an interactive bounded piece of work meant to be concluded".

The docs define each kind of conversation (branch, thread, subagent, standing agent, ordinary chat, automation run, lander, landing audit) in the README of the extension that owns it. No design page says what each kind is for and when to use it. The report in #244900 found these gaps:

1. `docs/architecture/conversations-and-branches.md` marks ULT-95.2 and ULT-116.3 as "not done yet". Both are Done.
2. Its list of "every conversation" leaves out the subagent, the lander and the landing audit.
3. No page lists the kinds and their metadata labels (`chat`, `thread`, `automation`, `coordinator`, `agent`, `lander`, the definition name of a subagent).
4. The purpose of an ordinary chat and of an automation run is not stated.
5. `subagents.started` uses `kind: child` for a subagent and an automation run, but `messages` gives the two different rights.
6. "Coordinator" has three meanings: the `coordinator` definition that runs a branch, the standing coordinator @ultimate, and the "coding coordinator" of the watchdog.
7. How each kind ends (landing, `conclude`, close X, `subagent stop`) is in four places.
8. No doc says when to use an isolated subagent and when to use a branch. Only the `branch-work` skill describes it.
9. `docs/subagents.md` reads as agent instructions and repeats `extensions/subagents/README.md`.

The task changes only the source repository `/repo/src`. The user chose to skip the separate refinement conversation and the separate implementation branch (#244900): the work happens in conversation #244900, in the shared `/repo/src` checkout. A follow-up iteration will change the implementation. This task changes no code.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
