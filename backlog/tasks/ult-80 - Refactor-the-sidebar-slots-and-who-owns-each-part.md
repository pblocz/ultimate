---
id: ULT-80
title: Refactor the sidebar slots and who owns each part
status: To refine
assignee: []
created_date: '2026-12-09T23:35:25Z'
updated_date: '2026-12-15T21:51:40Z'
labels:
  - ui
  - sidebar
  - refactor
milestone: m-6
dependencies: []
priority: medium
type: task
ordinal: 95000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "create a task in the board to refactor the sidebar. The problem here is that the sidebar is seems to be very convoluted. So there is a sidebar top that is owned by coding workflow, but actually it's not at the top and it includes things like automations that are not part of the coding workflow. So clearly there is a lot of legacy tech depth related to the sidebar implementation right now and the slots."

How the sidebar is built today:

- The core app renders one slot, `sidebar` (`web/src/app/primitives.tsx`), and extensions fill it by order: the `coding-workflow` extension at order 100 (`extensions/coding-workflow/web.tsx`), then the `sidebar` extension with the ordinary chat list at order 200 (`extensions/sidebar/web.tsx`).
- The coding-workflow component therefore owns almost the whole sidebar, whether or not the work is coding: the project tree, the `@ultimate` row, the Agents group, a nested slot, and the In flight section (`extensions/coding-workflow/sidebar.tsx`).
- Its nested slot is named `sidebar.top`, but it renders after the project, the `@ultimate` row and the Agents group. `automations` adds its section there at order -20, and `dream` adds a chapter banner and an Awake section at -30 and -25. So the slot's name says top and its place is not the top.
- Two points carry rows into the same list: `sidebar.under-ultimate` and `sidebar.unlisted` (`extensions/sidebar/ui.tsx`).

The task must settle which extension owns each part of the sidebar, the insertion points that remain, and the names they get, so that a part is not named after the extension that happens to render it.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #244765. User decision (message 2419): each sidebar part belongs to the extension that owns its feature and its behavior, as `docs/architecture/core-and-extensions.md` says. A part does not belong to the extension that happens to render the surrounding area. For example, `lineage` does not own the top area of the sidebar: the project bar and the standing agents belong to other owners.

Refinement in progress, #244765. User direction (message 2437): the `subagents` extension must not know that `supercoordinator` exists, and a feature extension must not declare slots or points for another extension's special part. The `sidebar` extension owns the whole column and provides three sections: header, main and footer. Each extension contributes its own module to a section with a priority. The open point is where the default priorities live and who decides the layout, like a parent component decides the layout of its children. The earlier feature-owner map is dropped.

Refinement in progress, #244765. User decision (message 2443): option A, the sidebar layout table, is chosen. The @ultimate row (`supercoordinator`), the Inbox row (`inbox`) and the lander row (`workspaces`) belong in `sidebar.header`, not `sidebar.main`. The header may hold a title section. User requirement: a new, user or project extension must be able to add to or override the layout map without a change to the sidebar extension.

Refinement in progress, #244765. User decision (message 2451): the standing agents group (`subagents.standing`) is the last contribution in `sidebar.header`, so the whole standing area stays together at the top; `sidebar.main` starts with the Automations section.

Refinement in progress, #244765. Draft choices made without a user question (agent choices, for review): the header holds the title row first, with its own `sidebar.title.actions` slot for the memory button; `sidebar.unlisted` is removed and each list filters conversations by its own label (`chat`, `thread`, `coordinator`, `agent` with the `Standing` document, `lander`); rows under a conversation row move to `conversations.under-row`; the seen mark moves to `sidebar`; `subagents` cannot import `sidebar/ui.tsx` (sidebar imports subagents today, so that would be a cycle).

Refinement in progress, #244765. Refinement review findings resolved as draft fixes (agent fixes, not user decisions), before the user answers the two open questions:
- Unclaimed conversations (review): fixed. Every section claims the conversations it shows through the `conversations.listed` point; `lineage`'s Earlier and Concluded lists show every other top-level conversation except conversation 1, as today. Criterion 9 proves it.
- Isolated badge on the subagent fold (review): fixed. The child row's isolated-checkout icon comes through a new `subagents` point that `workspaces` fills, like `subagents.child-badge`; criterion 7 proves it.
- Summary line (review, minor): fixed. `conversations.summary` skips labels `agent` and `lander` and concluded conversations; criterion 8 proves it.
- Unmapped contribution order (review, minor): fixed. A contribution with no map entry comes after the mapped contributions of its section, in its own `order`; criterion 2 states it.
- Look and doc checks (review, minor): fixed. Criterion 10 names the seeded state. Criterion 11 adds the observable check (old names absent from `docs/` and the READMEs; new ids in `docs/extensions/slots.md`). Files adds `test/web/registry.test.ts`, `test/ordinary-web-fixture.ts`, `docs/subagents.md`, `docs/worktrees.md`, `docs/architecture/conversations-and-branches.md`, `README.md`, `AGENTS.md` and the READMEs of subagents, coding-workflow and messages.
- Too much detail (review): removed the internal file names and helper names from the draft; the facet criterion is merged into criterion 1. Criterion 12 stays: the refine-task template requires the review criterion for every task that changes source.
Open user questions from the review: a landed branch of @ultimate under its row and in Earlier; a part's row when its owner extension is disabled.

Refinement in progress, #244765. User answer (message 2466) on the landed branch of @ultimate: the user sees no branch under the @ultimate row; branches show in Earlier or Concluded (In flight while open). Source of the behavior I described: `tree()` in `extensions/lineage/sidebar.tsx` draws `ownBranches` under any row it renders when the branch is not open and not concluded, so a branch forked from @ultimate's own conversation would show under @ultimate's row and also in Earlier. In practice branches fork conversation 1 (the keeper) from the board, the Git dialog and a chat, so the user never sees that case. Settled by the user's answer: a branch shows in In flight, Earlier or Concluded, not nested under the @ultimate or a standing agent row. Draft updated.

Refinement in progress, #244765. User confirmation (message 2478): the nesting of a branch under the @ultimate row that I found in `tree()` is legacy behavior; the user sees branches in In flight, Earlier or Concluded only. So a branch shows in those lists and never nests under the @ultimate row or a standing agent row. Draft updated.

Refinement in progress, #244765. User decision (message 2487): a part is absent while its owner extension is disabled; its conversations stay reachable in the fallback list. Recorded as Decision 7, a Non-goal and criterion 10 in the draft. The user also asked me to pass the legacy branch-nesting behavior to @ultimate to investigate on a branch and, if needed, open a task to remove it. Message 2492 was sent to @ultimate (#185592) with the code details.
<!-- SECTION:NOTES:END -->
