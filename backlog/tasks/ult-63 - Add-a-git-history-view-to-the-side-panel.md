---
id: ULT-63
title: Add a git history view to the side panel
status: In progress
assignee: []
created_date: '2026-12-07T14:24:19Z'
updated_date: '2026-12-09T02:11:55Z'
labels: []
milestone: m-3
dependencies: []
ordinal: 74000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Add a task to add a git history view to the side panel."

The app shows no git history today: no reader of the log exists in `web/src`, `server/` or `shared/`.

Refine this task before implementation: the panel to use, the history that it shows, the actions it offers, and what a person sees when the folder has no git repository.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The `Git` tab is in the right panel's tab row, and a command opens it. Check: `test/web/panel.test.ts` asserts the panel contribution (id `git`, title `Git`) and the command.
- [x] #2 A click on a row of the chip's popover opens the `Git` panel on that repository, on its Local side, and the Sync button keeps its own click. Check: the same test fires both clicks and asserts that one opens the panel on Local and the other syncs.
- [x] #3 The Local side lists the commits of the tracked branch and marks with violet each commit that the upstream lacks; the Remote side lists the upstream's commits and marks with amber each commit that the branch lacks. Check: `test/history.test.ts` with a stub `git` for a branch 3 ahead and 2 behind asserts the side and the mark of every sha.
- [x] #4 A real repository gives the page each commit's author name, author email, date and parents, also across a merge. Check: `pnpm test:e2e extensions/project-git/` runs a new e2e that builds a temporary repository with a merge and a divergence.
- [x] #5 A page holds 50 commits, and Load more reads the next 50 with no gap and no repeated sha. Check: `test/history.test.ts` asserts the argument lists of `git log` and the joined page.
- [x] #6 The lane module gives each commit a lane, opens the lane of a merge's other parent and closes it where it joins. Check: `test/lanes.test.ts` covers a linear history, a merge whose second parent is in the page, a merge whose second parent is older than the page, and two merges in one page.
- [x] #7 The panel reads the log when it opens and on a repository or side change, reads it again every 30 seconds while open, and reads nothing while closed, also through a phone overlay that was opened once and closed. Check: `test/web/panel.test.ts` asserts the action arguments and the interval, and that a closed panel and a phone overlay closed after one open call nothing.
- [x] #8 The reader runs no Git command that writes or fetches. Check: `test/history.test.ts` asserts the exact argument list of every `git` call.
- [x] #9 A row shows the subject, the short hash, the author's name and email, and an absolute date, with the full date and time in its title. Check: `test/web/panel.test.ts` renders a page and asserts a row's text and title.
- [x] #10 A case with no commit to list names its reason: no tracked repository (naming `.ultimate/settings.json` and `trackedRepos`), a folder that is not a Git repository, and a repository with no commits. A branch with no upstream, a detached HEAD and an upstream that is a local branch keep their Local list and name the reason on the Remote side. Check: `test/web/panel.test.ts` and `test/history.test.ts` assert each line.
- [x] #11 The repository row lists the tracked repositories, and with one repository it is a plain line that opens nothing. Check: the panel test with one repository and with two.
- [x] #12 On a phone the panel is the shell's full-width overlay and the rows stay readable at 390 px. Check: a throwaway e2e on the faux-server harness screenshots the open panel at 390 px (the `browser` tool is disabled on this machine); the test file is deleted after the run and its output goes in the ledger note.
- [x] #13 Every change is inside `extensions/project-git`; no other path changes. Check: `git diff --name-only` prints only paths under that folder.
- [x] #14 `pnpm check` passes and `pnpm test extensions/project-git/` passes. Check: the two commands.
- [x] #15 The README states the panel, its two sides, the violet and amber marks, the page of 50, the 30 second read and each empty state. Check: the section exists and names each of them.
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

The Git chip names the divergence of each tracked repository, `20 ahead · 3 behind`, and its popover names each repository, its branch and its upstream. It does not say what those commits are or who made them, so the person who reads the count opens a terminal or an editor to answer three questions: what the incoming work holds, whether it will conflict, and who committed the work here.

**Why:** the user's words: "The pill might show that I am 20 commits ahead, 3 behind, but I don't know what has been committed or who has committed that. And before seeing I need to see, just to see if we are complete, if there is going to be conflicts, if actually the user that has committed the changes, the git user is the right one, so having a panel where I can see that at a glance is what I'm looking for." Success: one look at the panel says which commits are ahead, which are behind, and who made them, without leaving Ultimate.

### Outcome

The right panel has a `Git` tab that draws the commits of a tracked repository from its branch or from its upstream, with the commits that only one side has marked, as an editor's commit graph does.

