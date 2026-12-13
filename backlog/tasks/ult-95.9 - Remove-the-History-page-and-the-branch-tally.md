---
id: ULT-95.9
title: Remove the History page and the branch tally
status: Done
assignee: []
created_date: '2026-12-12T02:25:50Z'
updated_date: '2026-12-13T14:21:08Z'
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
- [x] #1 Conversation 1 accepts input as an ordinary conversation. Check: open conversation 1 by link, submit a message, and assert that the message starts a run there.
- [x] #2 Conversation 1 has no read-only History banner or sidebar History chip. Check: open conversation 1 by link and inspect the conversation and sidebar; neither the banner nor the chip is visible.
- [x] #3 No sidebar list shows conversation 1. Check: render the sidebar with conversation 1 in the data, open Earlier and Concluded, and assert that no list shows a row for it.
- [x] #4 An open branch stays in In flight when its source is hidden. Regression check: give the sidebar an open branch with an unlisted source and assert that the branch row appears before and after the change.
- [x] #5 The project bar matches the approved mock. Check: compare the sidebar with `project-bar.png`; a single bar shows the color swatch, folder name, path from home, and brain with the project memory count. It shows no chevron, Memory row, or GitHub line.
- [x] #6 The brain on the project bar opens Memory. Check: click the brain and assert that the Memory surface opens.
- [x] #7 A branch's stored history ends before the assistant message whose tool call started it, and only the source conversation gets a display-only `lineage.branched` marker. Check: one test that starts a branch through the `branch` tool and asserts the branch's newest stored entry and the marker's conversation.
- [x] #8 A branch's model context holds only its handoff prompt and its instructions, with no inherited entries and no injected memory or tally text. Check: one test in `extensions/lineage/` that starts a branch in a project with memories and asserts the branch's first model context.
- [x] #9 A branch in a project without memories does not inherit the old tally. Check: start a branch with a populated legacy tally and no project memories; assert that the first model request contains the handoff but no tally text.
- [x] #10 A branch's prompt section names its source conversation, points at the project memory through the `memory` tool, and holds no tally text. Check: one test that asserts the section's text for a branch.
- [x] #11 The public `memory`, `remember`, and `forget` schemas no longer expose `root`. Check: read the three tool schemas and assert that none accepts `root`.
- [x] #12 The memory tools still use conversation 1 for project memory. Regression check: use `remember`, `memory`, and `forget` without `root` in a project with one root before the change. On both revisions, assert that the tools write, read, and remove the record in conversation 1.
- [x] #13 Every landing leaves its note in conversation 1 and `recent` lists it, and its distillation reads the submitter's summary. Check: one test that lands a submission from an ordinary chat, reads the note and the event back, and asserts the distillation input carries the submitter's summary.
- [x] #14 A branch generation summary does not request or write an abstract. Check: run a generation summary for a branch with the real lineage provider, in a fixture that reaches the old abstract path. Assert that the model request does not ask for an abstract and that no new `lineage.abstract` entry is written.
- [x] #15 A branch generation summary still uses the original branch intent and requests the feature. Regression check: summarize a branch after a follow-up message and assert on both revisions that the request includes the original intent and asks for the feature.
- [x] #16 Starting a branch and landing make no new writes to `lineage.roots` or `lineage.tally`. Check: start and land a branch in a fixture that exercises the old tally write path; assert that neither action writes either document.
- [x] #17 Stored history stays readable. Regression check: read a known pre-existing entry in conversation 1 with `ultimate.entries(1)` before and after the change, and assert the same entry is present.
- [x] #18 The activity feed shows a branch row and no root row, also when the feed holds a stored `lineage.rooted` event. Check: one test in `extensions/activity/` that feeds both events and asserts the rows.
- [x] #19 The listed documentation describes the new design. Check the design page for the prompt-only branch start, the location of project memory, and the reasons. Check that the listed documents no longer describe a live History page, roots, a tally, or tally inheritance, including the old banner example in the composer renderer guide.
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

**Files, amended after the scope change the user approved on 2026-12-13 in #156725 (answer card 1971).** Removing the tally forced the files below; the user approved every one of them.

- `extensions/recall/server.ts`, `extensions/recall/types.ts`, `extensions/recall/test/recall.test.ts`, `extensions/recall/README.md`: the recalled entry lost its root, and `memoriesOf` takes no id.

- `extensions/messages/addresses.ts`: it no longer calls `validateRecipient`, the point that went with the tally.

