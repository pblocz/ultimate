---
id: ULT-95.9
title: Remove the History page and the branch tally
status: To implement
assignee: []
created_date: '2026-12-12T02:25:50Z'
updated_date: '2026-12-12T22:48:13Z'
labels: []
milestone: m-7
dependencies: []
parent_task_id: ULT-95
type: task
ordinal: 120000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Remove the read-only History page on conversation 1 and the branch tally behind it: the root list, the tally document, the branch summary cards, and the tally text a branch inherits when its project has no memories. Keep the sidebar's Landed section, note cards, project memory, and the branch markers that show where a branch forked. Do not delete stored conversation history. Each branch starts its model context with its handoff prompt and instructions, without inherited messages or injected memory or tally text.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Conversation 1 opens as an ordinary conversation: no history banner, no read-only composer, and no History chip in the sidebar. Check: one test in `extensions/coding-workflow/` that renders the composer for conversation 1 and finds no history banner; opening #1 in the app and submitting an input starts a run.
- [ ] #2 No sidebar list shows conversation 1, and an open branch still shows in In flight when its source is hidden. Check: one test in `extensions/coding-workflow/` that renders the lists with conversation 1 among the conversations and finds no row for it, plus the branch row in In flight.
- [ ] #3 The project bar shows a colour swatch, the folder name, the path from home, and the brain with the memory count, and renders no chevron, no Memory row and no GitHub line. Check: one test in `extensions/coding-workflow/test/web/` that renders the bar and asserts each part and each absence; a click on the brain opens Memory; a screenshot next to `project-bar.png`.
- [ ] #4 A branch's stored history ends before the assistant message whose tool call started it, and only the source conversation gets a display-only `lineage.branched` marker. Check: one test that starts a branch through the `branch` tool and asserts the branch's newest stored entry and the marker's conversation.
- [ ] #5 A branch's model context holds only its handoff prompt and its instructions, with no inherited entries and no injected memory or tally text. Check: one test in `extensions/lineage/` that starts a branch in a project with memories and asserts the branch's first model context.
- [ ] #6 A branch's prompt section names its source conversation, points at the project memory through the `memory` tool, and holds no tally text. Check: one test that asserts the section's text for a branch.
- [ ] #7 `memory`, `remember` and `forget` work on conversation 1's memory without a `root` argument. Check: one test that reads the three tool schemas for the absence of `root`, one write that lands in conversation 1, and one `forget` that deletes a memory there.
- [ ] #8 Every landing leaves its note in conversation 1 and `recent` lists it, and its distillation reads the submitter's summary. Check: one test that lands a submission from an ordinary chat, reads the note and the event back, and asserts the distillation input carries the submitter's summary.
- [ ] #9 A summary writes no abstract and no `lineage.abstract` entry, and it still asks for the branch intent and the feature. Check: one test in `extensions/conversations/` that runs a generation summary and asserts both the request and the stored entries.
- [ ] #10 Starting a branch and landing write no `lineage.roots` and no `lineage.tally` document, and the stored entries stay readable. Check: one test that asserts both documents are absent after a start and a landing, and that `ultimate.entries(1)` still returns the entries written before this change.
- [ ] #11 The activity feed shows a branch row and no root row, also when the feed holds a stored `lineage.rooted` event. Check: one test in `extensions/activity/` that feeds both events and asserts the rows.
- [ ] #12 The documents named in Files describe the new design. Check: read each one and find no claim about a History page, a tally, roots, or context a branch inherits from a tally.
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

The History page is a read-only view of conversation 1, and the tally behind it costs work on every exchange: each branch appends a node, each summary writes an abstract, each landing freezes one, and a token count runs after every entry. The tally also stores a shared context that branches no longer need, because the user decided that every branch starts from its handoff prompt.

**Why:** the user's decision in conversation #124345, recorded in the task: remove the History page and the tally, follow the upstream direction, and remove the fallback for projects that have no memories.

### Outcome

Conversation 1 keeps the project's memory and its landing notes, but no page reads it and no list shows it; every branch starts fresh from its handoff prompt; the sidebar's project bar shows the project and its memory.

### Approach