### Approach

`extensions/project-git` already owns the tracked set (the project folder plus every `trackedRepos` entry, in `settings.ts`), the `git` wrapper (`support/run.ts`), the chip and its reads. The new work reuses all of them.

- A `history` action reads one repository and one side. For the page it runs `git log` on the ref; for the marks it reads the commits that only that side has (`git rev-list <ref> --not @{upstream}`); for the rest of the row it reads the author name, the author email, the date and the parents in the same `git log` format string.
- `lanes.tsx` turns the parents of a page into lanes and edges, with no React and no SVG, so the positions are testable on their own.
- `panel.tsx` draws the rows: the graph in a fixed column, the subject, then the author name and email, the short hash and an absolute date. The Local and Remote toggle, the repository row and the empty cases complete it.
- The panel reads with `useAction(HistoryAction, …, { every: 30_000 })`, as the chip reads its state every 30 seconds (`web.tsx`), so nothing runs while the panel is closed. On a phone the overlay keeps a panel mounted after the first open (`Overlay` in `web/src/app/primitives.tsx`), so the read is gated on the panels region's open state, through the `enabled` option of `useAction`. The SDK exports that state as `usePanels().open`.
- `server.ts` adds `'history'` to its `pollActions`, as it already lists `'state'`, so a page that polls writes one trace record instead of one per read.
- The look is drawing A of the reference mockup `/tmp/git-history-mock.html`: dots joined by lines, one lane per merge in green or blue, violet for the commits that are not pushed, amber for the commits that are not here yet, Local and Remote as a toggle.

### Scope

**Size:** one branch: one component (`extensions/project-git`), about eight files, one set of checks.

**Non-goals:**
- Do not open a commit's files or its diff. A row is read-only, and a click does nothing.
- Do not add Git actions to the panel: no checkout, revert, cherry-pick, merge, push or branch start. Sync and Fetch stay on the chip.
- Do not change the chip: its counts, its popover, its five minute fetch gate and its 30 second read stay as they are. The panel only reads the log.
- Do not add a setting or a second tracked set. The panel shows the repositories that the project folder and `trackedRepos` already give.
- Do not change the core: no file in `server/`, `shared/`, `lib/` or `web/`.
- Do not put the view anywhere but the right panel: no new surface, no sidebar section.
- Do not call GitHub or any network, and do not read a repository outside the tracked set.

**Unchanged:** the chip's label, its popover rows and its Sync and Fetch actions behave as they do today, and its existing tests keep their result.

**Files:**
- `extensions/project-git/refs.ts`: the new action `project-git.history` and the types it shares with the panel: one commit, one page, the two sides.
- `extensions/project-git/history.ts` (new): read one ref's log, 50 commits at a time, and mark each commit with the side that only has it.
- `extensions/project-git/lanes.tsx` (new): turn a page of commits and their parents into lane positions and the lines between them. It is a `.tsx` file with no JSX, because the web project's file list holds the extensions' `.tsx` files and a node-project test cannot import a browser `.tsx` module under project references.
- `extensions/project-git/panel.tsx` (new): the toggle, the repository row, the rows, the graph drawing, the empty cases and Load more.
- `extensions/project-git/web.tsx`: the panel contribution, a command that opens it, and the chip row click.
- `extensions/project-git/server.ts`: wire the `history` action, and add `'history'` to `pollActions`.
- `extensions/project-git/state.ts`: `readRefs` and `noteOf`, so the chip and the panel read a repository's branch and upstream the same way.
- `extensions/project-git/label.tsx`: the `short` path helper, shared by a chip row and the panel's repository row.
- `extensions/project-git/test/history.test.ts` (new), `extensions/project-git/test/web/panel.test.ts` (new), `extensions/project-git/test/web/lanes.test.ts` (new): the reader, the lane positions and the panel's markup. The lane test sits in `test/web` for the reason above.
- `extensions/project-git/test/e2e/history.test.ts` (new): a real repository with a merge and a divergence.
- `extensions/project-git/test/web/chip.test.ts`: the mocks the chip now needs for the panel state and `openPanel`.
- `extensions/project-git/README.md`: a section that states the panel, its two sides, the marks, the page of 50 and the empty cases.

**Related tasks:**
- ULT-28: adds the chip that this panel extends, and its tracked set.
- ULT-55: adds Sync all to the chip's popover, the row actions that a chip row click must leave alone.

### Decisions

