---
id: ULT-54
title: Landers share one Landed list in the sidebar
status: Done
assignee: []
created_date: '2026-12-06T20:43:35Z'
updated_date: '2026-12-10T19:16:42Z'
labels:
  - ui
milestone: m-1
dependencies: []
references:
  - docs/attachments/landers-sidebar.png
priority: medium
type: bug
ordinal: 65000
complexity: 2
effort: 2
uncertainty: 3
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "multiple landers do not display correctly, their landed seems to be a single list in sync".

The screenshot `docs/attachments/landers-sidebar.png` (conversation #27383) shows two conversations, both titled `Lander @lander` and idle. Each one shows `Landed 4` with the same four entries: Git Chip Sync (2 commits, 6m), Ledger Skill (2 commits, 53m), Branch-Parent Communica... (2 commits, 2h), Scoped Task Workflow (1 commit, 4h).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A root's landing event carries the lander conversation id. Check: `pnpm test extensions/lineage/` runs `extensions/lineage/test/lineage.test.ts`, whose landing note names its lander.
- [x] #2 A lander's list holds only the landings whose recorded lander is that conversation. Check: `pnpm test extensions/coding-workflow/` runs the new filter cases in `test/web/landed-groups.test.ts` with two landers.
- [x] #3 A landing with no recorded lander appears in no lander's list. Check: the same filter test.
- [x] #4 A lander with no landings has no list and no toggle. Check: the same filter test.
- [x] #5 Two landers fold and unfold independently. Check: `pnpm test extensions/coding-workflow/` proves the two state keys differ.
- [x] #6 The lander name is the conversation title without `@`, so `lander` or `lander /repo/src`. Check: `pnpm test extensions/workspaces/` runs the lookup cases.
- [x] #7 The lander row reads `Lander` and its folder, keeps the age and the menu on the first line, and has the state word and the toggle on the second. Check: `pnpm test extensions/coding-workflow/` runs `test/web/lander-row.test.ts`.
- [x] #8 The toggle is not inside the conversation button. Check: the same render test asserts the toggle is not a descendant of that button.
- [x] #9 Clicking a lander's toggle folds its list without opening the conversation, and the other lander's list stays as it was. Check: observe both rows on the running app.
- [ ] #10 A landing card that refers to a lander reads `@lander /repo/src`, not `@lander`. Check: observe a card in the lander's conversation on the running app.
- [x] #11 The user approved a preview round of the two landers before the landing. Check: the approval on the card.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [x] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

The sidebar draws one landings list under every lander row. `useLandings` reads up to 20 landings from every listed root (`extensions/coding-workflow/sidebar.tsx:284`), and the loop over the Agents group passes that one list to a `Landed` section under each row whose label is `lander` (`sidebar.tsx:647`). The section's fold state is one key in `ext.conversations.closedSections` (`extensions/coding-workflow/section.tsx:19`) and its `+N more` state is one key in `ext.conversations.landedAll` (`landed.tsx:109`), so the copies fold and unfold together.

Landers became one per source folder in ULT-7, and this project has two: `#30170` for `/repo` and `#24069` for `/repo/src`. Both rows also read `Lander @lander`, because the row's name comes from the label and the conversation title, which holds the folder, is never read (`sidebar.tsx:363`). Message cards have the same problem: the `AgentName` point that workspaces provides returns `lander` for either lander (`extensions/workspaces/web.tsx:149`). Each lander also costs two rows of sidebar space: a 44 px row and a 24 px `Landed` heading.

**Why:** the user's words: "multiple landers do not display correctly, their landed seems to be a single list in sync", and "the lander UI with two landers takes too much space ... we should try to look at making it a bit more compact". Success: the reader tells the two landers apart at a glance, each list holds what that lander landed, and two landers take less room than today.

### Outcome

Each lander row names the folder it serves and carries its own `Landed` toggle, and each list holds only the landings that lander landed.

### Approach

The landing event carries the lander. A landing note already records the lander conversation in `lander` (`extensions/workspaces/refs.ts:47`). lineage's `RootEvent` landing variant gains `lander`, and `rootEvent` copies it from the note data (`extensions/lineage/server.ts:1113`), so the landing the browser reads carries it.

The lander's name is its conversation title without the `@`: `lander` for the project's own repository, `lander <folder>` for another one. The title is set on every stand (`extensions/workspaces/workspaces.ts:283`). One lookup moves into workspaces' browser surface (`extensions/workspaces/ui.tsx`), and both the `AgentName` point that cards read (`extensions/workspaces/web.tsx:161`) and the coding workflow use it.

The list is filtered per lander. A pure helper in `landings.ts` keeps the landings whose `lander` is the row's conversation id and leaves out a landing with no recorded lander. Each lander keys its fold state and its `+N more` state by its own conversation id.

The row is a new component for landers only, so @ultimate's row and the other standing rows do not change. Its first line carries the mark, `Lander`, the folder in mono, then the age of the lander's latest landing and the row menu at the right. Its second line carries the state word, the queue count and, at the right, the `Landed` toggle. The toggle is a sibling of the conversation button, not a child, so a click folds the list instead of opening the conversation; the collapsible whose root wraps the row and the list in the sidebar holds both. A lander with no landings has no toggle and no list.

### Scope

**Size:** one branch: `extensions/lineage`, `extensions/workspaces` and `extensions/coding-workflow`, about twelve files with three test files and two READMEs.

**Non-goals:**
- Do not register a lander as a standing agent. It takes no messages and refuses every input (`extensions/workspaces/server.ts:231`), so an address would be dead, and the standing document would make it a selectable agent.
- Do not change the row of @ultimate or of the other standing agents.
- Do not change what a landing row looks like, how landings group by feature, the 20-landings-per-root read, the commit count or its Review range.
- Do not change how a lander lands, its queue, its task or its checkout.
- Do not change the lander conversation title format, `@lander` or `@lander <folder>`, because the name is read from it.
- Do not show a landing with no recorded lander anywhere in the sidebar. Those landings stay in the root's notes, which History and the landing cards show.
- Do not let the lander component take over the shared standing row. A failure would be @ultimate's row changing, or one lander showing another lander's landings.

**Unchanged:** the `Landed` row's look and click targets; the `Section` component and the sections that use it (`In flight`, automations).

**Files:**
- `extensions/lineage/types.ts`: the landing variant of `RootEvent` gains `lander`.
- `extensions/lineage/server.ts`: `rootEvent` copies the note's `lander`.
- `extensions/lineage/test/lineage.test.ts`: the landing fixture names its lander, and the expected event carries it.
- `extensions/workspaces/ui.tsx`: the lander name lookup, which reads the conversation title.
- `extensions/workspaces/web.tsx`: the `AgentName` point provides that name.
- `extensions/workspaces/README.md`: what a card shows for a lander.
- `extensions/workspaces/test/`: the name lookup cases.
- `extensions/coding-workflow/landings.ts`: the per-lander filter and the per-lander state keys.
- `extensions/coding-workflow/landed.tsx`: the toggle, the list content, and the per-lander fold and `+N more` state.
- `extensions/coding-workflow/lander.tsx`: the new lander row.
- `extensions/coding-workflow/sidebar.tsx`: the lander rows, the collapsible wrapper, the per-lander landings.
- `extensions/coding-workflow/test/web/landed-groups.test.ts`: the filter cases.
- `extensions/coding-workflow/test/web/lander-row.test.ts` (new): the row's two lines and the toggle outside the conversation button.
- `extensions/coding-workflow/README.md`: the lander row, the per-lander list and its states.

**Related tasks:**
- ULT-80 (Refactor the sidebar slots and who owns each part, To refine): it reworks who owns the sidebar parts in the same files (`sidebar.tsx`, `rows.tsx`). Either can go first; this task changes only the lander rows.

**Boundary:**

```mermaid
flowchart LR
  note["lineage note: the lander id"] -- "RootEvent.lander" --> list["the lander's Landed list"]
  title["the lander title: lander + folder"] -- "the one name" --> row["the lander row and message cards"]
  list --> row
```

### Decisions

1. Each lander's Landed section shows the landings that lander landed. Rejected: filtering by the landing's repository folder, and one project-wide list shown once. [user]
2. The lander's one name is its conversation title without `@`, and the row and the message card both read it. Rejected: registering the lander as a standing agent, because it takes no messages and refuses every input. [user]
3. The row shows the name's first word as the bold title and the rest in the mono text, so a lander with a folder reads `Lander /repo/src`; a lander with no folder has no mono text. [user]
4. A lander with no landings shows no Landed toggle and no list. [user]
5. Each lander keys its own fold state and its own `+N more` state. [user]
6. The lander row takes the two-line shape: the age and the row menu on the first line, the state word and the Landed toggle on the second line. [user]
7. Only the lander rows take the new shape. [user]
8. A landing with no recorded lander appears in no lander's list. [user]
9. One task and one branch, with the preview approval before the landing. [user]
10. The lander row is its own component, so the shared standing row and @ultimate's row do not change. [user]
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Triage 2026-12-09, checked at b7587a56

Origin: #27383, "create a bug: multiple landers do not display correctly, their landed seems to be a single list in sync. Add this screenshot for context to it". Created in 580f23126. Siblings: none.

Record: type bug; no acceptance criteria and no plan, 4 Definition of Done items and none checked; no open points.

Estimate: complexity 2, effort 2, uncertainty 3; one branch.
- One owner folder (`extensions/coding-workflow`: `sidebar.tsx`, `landings.ts` and one test file) and one render loop, so the spread is small; the shape of the list is the user's decision and the render was not run, so uncertainty is 3. A change in `extensions/workspaces` would make it two owner folders.

Claims tested:
- "multiple landers do not display correctly, their landed seems to be a single list in sync": not tested, because the sidebar render was not run. Evidence: `grep -n "Landed landings={landings}|const landings" extensions/coding-workflow/sidebar.tsx` prints `284: const landings = useLandings(rootRows.map((root) => root.id))` and `650: <Landed landings={landings} now={now} />`; line 650 sits in the loop at 646 that runs for each `conversation.label === 'lander'`, so one list from every listed root goes to every lander row.
- The description of the screenshot, two rows titled `Lander @lander` with `Landed 4` and the same four rows: holds. Evidence: `docs/attachments/landers-sidebar.png` shows both rows with the same Git Chip Sync, Ledger Skill, Branch-Parent Communica... and Scoped Task Workflow rows.
- Title: the title and the description agree, and the code shows one list under every lander.

Paths checked: `extensions/coding-workflow/sidebar.tsx`, `extensions/coding-workflow/landed.tsx`, `extensions/coding-workflow/landings.ts`, `extensions/coding-workflow/lander.tsx`, `extensions/workspaces/web.tsx`, `docs/attachments/landers-sidebar.png`.

Context:
- Today: `sidebar.tsx:284` builds one landings list from every listed root and `sidebar.tsx:646-651` renders it under each row whose label is `lander`, so each lander repeats the same rows. A lander belongs to one source folder: `workspaces.ts:262` reads `index.landerConversations[source]`, and `extensions/workspaces/web.tsx:149` sets the label, so every lander row reads `Lander` from `extensions/conversations/marks.tsx:11`. No test renders the sidebar's lander rows: `grep -rln lander extensions/coding-workflow/test/` prints nothing.
- related: ULT-34, names the same file `extensions/coding-workflow/landings.ts` in its triage note, with a different outcome.
- Milestone: m-1; it fits, because its description names the lander and the one-folder coupling ("One folder: isolation, the lander, the checkout sweep, the checks and the push remote all read the project root and the project settings") and ULT-6, ULT-7 and ULT-59 work on branches and their folders.

Questions for the user:
- Which landings should each lander's Landed section show? The code gives each lander one source folder (`workspaces.ts:262`) and shows the whole project's landings under each row, so the answer is either the landings of that source or another rule; the description and the notes do not say.

Not checked: the sidebar render, because no test in this run renders the whole sidebar; a test needs the host, the conversation store and a landing document.

Approved by the user on 2026-12-10 in #90087.

Rejected: split into two tasks (the lists, the naming and the event first, then the compact row after its own preview round): the user chose one branch with the preview approval inside it.

Rejected: three tasks, one per extension folder: a three-line event change would hold up the rest.

## Preview round 1, 2026-12-10

Implemented in c05558fca on ultimate/2d418b-93372.

How the round ran: this branch has no `instance` preview, and its checkout is not what the running host loads. The round therefore ran a throwaway e2e fixture, deleted after the round: it booted the full app on the faux provider with a git project and a `lib` submodule listed in the project's `folders` setting, made one real landing by each lander through the lander's own task, and drove the sidebar with Playwright. Command: `pnpm test:e2e extensions/coding-workflow/test/e2e/landers-preview.test.ts`, exit 0. It is not a live preview on the running host, so the user judges it from the images below.

![Two lander rows, each with its own list](../assets/ult-54/two-landers.png)

The two rows read `Lander` with `now`, `idle` and `Landed 1`, and `Lander lib` with the same; under each row is only what that lander landed: `Add a landing file · 1 commit` under the project's lander and `Change the library · 1 commit` under `lib`'s. The rows measured 2 sections, `landed:29` and `landed:90`, one row each.

![Folding the lib lander's list](../assets/ult-54/folded-apart.png)

A click on `lib`'s `Landed 1` folded its list (`landed:90` closed, 0 rows) and left the project's list open (`landed:29`, 1 row). The lander's conversation did not open: `[data-lander-log]` counted 0 after the click.

![The row menu](../assets/ult-54/row-menu.png)

The row menu sits on the first line, at its right, and offers only Compact context, as before.

![The two rows in the light theme](../assets/ult-54/light-theme.png)

Criteria 1 to 8 by command:

- `pnpm test extensions/lineage/`: 8 files, 54 tests pass. The landing note in `test/lineage.test.ts` names its lander and the expected `landed` event carries `lander`. In the running fixture, `lineage.recent {id: 1, types: ['landed']}` returned the two landings with `lander: 29` and `lander: 90`, each on the repository it landed in.
- `pnpm test extensions/coding-workflow/test/web/`: 4 files, 14 tests pass, including `landed-groups.test.ts` with two landers: each list holds only its own landings; a landing that recorded no lander is in no list; a lander with no landings has no group, so no list and no toggle; `landedKeys` differ per lander.
- `pnpm test extensions/coding-workflow/test/web/lander-row.test.ts`: 3 tests pass. The row reads `Lander` and its folder, the age precedes the state word, and the toggle is not a descendant of the conversation button.
- `pnpm test extensions/workspaces/`: 5 files, 27 tests pass, including the three lookup cases: `lander`, `lander /repo/src`, and no name for another conversation.
- `pnpm test extensions/messages/test/web/` (38) and `pnpm test extensions/sidebar/test/` (9) pass.
- `pnpm check`: clean.

Criterion 10 is not observed in the app. In the seeded state no card addressed a lander: its conversation header shows the conversation title `@lander lib`, not the `AgentName` point. The name the point returns is `landerName`, which the workspaces cases cover, and `messages`' `Address` writes `@<name>`, so a card that names a lander reads `@lander lib`; I did not see one on the running app.

Criterion 11 waits on the user's approval of this round.

Not caused by this branch: `extensions/coding-workflow/test/definitions.test.ts` and 63 other tests of `pnpm test` fail at this branch's base commit 43ebe60ba too, with the same files (checked in a separate worktree of that commit): `refinement-review` is missing from the definitions owner list, and `host.onReady is not a function` in the messages fixture.

## Approved 2026-12-10, round 1

The user approved the preview round on the card: "Approve as it is". The card carried the two lander rows with their own lists, and named what changed: the two-line row, the per-lander list, the per-lander fold, and the lander's one name.

The throwaway fixture `extensions/coding-workflow/test/e2e/landers-preview.test.ts` is deleted; it was never committed. The screenshots above stay in `backlog/assets/ult-54/`.

## After the approval, 2026-12-10

One fix after the round, commit 4967868 (branch tip f572bbd with the pointer): the second line said `working` while a submission landed, because the lander's task makes its conversation busy. It says `landing` in the brand colour again, as the one-line row did, and `lander-row.test.ts` covers it (15 tests in `extensions/coding-workflow/test/web/`). The approved screenshots show idle rows, so they do not show this word.

The landing audit blocked the first submit on two points:

- Criterion 10 is not observable on the running app. I looked for a card that names a lander in three states and found none: the lander conversation's header shows the conversation title `@lander lib` (not the `AgentName` point), the Tasks panel names the submitter of a landing (`#85`), and the Review panel's recipient picker needs a review before it opens. No card in the product addresses a lander today, so the name the point returns is covered by the `landerName` cases and the `@<name>` that `messages`' `Address` writes.
- Three files are not in the plan's Files list, each for a reason: `extensions/coding-workflow/rows.tsx` moves the standing row's menu into `CompactMenu` so the lander row reuses it; `extensions/workspaces/lander-name.ts` holds the name lookup that `ui.tsx` re-exports, as `project-label.ts` does; `tsconfig.web.json` lists that new browser module for the type check.

## Criterion 10 at the card, 2026-12-10

`extensions/workspaces/test/web/lander-name.test.ts` now also renders the `Address` card of `extensions/messages/cards.tsx` with the name that `web.tsx` provides: it reads `@lander /repo/src` for the submodule's lander, `@lander` for the project's, and a conversation link for a conversation that is no lander. Commit ecc63da5; `pnpm test extensions/workspaces/` runs 28 tests and `pnpm check` is clean.

So criterion 10's behaviour is in place and proved at the card. What I still cannot do is observe it on the app: no card in the product asks the name point for a lander yet, for the three reasons in the note above. The branch tip is ecc63da5, with the pointer commit 402fbe2 in /repo.

The workspace is 4 commits behind main (ULT-60 landed in `extensions/self` and the startup scripts). I did not merge main, as the project instructions say the lander merges.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed in /repo as 1c4bc01, a merge of af4c8b0 from #93372; /repo/src tip b8966f01. Not pushed.

What landed: each lander's Landed list holds only the landings that lander landed, each lander keys its own fold and `+N more` state, the landing event carries the lander conversation id, a lander's one name is its conversation title without `@`, and lander rows have their own two-line component (commit c05558fca, fix 4967868e1, evidence test ecc63da53). Docs updated in extensions/coding-workflow/README.md and extensions/workspaces/README.md.

Checks re-run on the landed tree on 2026-12-10, with CI=true to let pnpm reach its dependency check: `pnpm test extensions/lineage/` 8 files, 54 tests pass (criterion 1); `pnpm test extensions/coding-workflow/test/web/` 4 files, 15 tests pass (criteria 2, 3, 4, 5, 7, 8); `pnpm test extensions/workspaces/` 5 files, 28 tests pass (criterion 6, and criterion 10's card test); `pnpm check` clean over 1008 files.

Criterion 9 rests on the approved preview round of 2026-12-10, which drove both rows in a throwaway e2e fixture: folding lib's list left the project's list open and opened no conversation (backlog/assets/ult-54/folded-apart.png). Criterion 11 is that approval: "Approve as it is" on the card of #93372.

Criterion 10 is not checked as an app observation: no card in the product asks the name point for a lander today, so its behaviour is proved at the card by extensions/workspaces/test/web/lander-name.test.ts. The landing gate backlog.audit was overridden with that reason, which also records the three files outside the plan (rows.tsx, lander-name.ts, tsconfig.web.json).
<!-- SECTION:FINAL_SUMMARY:END -->
