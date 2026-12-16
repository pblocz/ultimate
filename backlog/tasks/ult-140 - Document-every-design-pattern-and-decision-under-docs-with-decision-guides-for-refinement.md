---
id: ULT-140
title: >-
  Document every design pattern and decision under docs, with decision guides
  for refinement
status: In progress
assignee:
  - '@ultimate'
created_date: '2026-12-16T02:00:34Z'
updated_date: '2026-12-16T02:01:19Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `docs/architecture/patterns.md` names each design pattern with what it is, when to use it, when not to, an example and a link to its mechanism page, and holds the decision guides: service, point, registry, event, document or action; need or want; Provided, AllProvided or Rendered; server point, web point or both; keep a stored name or migrate; wrap a tool or declare a point.
- [ ] #2 `docs/extensions/registries.md` documents the kind registry pattern (landing gates, branch settings, automation kinds) and the three extension READMEs link to it.
- [ ] #3 `docs/durability.md` has a section on stored data and compatibility: stored names kept after a move, history never deleted, no backfill, retired records.
- [ ] #4 The action, transaction, UI and test rules found in the report are in `docs/extensions/actions.md`, `docs/extensions/events.md`, `docs/extensions/styling.md` and `docs/testing.md`.
- [ ] #5 `docs/workflow.md` has a row for the design documents, `refine-task` and `refinement-review` tell the agent to check a draft against the patterns that the project instructions name, and `AGENTS.md`, `extensions/README.md` and the `write-extension` skill link to `docs/architecture/patterns.md`.
- [ ] #6 The user skill `self-docs` in `/repo/data/shared/skills/self-docs/SKILL.md` lists `docs/architecture/patterns.md` as the page to read before refinement or implementation.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
User decision (#259562, message 2579): no milestone; no separate refinement or implementation branch conversation; the work happens in #259562 in a Git worktree; the parent repository's `self-docs` skill is in scope. The `triage-task` stale reference to refine-task's "Step 4" is out of scope.
<!-- SECTION:NOTES:END -->