1. The view is a tab in the right panel, named `Git`: the region beside the conversation, one tab per extension, an overlay on a phone. Rejected: a sidebar section, because a commit row needs width; a full surface, because it leaves the conversation; the name `History`, because the sidebar's row `History #1` already names the project's tally. [user]
2. The code goes in `extensions/project-git`, which already owns the tracked set, the `git` wrapper and the datasource the chip reads. Rejected: a new `git-history` extension, because it would need a second contract for the same repositories. [user]
3. The list has a Local and a Remote side. Local lists the commits of the tracked branch, or of `HEAD` when it is detached, and marks the ones that the upstream lacks; Remote lists the upstream's commits and marks the ones that the branch lacks. Rejected: one list sorted by date with marks, because a local and a remote commit then look the same. [user]
4. The drawing is a lane graph from the commit parents: a dot per commit, a line to its child, and the lane of a merge's other parent opened and closed. The lanes use green and blue, violet marks a commit that is not pushed, amber one that is not here yet. Rejected: one line with dots, because a merge's second line is lost; dots without lines, because no commit says which follows which. [user]
5. The first version is read-only: a click on a commit does nothing, and the files and the diff of a commit are a later task. [user]
6. A row shows the subject, then the short hash, the author's name and email, and an absolute date (`08 Dec`, with the year when it is not this year), with the full date and time in its title. Rejected: the name alone, because a wrong email stays hidden. [user]
7. A page holds 50 commits and **Load more** reads the next 50. Rejected: the whole history, because it is slow on a large repository. [user]
8. The panel reads the log when it opens, on a repository or side change, and again every 30 seconds while it is open, as the chip does. It reads nothing while it is closed, also on a phone, where the overlay keeps the panel mounted. [user]
9. A click on a row of the chip's popover opens the panel on that repository, on its Local side, and the Sync button keeps its own click. [user]
10. The repository row lists the tracked repositories, and with one repository it is a plain line that opens nothing. [user]
11. A branch with no upstream, a detached HEAD, or an upstream that is a local branch keeps its list: Local reads the commits of the branch, or of `HEAD`, unmarked, and the Remote side names the reason. A case with no commit to list at all, which is no tracked repository, a folder that is not a Git repository, or a repository with no commits, names the reason and the fix in the place of the list. [user]
12. The task goes in milestone `m-3 Remote server UI`, which holds ULT-28, ULT-29 and ULT-55. [user]
13. One branch, no split: the reader, the lane module, the panel and the chip row land together. [user]
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approved by the user on 2026-12-08 in #61420.
Rejected: two branches, reader first: the first branch would change nothing a person sees, so the value would arrive only with the second.
Rejected: two branches, panel first: the second branch would rewrite the list that the first one built.
Reference: the drawing was settled from the mockup /tmp/git-history-mock.html, a throwaway file that is not in the repository. Drawing A of that mockup is the target look.

Reference pictures. Drawing A is the target look for the panel; B and C are the rejected drawings.

![The three drawings beside the conversation](../assets/ult-63/git-panel-desktop.png)

![Drawing A on a phone](../assets/ult-63/git-panel-phone.png)

The mockup's source is [git-panel-mockup.html](../assets/ult-63/git-panel-mockup.html). It is a static page with sample commits of this repository, not a build of the app; open it in a browser and resize the window to see the phone layout.

Correction to the first note above: the mockup is no longer a throwaway file in `/tmp`. It is in this ledger at `backlog/assets/ult-63/git-panel-mockup.html`, with its two pictures beside it.

Implementation evidence for the approved task, in 65843077 and 6be33407.