**lineage** drops the `Roots` and `Tally` documents and their refs, the `rootsOf`/`rootOf` reads, the abstracts (the `Trees` point and the summarizer's abstract output), the History surface and its banner, the tally entry renderers (`Started`, `Abstract`, `Genesis`, and the tally case of `Reset`), the `compact` and `unlist` actions, the `refuseTally` hook, the `Rooted` event and the `openEditor` action. The memory stays on conversation 1, and `memory`, `remember` and `forget` lose their `root` argument and the root check in `applyMemoryOps`.

`startBranch` forks the conversation the call names as its source instead of the root. A tool call forks at the entry before the assistant message whose tool call starts the branch, so the branch does not store its own start. A browser start, which has no calling message, forks the source's latest entry. The fork is followed by a reset that starts the branch's model context at its prompt, so nothing of the source is injected. `lineage.branched` is written as a display-only marker in the source conversation. The branch's system prompt section names its source, tells it to read the project memory with `memory`, and keeps the `ultimate.entries`/`ultimate.search` pointer, with no tally text.

**coding-workflow** loses `branchRoot` and the `Roots` reads. The source is, in order: the `starter` the call names; the conversation the branch-starter point names; the caller; conversation 1. A side chat's call uses its main conversation. The project block becomes one bar: a colour swatch, the folder name, the path from home, and a brain with the project's memory count that opens the Memory surface. The chevron, the Memory row, the History chip and the token figure go. The Landed section reads conversation 1's events through the existing `recent` action, and every landing leaves its note there and distils memory, the keeper's own landings excepted.

**conversations** drops the `Trees` point, the `Unsummarized` point and the abstract field, keeping title and feature. **activity** drops the `Rooted` row and keeps `Branched`. **setup** drops its "root without memory" check. **context** drops the `tally` label. `AGENTS.md`, `README.md`, `docs/architecture/conversations-and-branches.md`, `docs/pi-upstream.md`, `.ultimate/skills/trace-origin/SKILL.md` and the READMEs of lineage, coding-workflow, conversations, activity, context, setup, workspaces, side-chat and supercoordinator describe the new design.

![The approved project bar: colour swatch, folder name, path from home, and the brain with the memory count](../assets/ult-95.9/project-bar.png)

### Scope

**Size:** one branch; about 30 files, mostly deletions.

**Non-goals:**
- Do not delete stored entries. The abstracts, branch nodes and notes stay readable with `ultimate.entries`.
- Do not change the Landed section's rows, the note cards, the landing cards or the memory distillation itself.
- Do not change the `compact` tool or the wake-up after a compaction: only the root's compact action goes.
- Do not move the memory into Settings: it stays in its own surface.
- Do not shorten onboarding. ULT-95.7 owns that.

**Files:**
- `extensions/lineage/`: source, README and tests.
- `extensions/coding-workflow/`: source, README and tests.
- `extensions/conversations/`: source, README and tests, including the server that provides the tree point.
- `extensions/activity/`, `extensions/context/`, `extensions/setup/`: source, README and tests.
- `extensions/messages/`: the comment in `api.ts` that names a read-only tally, and the tests that read roots.
- `extensions/onboarding/`: the test fixtures that stub a root.
- `extensions/side-chat/`: README and tests.
- `extensions/workspaces/README.md`, `extensions/supercoordinator/README.md`: the sentences about tallies, abstracts and the tally line.
- `AGENTS.md`, `README.md`, `docs/architecture/conversations-and-branches.md`, `docs/pi-upstream.md`, `.ultimate/skills/trace-origin/SKILL.md`.
- `docs/extensions/renderers.md`: remove the obsolete example of the read-only History banner.
- `test/`: the helper that seeds a tally and the tests that call it.

**Related tasks:**
- ULT-95.7 Shorten onboarding to Get ready: it rewrites onboarding, where this task only removes the root lookups.

### Decisions

1. What a branch starts with: the prompt alone, with nothing injected. [user]
2. The project block: upstream's single bar without the GitHub repo line, so a colour swatch, the folder name, the path from home and the brain with the memory count. The chevron, the Memory row and **Open in Zed** go. [user]
3. Which landings count: every landing leaves its note in conversation 1, shows in the Landed section and can distil memory. [user]

### Choices I made

- The memory stays on conversation 1: it is the stable keeper of the project-wide documents and it survives a standing agent's replacement. Upstream main keeps it there too.
- The swatch takes one colour from the project folder name, from the cool-hue palette upstream uses; one project shows, so there is no shading between sibling folders.
- Conversation 1 is hidden with the sidebar's `sidebar.unlisted` point, and not given the `chat` label: that label drives the ordinary list, and #1 becomes an ordinary conversation that no list shows.
- The Landed section keeps our `recent` action on conversation 1 instead of adding a workspaces landings action: the action already serves the section.
- The memory distiller reads the submitter's summary through `conversations.subject` in place of the frozen abstract it loses.
- The `note` tool takes a conversation id only; `'root'` goes with the roots.
- The memory bar's tooltip keeps the counts by kind, which the Memory row showed.
- The `Unsummarized` point and its provider go, because no conversation is left unsummarized.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Evidence and scope decisions

- User decision in conversation #124345: remove the History page and the tally. This follows the upstream direction and removes the fallback for projects without memories.
- **What our History page is:** the read-only surface on conversation 1, opened from the project block at the top of the sidebar. It renders the tree root, each branch's summary with its divergence and state, landing notes, and note cards. Live readings: one root, 31 branch summaries, tally size 27,939 tokens, memory brief 1,647 tokens. Branches in this project already start from the memory brief, not from the tally.
- Upstream: [@ultimate is the tally](https://github.com/HazAT/ultimate/commit/89780b1b0) removes roots, tally, abstracts, brief, catch-up and rewind, and its [plan step 6](https://github.com/HazAT/ultimate/blob/48cbf49d9/docs/distilled.md) records the reasoning. Upstream's sidebar says conversation 1 "is listed nowhere". Upstream keeps project memory, moved to Settings → Memory, and the sidebar's Landed section, read from the latest 50 landing events. Catch-up, rewind, and the note and landing cards survive at our end as their own tasks or features.
- **Code boundary to check:** `extensions/lineage/refs.ts` (`RootsDoc`, `TallyDoc`, abstract types), the History surface and its banner in `extensions/lineage/web.tsx`, the abstract and landing card renderers, `inheritedTally` and the seed in `extensions/lineage/server.ts`, the tally text in `extensions/lineage/catchup.ts`, `rootOf`/`rootsOf`, and the `unlist`/`compact` actions on a root. The coding workflow's project block reads the tally for its "Memory · N tokens" row and lists roots; it needs the memory count alone. Branch starts currently resolve a root; without roots, a branch forks its caller, which is what upstream does. ULT-95.8 already removes catch-up and rewind, so settle which task owns `catchup.ts`.
- **Stays:** `lineage.memory` and its surface, note cards, branch markers, landing events and the sidebar's Landed section, and the stored history of existing conversations. Upstream also removed landing notes from the page; our landing notes are part of the page being removed, so check where they remain readable, if at all.
- Apply [Conversations and branches](../../docs/architecture/conversations-and-branches.md) and [Core and extensions](../../docs/architecture/core-and-extensions.md). A branch must still work without Git, a worktree, or a coding coordinator, and history stays readable through the fork.

Approved by the user on 2026-12-12 in #154140.

- Rejected: an injected memory block at a branch's fork (one line per memory and the last 10 landings). The user chose the prompt alone, as the current upstream does.
- Rejected: keeping the project path clickable, to Memory or to Zed, with the Memory row and its counts by kind. The user chose upstream's single bar without the repo line.
- Rejected: landing notes for branches only. The user chose that every landing counts.
- The idea notes name upstream commit 89780b1, which is older than upstream main: main moved the memory back to conversation 1 and starts every branch with a reset, which matches decision 1.

Refinement in progress, #147986. Draft fixes from the review of ULT-95.9:

- The task description still promised a memory brief. Align it with the approved prompt-only start. Check the first model request both with project memories and with a populated old tally but no memories.
- The conversation 1 and project bar checks mixed behavior, regression, and appearance. Split message submission, list behavior, and the Memory click from the visual checks against the approved mock.
- The memory tool check mixed schema removal with continued use of conversation 1. Check the schemas separately from the memory tools' regression check.
- The summary test could miss the write because the test fixture uses `test.abstract`. Exercise the old write path with real lineage; check the model request and new `lineage.abstract` entries. Check the original branch intent and feature separately as a regression.
- The no-tally-writes check could pass if the old path was inactive. Exercise that path and check for no new writes. Check existing history separately.
- `docs/extensions/renderers.md` still describes the read-only History banner. The draft proposes adding that guide to Files for that example only; this scope line is not yet approved.

Amendments approved by the user on 2026-12-12 in #147986 (card 1925).

Refinement review: The task description now matches the approved prompt-only start. The first model request covers the old fallback when a project has no memories. The summary check exercises real lineage and observes both the request and any new abstract entry. The tally check exercises the former write path and looks for new writes; the old history check is separate. The UI checks separate appearance from message submission and the Memory click. The memory schema check is separate from the regression for memory in conversation 1. The user approved adding `docs/extensions/renderers.md` only for the obsolete History banner example. No design decision, dependency, milestone, or status changed.
<!-- SECTION:NOTES:END -->
