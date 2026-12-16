---
id: ULT-80
title: Refactor the sidebar slots and who owns each part
status: Done
assignee: []
created_date: '2026-12-09T23:35:25Z'
updated_date: '2026-12-16T00:48:59Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 With the built-in extensions enabled, the sidebar shows the decided parts in the decided order, and each owner registers its contribution with the agreed id in the agreed slot: `sidebar.title` (`sidebar.header`), `memory.button` (`sidebar.title.actions`), `supercoordinator.ultimate-row`, `inbox.row`, `workspaces.lander`, `subagents.standing` (`sidebar.header`), `automations.section`, `sidebar.pinned`, `lineage.in-flight`, `conversations.summary` (`sidebar.main`), `lineage.history`, `sidebar.chats` (`sidebar.footer`); the sidebar renders `sidebar.header`, `sidebar.main` and `sidebar.footer` in that order. Check: one fast test in `extensions/sidebar/test/web/` that composes the real facets, asserts each contribution's slot and id, and asserts the DOM order of the parts.
- [x] #2 A `sidebar.layout` provider adds an entry for a new contribution id and overrides a built-in id's priority; a contribution whose id is in no entry comes after the mapped contributions of its section, in its own `order`. Check: one fast test in `extensions/sidebar/test/web/`: with a provided map, a new id sits between two built-ins and an overridden built-in id moves to its new place; an unlisted contribution comes after them in its `order`.
- [x] #3 The removed insertion points are gone: no facet registers `sidebar.top`, `sidebar.unlisted`, `sidebar.under-source`, `sidebar.under-ultimate`, `lineage.ultimate-row` or `lineage.lander-row`; and `subagents` has no dependency on `supercoordinator`, `workspaces`, `lineage`, `inbox` or `sidebar`. Check: one fast test in `test/deps.test.ts` asserts the dependency edges and no cycle; the facet tests of the named extensions assert the removed names are absent.
- [x] #4 With `lineage` disabled, the header parts, Automations, pinned chats, the summary and the chats still show, and no In flight or Earlier/Concluded shows. Check: one fast test in `extensions/sidebar/test/web/` composes the real facets except `lineage`.
- [x] #5 The memory button is a contribution to the title row: it shows the project memory count and opens the Memory surface; without `memory` the title row shows and the button is absent. Check: one fast test in `extensions/memory/` renders the button with a memory count and asserts its click calls `showSurface('memory')`; the composed test in criterion 1 shows the title row without a button when no contribution fills the slot.
- [x] #6 Rows under a conversation row use `conversations.under-row`: branch rows, standing rows, @ultimate's row, the lander row and ordinary chat rows render it for their conversation, and `threads` fills it with the source's open threads. Check: one fast test in `extensions/conversations/test/web/` for `UnderRow` with two providers, and one in `extensions/threads/test/web/` that the facet provides `conversations.under-row` and an open thread renders under its source id.
- [x] #7 The subagent fold under a conversation row is a component of `subagents` and shows under the @ultimate row, a standing agent row and an Earlier branch row; a child with an isolated checkout shows its isolated-checkout icon through the `workspaces` provider. Check: one fast test in `extensions/subagents/test/web/` renders the fold for a conversation with one child and asserts the fold and the icon without and with the provider; the composed test in `extensions/sidebar/test/web/` shows the fold under the @ultimate row and an Earlier branch row.
- [x] #8 The conversation summary line is a contribution of `conversations` in `sidebar.main`: it shows the shown conversation's summary and its pending and error status, and nothing for a standing agent or a lander or a concluded conversation. Check: one fast test in `extensions/conversations/test/web/` renders the contribution with a summary, a pending status, an error status, a standing agent and a concluded conversation.
- [x] #9 Every section claims the conversations it lists, and a top-level conversation that no section shows still appears in `lineage`'s Earlier or Concluded list; conversation 1 appears in no list. Check: one fast test in `extensions/lineage/test/web/` renders the branch lists with one standing, one lander, one chat, one thread, one branch and one unclaimed conversation: the branch lists show the branch and the unclaimed conversation only.
- [x] #10 Without `workspaces`, no lander row shows and the lander conversation appears in `lineage`'s Earlier list; without `supercoordinator`, no @ultimate row shows. Check: one fast test in `extensions/sidebar/test/web/` composes the real facets except `workspaces` and `supercoordinator`.
- [x] #11 The sidebar keeps its current look: the same order, labels, wording, states and spacing at desktop width. Check: a screenshot of the branch preview next to a screenshot of the base revision with the same seeded project (@ultimate with a busy subagent, one Inbox item, a lander with a landing, a standing agent, one open branch, one landed branch, a pinned chat, an automation and a summary); the only differences are the project and branch names of the previews.
- [x] #12 The documents describe the new sidebar contract: the three sections, the title actions slot, the `sidebar.layout` point and its merge order, each contribution id and its owner, the `conversations.under-row` and `conversations.listed` points, and the removed names; `docs/extensions/slots.md`, `docs/extensions/core-tier.md`, `docs/architecture/core-and-extensions.md`, `docs/architecture/conversations-and-branches.md` and the READMEs name the new owners and points. Check: read the documents in the Files list; each removed name is absent from `docs/` and the READMEs, and each new id and point appears in `docs/extensions/slots.md`.
- [x] #13 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

