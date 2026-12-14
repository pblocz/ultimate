---
id: ULT-125
title: >-
  The process tool acts on a process of another conversation when it gets a
  wrong id
status: To refine
assignee: []
created_date: '2026-12-14T14:32:06Z'
labels:
  - tools
milestone: m-4
dependencies: []
priority: medium
type: bug
ordinal: 157000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Found in #216429 while the user asked how the mutation check runs are going. The agent's `process` calls there returned the output of processes of two other conversations, and once failed with `Unknown process`.

The user asked for this bug to be filed.

Process ids are counted for the whole project, not for one conversation. Every conversation shares the folder `~/.ultimate/processes/<project>/`, and `reserve()` in `extensions/processes/runner.ts` gives the next free `pN`. Only `list` filters by conversation. The `wait`, `status`, `output` and `kill` operations of the tool (`extensions/processes/server.ts`) read any record by its id, and they never compare the record's `meta.conversationId` with the calling conversation.

So a wrong id does not fail. `wait` and `status` return another conversation's process with no warning, and `kill` stops another conversation's process. `extensions/processes/README.md` says an unknown id fails with `Unknown process: <id>`, but an id of another conversation is not treated as unknown.

How it showed in #216429:
- Two calls put `run` and `wait` in one parallel tool call, so the `wait` ran before the `run` had given its id. One `wait` named `p1` and another named `p23`; both were records of other conversations, and both returned their output.
- A third `wait` named the id of the process its own `run` was starting, before that folder existed. It failed with `Unknown process: p25`, and the next `wait` worked.

No fast test covers a call from a second conversation: every test in `extensions/processes/test/processes.test.ts` uses `conversationId: 5`.

One decision is open for refinement: what the tool's user-facing actions do. The Kill button on a card and the user-only `cancel` action also act on any id, and the user may need that reach across conversations.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
