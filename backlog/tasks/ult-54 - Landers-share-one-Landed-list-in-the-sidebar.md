---
id: ULT-54
title: Landers share one Landed list in the sidebar
status: To refine
assignee: []
created_date: '2026-12-06T20:43:35Z'
updated_date: '2026-12-09T19:56:48Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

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
<!-- SECTION:NOTES:END -->