1. Git tab: web.tsx panels entry id git, title Git; command project-git.open "Show Git history". Test: test/web/panel.test.ts runs the command against a spy openPanel.
2. Chip row click: openHistory writes {path, side: 'local'} to the extension's panel state and calls openPanel('git'); the Sync button is a sibling target and keeps its own click. Test: the same file fires both clicks.
3. Local/Remote lists and the violet/amber marks: test/history.test.ts (a branch 3 ahead, an upstream 2 behind, every sha's side asserted) and test/web/panel.test.ts (fill-brand on Local, fill-warning on Remote).
4. Real repository with a merge and a divergence: pnpm test:e2e extensions/project-git/test/e2e/history.test.ts passes; it asserts the author name, email, ISO date and both parents of the merge.
5. Page of 50 and Load more: test/history.test.ts asserts --max-count=50 then 100, page stays 50, 100 distinct shas with the first 50 unchanged.
6. Lane module: test/web/lanes.test.ts covers a linear history, a merge whose second parent is in the page, a merge whose parents lie below the page, two merges in one page, and a reused lane.
7. Reads on open, on a repository or side change, every 30 seconds, and nothing while closed: test/web/panel.test.ts asserts the action arguments and every: 30_000, and asserts enabled false for a closed panel and for the phone overlay closed after one open.
8. No writing or fetching Git command: the exact argument list of every call is asserted in test/history.test.ts (rev-parse, symbolic-ref, config --get, rev-list, log only).
9. Row content and title: test/web/panel.test.ts asserts the row text (subject, short sha, name, email, date) and the title with the full date and time.
10. Empty reasons: test/history.test.ts (no-tracked, not-a-repository, no-commits, no upstream, detached, local upstream) and test/web/panel.test.ts (each line, naming trackedRepos and .ultimate/settings.json).
11. Repository row: test/web/panel.test.ts with one repository (a plain line, no menu) and with two (a menu that opens nothing by itself).
12. Phone: a throwaway e2e on the faux-server harness (deleted after the run) opened the panel at 390 px on both sides and shot it; the rows read at 390 px with the toggle at the top of the overlay. Also shot at 1280 px. Script errors: none. A second run pressed Load more on a 63-commit history: the list went from 50 rows to 63 with no blank frame, and the panel showed a green and a blue lane after a merge.
13. git diff --name-only 393d4bbe..HEAD prints 14 paths, all under extensions/project-git.
14. pnpm check passes. pnpm test extensions/project-git/ passes: 8 files, 79 tests. The e2e files commit-events and commit-trailer fail in this container because its Git 2.39.5 ignores config-based hooks (they need 2.54); they do not touch this change.
15. README section "The Git panel": the two sides, violet and amber, the page of 50 with Load more, the 30 second read, and each empty state.

Divergences from the approved plan: the lane test is test/web/lanes.test.ts and the module is lanes.tsx, because a node-project test cannot import a browser .tsx module under project references, and the web file list holds .tsx files, so no tsconfig change is needed and none was made. The drawing folds lanes past the fourth, and one read is capped at 2000 commits. The date pads the day to two digits but the order of day and month follows the browser locale. The panel gates its read on usePanels().open, because the SDK exports no useRegionOpen; it is the same value.

Review: an independent reviewer read 393d4bbe..65843077 and reported NEEDS CHANGES on the Load more page size (fixed in 6be33407, with a test) and four non-blocking findings (the list blanking during a page load, fixed with keptFor; the ambiguous short upstream ref, now @{upstream}; the cap's dead button, fixed; the cost of --topo-order on every poll, kept for a deterministic lane order and named here).

Follow-up from the user after the first landing, in a75424a0: the lane lines of two rows were dashed, and a long author name and email hid the date on a phone. The drawing now fills the height of its row, with a round dot outside the SVG, and the row's meta line reads the hash, the date, then the name and email, so the email is what a narrow row cuts. The task is opened again for this change and needs closing after it lands.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as `13eb1a15` on `ulti-agent-main` in `/repo/src` (merge of `6be3340` from #71556), two commits. Not pushed.

**What changed:** the right panel gains a `Git` tab.
- `panel.tsx`: the panel, its Local and Remote sides, the repository row, the 50-commit page with Load more, and the read on open, on a side or repository change, and every 30 seconds while open.
- `lanes.tsx`: one lane per line of history, opened at a merge's other parent and closed where it joins, folded past the fourth lane.
- `refs.ts`, `server.ts`, `state.ts`, `web.tsx`: the actions, the read-only log read, and the chip row that opens the panel on its repository, on Local.
- `README.md`: the panel, the two sides, the violet and amber marks, the page of 50, the 30-second read, and each empty case.

**Evidence on the landed tree:**
- `vp check`: 1141 files formatted, no lint or type error in 1003 files.
- `extensions/project-git/` tests: 79 passed in 8 files, including `test/history.test.ts`, `test/web/panel.test.ts` and `test/web/lanes.test.ts`.
- `test/e2e/history.test.ts`: 2 passed, against a real repository.
- Criterion 13: the diff outside `extensions/project-git` is this task's own ledger record and nothing else.
- Criterion 15: the README states all six items.
- Criterion 12 (the phone) rests on the throwaway e2e run that the branch reported and deleted.

**Divergence, all inside `extensions/project-git`:** the lane module is `lanes.tsx` with `test/web/lanes.test.ts` (a node-project test cannot import a browser `.tsx`); lanes past the fourth fold into one column; one read caps at 2000 commits; a row's date follows the browser's day-month order; the panel gates its read on `usePanels().open`.

**Pre-existing and unrelated:** the e2e files `commit-events` and `commit-trailer` fail in this container because its Git is 2.39.5 and they need config-based hooks from Git 2.54.

**Pending:** the `src` pointer commit in `/repo`.
<!-- SECTION:FINAL_SUMMARY:END -->