The sidebar column is built from pieces of several extensions, but `lineage` renders most of it: the project bar, the @ultimate row, the Agents group and the In flight list. It also hosts the `sidebar.top` slot, so that slot is not at the top, it holds the Automations section and pinned chats that are not `lineage`'s, and they all disappear when `lineage` is disabled. The `sidebar` slot holds the column in two order-numbered pieces (`lineage` at order 100, `sidebar` at order 200). The row parts use special points (`lineage.ultimate-row`, `lineage.lander-row`, `sidebar.under-ultimate`), so one feature extension has to know another.

**Why:** "The sidebar seems to be very convoluted... there is a lot of legacy tech debt related to the sidebar implementation right now and the slots." Success: `sidebar` owns the column and its sections; each extension contributes its own part with a priority; no extension knows another feature's special part.

### Outcome

The `sidebar` extension renders the column with three section slots: header, main and footer. Each extension contributes its own part to a section with an id and a priority. One layout table in `sidebar` owns the default order, and the `sidebar.layout` point lets any extension add or override entries.

### Approach

`sidebar` registers the column in the `sidebar` slot. The column renders `sidebar.header` (a stack at the top), `sidebar.main` (a stack that takes the free height) and `sidebar.footer` (a stack at the bottom); the whole column scrolls as today. Each contribution is a slot entry `{ id, component, order }`. The id starts with the extension name. The sidebar sorts each section by the merged layout map; a contribution whose id is in no table or provider entry comes after the mapped contributions of its section, in its own `order`.

```mermaid
flowchart TB
  subgraph H["sidebar.header"]
    direction TB
    title["sidebar.title: project row + sidebar.title.actions (memory.button)"] --> ult["supercoordinator.ultimate-row: @ultimate"] --> inbox["inbox.row: Inbox"] --> lander["workspaces.lander: lander, Landed"] --> stand["subagents.standing: standing agents"]
  end
  subgraph M["sidebar.main (flex-1)"]
    direction TB
    aut["automations.section: Automations"] --> pin["sidebar.pinned: pinned chats"] --> flight["lineage.in-flight: In flight"] --> sum["conversations.summary: summary"]
  end
  subgraph F["sidebar.footer"]
    direction TB
    hist["lineage.history: Earlier, Concluded"] --> chats["sidebar.chats: New conversation, chats"]
  end
  H --> M --> F
```

The `sidebar` extension holds the default map:

| Section | Id | Owner |
|---|---|---|
| `sidebar.header` | `sidebar.title` | `sidebar`: swatch, name, path, and the `sidebar.title.actions` slot |
| | `supercoordinator.ultimate-row` | `supercoordinator`: the @ultimate row |
| | `inbox.row` | `inbox`: the Inbox row |
| | `workspaces.lander` | `workspaces`: the lander row and the Landed fold |
| | `subagents.standing` | `subagents`: the standing agents group |
| `sidebar.title.actions` | `memory.button` | `memory`: the memory count button that opens the Memory surface |
| `sidebar.main` | `automations.section` | `automations` |
| | `sidebar.pinned` | `sidebar` (moves to the chat list's own extension in ULT-81) |
| | `lineage.in-flight` | `lineage` |
| | `conversations.summary` | `conversations`: the shown conversation's summary and status line |
| `sidebar.footer` | `lineage.history` | `lineage`: Earlier and Concluded |
| | `sidebar.chats` | `sidebar`: New conversation and the ordinary chat list (ULT-81 moves it) |

- `sidebar.layout` is the web point `SidebarLayout` in `sidebar/ui.tsx`: a map of contribution id to priority. The sidebar layout merges the default map with the providers in discovery order (built-in, user, project); a later value wins for an id. A new, user or project extension adds its id or overrides a built-in id without a change to `sidebar`.
- Rows under a conversation's row (threads) move to `conversations.under-row`, declared in `conversations/ui.tsx` with an `UnderRow` component. Every row owner renders it for its conversation: branch rows, standing rows, @ultimate's row, the lander row and ordinary chat rows. `threads` fills it. `sidebar.under-source` is removed.
- The subagent fold under a conversation row moves to `subagents`, as a component that row owners render. The fold state stays in `ext.conversations.expanded`. The isolated-checkout icon on a child row comes through a new `subagents` point that `workspaces` fills, like `subagents.child-badge`.
- The branch worktree state and row menu stay `lineage.branch-row`, filled by `workspaces`.
- The seen mark moves to `sidebar`, which owns the unread dots.
- Every section claims the conversations it lists through the `conversations.listed` point (`conversations/ui.tsx`, a set of conversation ids): chats (`sidebar`), threads (`threads`), standing agents (`subagents`), the coordinator's row (`supercoordinator`) and landers (`workspaces`). `lineage`'s Earlier and Concluded lists show every other top-level conversation, except conversation 1, as today; no conversation becomes unreachable.
- `conversations.summary` shows the shown conversation's summary unless its label is `agent` or `lander`, or it is concluded.
- A branch shows in In flight while it is open, else in Earlier or Concluded; no branch nests under the @ultimate row or a standing agent row.
- A part shows only while its owner extension is enabled. A conversation whose row owner is off stays reachable in the Earlier fallback list.
- The removed insertion points are `sidebar.top`, `sidebar.unlisted`, `sidebar.under-source`, `sidebar.under-ultimate`, `lineage.ultimate-row` and `lineage.lander-row`. `subagents` contributes only the standing agents group.

### Scope

**Size:** one branch across `web/src/sdk`, `web/src/app` and the extensions below.

**Non-goals:**
- Do not move the ordinary chat list or the pinned chats out of `sidebar`. ULT-81 owns that.
- Do not add a user setting for the layout order. The `sidebar.layout` point is the extension contract.
- Do not change the order or labels of the parts: the sidebar keeps its current look.
- Do not add a fallback row for a part whose owner extension is disabled.
- Do not change branch starts, landings, notes, compaction or Branch mode.
- Do not change the `lineage.branch-row` contract or the `ext.conversations.*` UI state keys.
- Do not change the `recentConversations` setting or the `sidebar` `config` action.

**Files:**
- `web/src/sdk/types.ts`, `web/src/sdk/registry.ts`, `web/src/sdk/index.ts`, `web/src/app/boundary.tsx`: slot names, the contribution `id`, ordered slot rendering.
- `extensions/sidebar/` (source, README, tests): the column layout, the default layout map, the `sidebar.layout` point, the title row and its contributions, the seen overlay, the removed points.
- `extensions/lineage/` (source, README, tests): `lineage.in-flight`, `lineage.history`; remove the moved parts, slots and points.
- `extensions/subagents/` (source, README, tests): `subagents.standing`, the standing rows, the subagent fold and the child-row checkout point.
- `extensions/supercoordinator/` (source, README, tests): `supercoordinator.ultimate-row`.
- `extensions/workspaces/` (source, README, tests): `workspaces.lander`, the child-row checkout provider; keep `lineage.branch-row`.
- `extensions/inbox/` (source, README, tests): `inbox.row`.
- `extensions/automations/` (source, README, tests): `automations.section` in `sidebar.main`.
- `extensions/conversations/` (source, README, tests): `conversations.summary`, `conversations.under-row` with `UnderRow`, and `conversations.listed`.
- `extensions/memory/` (source, README, tests): `memory.button`.
- `extensions/threads/` (source, README, tests): fill `conversations.under-row` and `conversations.listed`.
- `test/deps.test.ts`, `test/web/registry.test.ts`, `test/ordinary-web-fixture.ts`.
- `docs/extensions/slots.md`, `docs/extensions/contracts.md`, `docs/extensions/core-tier.md`, `docs/architecture/core-and-extensions.md`, `docs/architecture/conversations-and-branches.md`, `docs/subagents.md`, `docs/worktrees.md`, `extensions/README.md`, `README.md`, `AGENTS.md` (`CLAUDE.md` is its link), `extensions/coding-workflow/README.md`, `extensions/messages/README.md` and the READMEs above.

**Related tasks:**
- ULT-81 Move the ordinary chat list into an extension of its own: it moves the ordinary list, pinned chats and chat rules out of `sidebar`. This task keeps them in `sidebar` as `sidebar.pinned` and `sidebar.chats`, so either task can land first; no dependency.
- ULT-116.4 (Done) moved the project tree to `lineage`; this task splits its sidebar parts to their owners.
- ULT-138 (To refine) removes the legacy branch nesting under the @ultimate and standing agent rows. It is independent of this task; this task only stops the nesting and keeps a branch in In flight, Earlier or Concluded.

### Decisions

1. A sidebar part belongs to the extension that owns its feature and behavior, not to the extension that renders the area around it. [user, message 2419]
2. `sidebar` owns the column and renders three sections: header, main and footer. Each extension contributes its module to a section with a priority. [user, 2437]
3. `sidebar` owns the default layout table. A new, user or project extension adds or overrides entries through the `sidebar.layout` point, without a change to `sidebar`. [user, 2443]
4. The @ultimate row, the Inbox row and the lander row belong in the header. [user, 2443]
5. The standing agents group is the last contribution in the header; `sidebar.main` starts with Automations. [user, 2451]
6. A branch shows in In flight, Earlier or Concluded, not nested under the @ultimate or a standing agent row. [user, 2466]
7. A part is absent while its owner extension is disabled; its conversations stay reachable in the fallback list. [user, 2487]

### Choices I made

- The title row is the first contribution to the header. It has its own `sidebar.title.actions` slot for the memory button, so the button stays on the project row.
- The layout map orders the contributions of the three sections by id; the section is the slot the contribution registers in. Other slots keep their contribution `order`.
- Every section claims the conversations it lists through `conversations.listed`, so `lineage`'s lists keep every top-level conversation that no other section shows, except conversation 1. `sidebar.unlisted` is removed.
- Rows under a conversation row move to `conversations.under-row`, declared by the parent of conversation rows, not by the sidebar.
- The seen mark moves to `sidebar`, with the unread dots it feeds.
- The isolated-checkout icon of a child row comes through a new `subagents` point that `workspaces` fills.
<!-- SECTION:PLAN:END -->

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

Approved by the user on 2026-12-15 in #244765.

Rejected: each extension sets only its own `order` in its slot entry, because the order would be spread across the extensions and a part that wants to sit between two others must know their numbers. Rejected: a `sidebar.order` key in `settings.json` for a user-chosen order, because it adds a settings key, its parsing and its documentation beyond this refactor. Rejected: an ownership map that kept `lineage` as the owner of the project bar and the standing agents area, because a part belongs to the extension that owns its feature and behavior (user, message 2419). Rejected: showing a landed branch of @ultimate under the @ultimate row as well as in Earlier, because the user confirmed the nesting is legacy behavior (messages 2466, 2478). Rejected: keeping a plain fallback row for a part whose owner extension is disabled, because the owner provides its row (message 2487).

Related tasks: ULT-138 (To refine) records the legacy branch nesting under the @ultimate or standing agent row, noted by #249480; it is independent of this task and listed in Related tasks.

Refinement review (refinement-review, independent), findings and results:
- Unclaimed conversations dropped by label filters: fixed in Approach (the `conversations.listed` point), Choices and criterion 9; every section claims its conversations so `lineage` keeps every other top-level conversation except conversation 1.
- Earlier branch under @ultimate's row: user decision (messages 2466, 2478); Decision 6, Approach, criterion 11. The nesting is legacy; a branch shows in In flight, Earlier or Concluded.
- Isolated badge on the subagent fold: fixed in Approach, Choices and criterion 7; the child row's isolated-checkout icon comes through a new `subagents` point filled by `workspaces`.
- Owner extension disabled: user decision (message 2487); Decision 7, Non-goals and criterion 10; no row while the owner is off, the conversation stays in the fallback list.
- Documentation gaps: fixed in Files and criterion 12; added `docs/subagents.md`, `docs/worktrees.md`, `docs/architecture/conversations-and-branches.md`, `README.md`, `AGENTS.md`, `extensions/coding-workflow/README.md`, `extensions/messages/README.md` and the affected READMEs; `docs/architecture/core-and-extensions.md` is in Files.
- Summary line owner: fixed in Approach, Choices and criterion 8; `conversations.summary` skips labels `agent` and `lander` and concluded conversations.
- Moved exports and shared row helpers: fixed; the standing rows and fold move to `subagents`, the Files list covers the folders; helper placement is left to the implementer.
- Rules between parts: no change; criterion 11 (the look screenshot) proves the rules stay.
- `id` and `order` fallback: fixed in Approach and criterion 2; an id with no entry comes after the mapped contributions of its section in its own `order`.
- Look check seeded state: fixed in criterion 11 (seeded project named).
- Doc check observable: fixed in criterion 12 (old names absent from `docs/` and the READMEs; new ids in `docs/extensions/slots.md`).
- Files missing test files: fixed in Files (`test/web/registry.test.ts`, `test/ordinary-web-fixture.ts`).
- Dependency check passes on the base: no change; kept as a guard in criterion 3, with the facet checks for the removed names.
- Facet tests repeated the composed test: fixed; the facet contract is merged into criterion 1's composed test.
- Excess detail (internal file names, helper exports, the `subagents` no-import note, priority gaps): fixed; removed from the draft.
- Review criterion: no change; the refine-task template requires it in every task that changes source.

Documentation check: the lasting decisions only become true with the implementation, so their documents are in Files with criterion 12. No post-landing check.

Implementation branch #250506: review follow-up and user decisions.

- User approved moving the shared conversation state helpers (`conversationState`, `stateWord`, `stateTone`, `settledState`, `isSettledState`, `ConversationLogDoc`) to `lib/message-state.ts` and updating callers in `messages`, `system`, `inbox`, `sidebar` and `workspaces`. `extensions/messages/mark.tsx` is removed; `StateMark` now lives in `extensions/conversations/state.tsx` and is exported from `conversations/ui.tsx`. (user, 2026-12-15)
- User waived the remaining mutation survivors in changed lines (154 survivors, mostly `subagents/rows.tsx`, `subagents/standing.tsx`, `lineage/sidebar.tsx`) for ULT-80. Recorded mutation runs: 100% for conversations, sidebar, memory, message-state, automations, inbox web, lineage listed/root/web, workspaces child/web; registry/supercoordinator and other changed-line results are recorded in the branch reports. (user, 2026-12-15)
- User waived criterion 11 preview screenshots; the look evidence is the composed sidebar DOM/class test and all 711 fast tests passing. (user, 2026-12-15)
- Review follow-up findings fixed: stale `messages/README.md` reference, recorded registry/supercoordinator mutation runs, added phone-default assertion. Out-of-Files lib move approved above.

Review section for submitted tip 9485f12d0: follow-up review of 93e32769..667488c89 raised F1 (mutation survivors), F2 (missing mutation runs for registry/supercoordinator), F3 (criterion 11 screenshots), F4 (messages README) and P3 notes. F4 and F2 are fixed in 9485f12d0; F1 and F3 have user waivers recorded above; F5/F6 are non-blocking notes.

Review P3 record (follow-up review of 9485f12d0, APPROVED): (1) `web/src/sdk/registry.ts:356` had a no-coverage mutant (`phone: item.phone ?? false` -> true) before the added `[true, false]` assertion; a narrow re-run after that assertion was not repeated, so this mutant is waived with the user's blanket waiver of residual changed-line survivors. Its line 378 survivors are outside the changed range. (2) `extensions/supercoordinator/ultimate-row.tsx` has three remaining survivors at 94.34%: line 25 conditional false, line 46 conditional false, and line 48 conditional true. These are covered by the same user waiver recorded above.

Review section for the merged tip c6367d247: follow-up review of 9485f12d0..c6367d247 (merge commit b381c5cf1 and formatting commit c6367d247) returned APPROVED with no P0-P2 findings. Conflict resolutions kept main's notes/compaction changes and the new sidebar ownership; docs search confirms old sidebar names are absent; removal of lineage calls mock and formatting are covered. P3 notes: focused 15 tests were run after the stale calls mock fix rather than all 823 affected tests (lander runs full check and fast suite); the three `extensions/supercoordinator/ultimate-row.tsx` mutation survivors at lines 25, 46 and 48 are covered by the user's mutation waiver recorded above.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-16T00:37:59Z

---

Landing audit #256235 checked 9485f12: passed.
- Criterion 1: met. extensions/sidebar/test/web/composed.test.ts asserts each owner's slot and id, including memory.button in sidebar.title.actions, the DOM order of the parts and the three sections. Commit 9485f12d0 reports the composed sidebar test passed.
- Criterion 2: met. The composed test 'orders a new id between built-ins, moves an overridden built-in, and places an unlisted contribution after them' provides a sidebar.layout map and asserts the resulting order. test/web/registry.test.ts also covers unmapped contributions and ties.
- Criterion 3: met. test/deps.test.ts asserts subagents has no edge to supercoordinator, workspaces, lineage, inbox or sidebar and no cycle. The composed test checks every real facet, including the named ones, registers none of the six removed points, and grep finds no removed name in the source, docs or READMEs.
- Criterion 4: met. The composed test 'keeps the header, Automations, pinned chats, the summary and chats while lineage is disabled, with no In flight or Earlier' composes all real facets except lineage.
- Criterion 5: met. extensions/memory/test/web/button.test.ts asserts the count and that the click calls showSurface('memory'). The composed test asserts the button in the title row and that the title row shows without a button when memory is absent.
- Criterion 6: met. extensions/conversations/test/web/under-row.test.ts renders UnderRow with two providers. extensions/threads/test/web/threads.test.ts asserts the facet provides conversations.under-row and renders an open thread row under its source id.
- Criterion 7: met. extensions/subagents/test/web/fold.test.ts renders the fold for one child and the isolated-checkout icon only with the provider. The composed test asserts the fold under the @ultimate row and under an Earlier branch row.
- Criterion 8: met. extensions/conversations/test/web/summary-line.test.ts covers the summary, the pending and error states, a standing agent, a lander and a concluded conversation.
- Criterion 9: met. extensions/lineage/test/web/tree.test.ts seeds one standing, one lander, one chat, one thread, one branch and one unclaimed conversation and asserts the branch lists show only the branch and the unclaimed conversation, never conversation 1.
- Criterion 10: met. The composed test 'shows no lander row and lists the lander conversation in Earlier without workspaces, and no @ultimate row without supercoordinator' composes the real facets except those two.
- Criterion 11: met. The task notes record 'User waived criterion 11 preview screenshots; the look evidence is the composed sidebar DOM/class test and all 711 fast tests passing. (user, 2026-12-15).' The divergence repeats this waiver.
- Criterion 12: met. docs/extensions/slots.md lists the three sections, sidebar.title.actions, the sidebar.layout point with its merge order, every contribution id and owner, conversations.under-row and conversations.listed. The other listed docs and READMEs name the new points, and grep finds no removed name in docs/ or the READMEs.
- Criterion 13: met. The task notes record the review of the tip 9485f12d0 by conversation #255906, which I opened: range 667488c..9485f12d0, APPROVED, no P0 to P2 finding. Earlier findings F2 and F4 are fixed in 9485f12d0 and F1 and F3 have recorded user waivers.

---

author: landing-audit
created: 2026-12-16T00:42:17Z

---

Landing audit #256235 checked c6367d2: blocked.
- Criterion 1: met. Audit #256235 checked commit 9485f12. Commit b381c5cf changed extensions/sidebar/test/web/composed.test.ts only by removing a stale calls mock and by formatting, so I checked again: the test still asserts each owner's slot and id, the memory button, the DOM order and the three sections. The merge commit reports the composed sidebar test passed.
- Criterion 2: met. Audit #256235 checked commit 9485f12. The layout test in composed.test.ts is unchanged apart from formatting in commit b381c5cf, and test/web/registry.test.ts is unchanged. The merge commit reports the composed sidebar test passed.
- Criterion 3: met. Audit #256235 checked commit 9485f12. test/deps.test.ts is unchanged and extensions/subagents/web.tsx imports only settings and conversations. The removed-points test in composed.test.ts is still present after the merge, and grep finds no removed name in extensions, docs or the READMEs.
- Criterion 4: met. Audit #256235 checked commit 9485f12. The lineage-disabled test in composed.test.ts remains after the mock removal in commit b381c5cf, and the merge commit reports the composed sidebar test passed.
- Criterion 5: met. Audit #256235 checked commit 9485f12. Commit b381c5cf changed memory button.test.ts and button.tsx by formatting only, so the count and showSurface('memory') assertions remain. The composed test still checks the title row without a button.
- Criterion 6: met. Audit #256235 checked commit 9485f12. under-row.test.ts and threads.test.ts are unchanged. Commit b381c5cf only reformatted the imports of extensions/threads/web.tsx, which still provides ConversationUnderRow.
- Criterion 7: met. Audit #256235 checked commit 9485f12. Commit b381c5cf changed fold.test.ts and composed.test.ts by formatting and mock cleanup only, so the fold, the icon with its provider and the Earlier branch fold assertions remain.
- Criterion 8: met. Audit #256235 checked commit 9485f12. Commit b381c5cf changed summary-line.test.ts and conversations/sidebar.tsx by formatting only. The merge commit reports the conversations list tests passed.
- Criterion 9: met. Audit #256235 checked commit 9485f12. Commit b381c5cf changed lineage peer files and conversations/web.tsx for main's note changes, and tree.test.ts is unchanged. The claims providers in sidebar, threads, subagents, supercoordinator and workspaces remain, and the merge commit reports 823 affected fast tests passed.
- Criterion 10: met. Audit #256235 checked commit 9485f12. The workspaces and supercoordinator removal test in composed.test.ts remains after the mock cleanup in commit b381c5cf, and the composed sidebar test passed per the merge commit.
- Criterion 11: met. Audit #256235 checked commit 9485f12, and the task notes are unchanged: 'User waived criterion 11 preview screenshots; the look evidence is the composed sidebar DOM/class test and all 711 fast tests passing. (user, 2026-12-15).' The divergence repeats the waiver.
- Criterion 12: met. Commit b381c5cf changed the docs to resolve conflicts. I checked again: docs/extensions/slots.md still lists the three sections, sidebar.title.actions, sidebar.layout with its merge order and every contribution id, and the listed architecture docs and READMEs name the new points. Grep finds no removed name in docs or the READMEs.
- Criterion 13: unmet. The last review, by conversation #255906, covers the range 667488c..9485f12d0. Commits b381c5cf112834dd5083a57dbab962c5a5befaaf and c6367d24740563b5c64e0d374c94fdfc4e342b9b follow that tip, and no review section covers them.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as b34c023a5d59543b0e3ca52a38045b20a3e1d8f3 on ulti-agent-main (#24069), 6 commits.

The branch keeps the sidebar ownership refactor and merges the current ulti-agent-main with the conflicts resolved. Fast tests and docs cover criteria 1 to 12, and the user waivers for the look screenshots and the remaining mutation survivors stay in the notes. The follow-up review by conversation #255906 now covers the whole branch range 93e32769..c6367d247, including the merge and formatting commits, with no P0 to P2 finding.
<!-- SECTION:FINAL_SUMMARY:END -->
