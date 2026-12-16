---
id: ULT-140
title: >-
  Document every design pattern and decision under docs, with decision guides
  for refinement
status: To refine
assignee: []
created_date: '2026-12-16T02:00:34Z'
labels:
  - docs
  - architecture
dependencies: []
type: docs
ordinal: 173000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words (#259562): "I want to have everything under docs explicitly so when a task is being refined the agent can refer to those and make decisions accordingly." The user asked for a pass over the docs, the tasks, the skills and the extensions, and a report on the design patterns and decisions, where each is documented, and the improvements.

The report in #259562 found:
- The mechanisms (services, extension points, web points, import rules, core tier, flows) are documented in `docs/extensions/contracts.md`, `docs/extensions/core-tier.md` and `docs/architecture/core-and-extensions.md`.
- No page names the patterns, and the docs give no rule for when to choose each mechanism.
- Kind registries (landing gates, branch settings, automation kinds) are documented only in extension READMEs.
- The rules for stored data and compatibility, actions, transactions, UI and test patterns are only in tasks, READMEs or skills.
- `refine-task` and `refinement-review` say "the design documents" without a path, and `docs/workflow.md` has no row for them.

User decisions (#259562, message 2579): track the work in this task, with no milestone. Skip the refinement conversation and the implementation branch conversation: the work happens in #259562, in a Git worktree. Also update the user skill `self-docs` in the parent repository.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