- `extensions/sidebar/README.md`, `extensions/onboarding/README.md`, `extensions/workspaces/README.md`: prose that named a root.

- `docs/extensions/events.md`, `docs/extensions/core-tier.md`, `docs/extensions/slots.md`, `docs/extensions/contracts.md`, `docs/settings.md`, `docs/subagents.md`: pages that described the removed documents, points and events.

- `extensions/backlog/test/e2e/branch-task.test.ts`, `extensions/backlog/test/e2e/landing-audit.test.ts`, `extensions/supercoordinator/test/e2e/branch-starter.test.ts`, `extensions/workspaces/test/e2e/workspaces-integration.test.ts`: they seeded the deleted Roots document, and one passed 'root' to `leaveNote`.

- `extensions/recall`, `extensions/messages`, `extensions/sidebar`, `extensions/supercoordinator`, `extensions/workspaces`, `extensions/backlog`, `extensions/onboarding`.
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

Scope change approved by the user on 2026-12-13 in #156725 (answer card 1971).

Removing the tally forced files that the plan's Files list does not name. The user approved every one of them, and approved the evidence recorded for criteria 3, 4, 17 and 18:

- `extensions/recall/`: `server.ts`, `types.ts`, `test/recall.test.ts` and `README.md`. The recalled entry lost its `root`, and `memoriesOf` takes no id.
- `extensions/messages/addresses.ts`: it no longer calls `validateRecipient`, the point that went with the tally.
- `extensions/sidebar/README.md`, `extensions/onboarding/README.md`, `extensions/workspaces/README.md`: prose that named a root.
- `docs/extensions/events.md`, `docs/extensions/core-tier.md`, `docs/extensions/slots.md`, `docs/extensions/contracts.md`, `docs/settings.md`, `docs/subagents.md`: pages that described the removed documents, points and events.
- `extensions/backlog/test/e2e/branch-task.test.ts`, `extensions/backlog/test/e2e/landing-audit.test.ts`, `extensions/supercoordinator/test/e2e/branch-starter.test.ts`, `extensions/workspaces/test/e2e/workspaces-integration.test.ts`: they seeded the deleted `Roots` document, and one passed `'root'` to `leaveNote`.

Criterion 3 is proved by the mechanism and the browser check: `extensions/coding-workflow/web.tsx` provides conversation 1 through the sidebar's `sidebar.unlisted` point, and `topLevelRows` filters that set before the In flight, Earlier and Concluded lists are built. The browser check of the checkout's own server shows no row for #1.

Criterion 4 is a regression that the code shows: `openBranches` in `extensions/coding-workflow/sidebar.tsx` filters every listed top-level branch by `inFlight` and `stillOpen` and never reads its source, so hiding the source cannot remove the branch from In flight.

Criterion 17: no commit deletes an entry. Read with `ultimate.entries(1)` after the change, entries 166587, 166539, 163612 and 159799 are still there.

Criterion 18: `activityEvents` in `extensions/activity/feed.tsx` no longer contains `Rooted`, so a stored `lineage.rooted` event matches no token and builds no row.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed. In `/repo`, `main` holds `6afaa627` "src: record the History page and tally removal at be86e6c0c (ULT-95.9)", also on `origin/main`; in `/repo/src`, the merge `be86e6c0c` is in `ulti-agent-main`. The History page, the read-only banner and the tally are removed, conversation 1 accepts input and is listed nowhere, project memory reads through `memory`, `remember` and `forget` without `root`, a branch starts from its prompt only, and the landing note stays in conversation 1.

Evidence: the statements above come from the merged code and from the task notes, which record the measured readings and the checks of each criterion. Criterion 4 is proved by reading `openBranches` in `extensions/coding-workflow/sidebar.tsx`: it filters by `inFlight` and `stillOpen` and never reads the source, so an open branch whose source is hidden stays in In flight. It is not proved by the test that the criterion names; the user accepted this weaker evidence with an override reason in #156725 (answer card 1971). Criteria 17 and 18 rest on the readings recorded there.

Scope: removing the tally forced files that the plan's Files list did not name, in `extensions/recall/`, `extensions/messages/addresses.ts`, four extension READMEs, six `docs/` pages and four e2e test files. The user approved every one of them (answer card 1971).

The task closes after the landing, not before it.
<!-- SECTION:FINAL_SUMMARY:END -->
