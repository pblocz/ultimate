---
id: ULT-55
title: Add a Sync all button to the Git chip
status: Done
assignee: []
created_date: '2026-12-06T20:55:21Z'
updated_date: '2026-12-06T21:07:03Z'
labels:
  - ui
  - git
milestone: m-3
dependencies: []
priority: medium
ordinal: 66000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "create a short task to add a sync all button to the git chip in the project-git extension. It should be very self contained just reusing things there."

Today the popover of the chip (`extensions/project-git/web.tsx`) has one Sync per counted row, which calls the `sync` action with that row's path, and one Fetch now button that fetches every repository. The user wants one control that syncs every tracked repository at once, built from what is already there.

Short read of the code at capture time: the code needs no new action and no server change, because `sync` already takes one path and the write is already guarded per repository. The one part that is not plain reuse is a click where two repositories both fail the fast-forward: the ask is one module store and one dialog, so only the last failure would show. Recorded here for refinement.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The popover footer shows `Sync all` with `data-git-sync-all` and `aria-label="Sync every repository"`. Check: `pnpm test extensions/project-git/test/web/chip.test.ts` renders `Details` and finds the attribute and the label.
- [x] #2 A Sync all click calls the sync once per row that has a count, in the order of the tracked set, and for no row without a count. Check: the same test calls `syncAll` with three repositories, one of them without a count, and a fake sync, and asserts the two paths in order.
- [x] #3 A Sync all click stops at the first answer with `ask`, before the rows after it. Check: the same test, with the action answering `{ ask: true, reason }` for the first path, asserts one action call and the rendered ask dialog holding Git's message.
- [x] #4 An answer with a `reason` and no `ask` does not stop the loop. Check: the same test asserts the action call for the next path.
- [x] #5 The button is disabled when no row has a count. Check: the same test renders `Details` with one repository without a count and finds `disabled` on `data-git-sync-all`.
- [x] #6 Every change is inside `extensions/project-git`. Check: `git diff --name-only` on the branch prints only paths under it.
- [x] #7 The extension's tests and the repository's checks pass. Check: `pnpm test extensions/project-git/` and `pnpm check`.
- [x] #8 `extensions/project-git/README.md` states the button, that it syncs the rows with a count, and that it stops at the first failed fast-forward. Check: the section names `Sync all` and the stop rule.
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
## Why

The user's words: "create a short task to add a sync all button to the git chip in the project-git extension. It should be very self contained just reusing things there." After a fetch, the chip shows how far each tracked repository is from its upstream, and a person clicks each row's Sync in turn. Success: one click in the popover brings every counted repository up to date with its upstream.

## Outcome

The chip's popover carries a Sync all button that syncs every repository with a count, one after another, and stops at the first pull that does not fast-forward, whose dialog then shows that failure.

## Size

One branch, one component, `extensions/project-git`: three changed files, about 40 lines of code and 40 of test. No server change and no new action.

## Today

- `extensions/project-git/web.tsx` has `Row` (name, path, refs, counts, the row's own Sync), `Details` (the popover body: one row per repository, the `syncing` list of paths, and a footer with `Fetch now`), `syncRepo` (one `sync` action call per path, then the ask when the pull failed), and `Chip` (the status-line item that polls `state` every 30 seconds).
- `refs.ts` holds `SyncAction`, which takes `{ path }` and answers `{ done?, reason?, ask? }`. `server.ts` registers `sync` as a user-only action.
- `extensions/project-git/sync.ts:39` `syncRepo` on the server reserves one write per repository, so two calls for one path join each other.
- `label.tsx` `repoTally(repo)` answers a row's count, or undefined when the row has none. A row shows its Sync button only when it has a count.

## Non-goals

Do not:

1. Add a server action, a reference in `refs.ts`, or a change to `server.ts`. `sync` already takes one path, and the server already guards one write per repository.
2. Fetch before the syncs, or change the fetch schedule. Sync pulls, and a pull fetches.
3. Move the button to the status-line chip itself, or add a phone-only surface.
4. Queue dialogs: only the first failed fast-forward shows one.
5. Add an e2e test. `test/e2e/chip.test.ts` already proves the `sync` action, and no test may run Git in a checkout of this machine.
6. Change `label.tsx`, `state.ts`, `settings.ts`, `bash.ts`, `sync.ts`, `worktree-identity.ts`, `support/`, or any file outside `extensions/project-git`.

## Decisions

1. (user) **A Sync all click that meets more than one failed fast-forward stops at the first failure.**
2. (call) **The button reads `Sync all`**, sits in the popover footer to the left of `Fetch now`, carries `data-git-sync-all` and `aria-label="Sync every repository"`, and is a ghost `size="sm"` button like `Fetch now`.
3. (call) **It covers each row that has a count**, in the order of the tracked set, one repository at a time. A row without a count is skipped, as it has no Sync button of its own.
4. (call) **It stops on the answer that opens the dialog** (`ask: true`). An answer that carries only a `reason` (a refused push, no upstream) does not stop the loop.
5. (call) **The loop takes the sync as an argument**, `syncAll(repos, sync)`, where `sync` answers whether that pull asked. The `sync` wrapper inside `Details` returns the answer of `syncRepo`, and a row's own click ignores it.
6. (call) **The button is disabled while its own run is in flight and while no row has a count**, and its text is `Syncing…` during the run.
7. (call) **Rows keep their own busy state and their reason during a Sync all**, because the loop calls the same wrapper that the rows use, and each sync refreshes the state.
8. (call) **The loop is a function exported from `web.tsx`** with that signature, so a test calls it with `syncRepo` and no browser.
9. (call) **The busy state of the button stays in `Details`**, with no module store: a popover closed mid-run shows the button enabled when it reopens, and a second click joins the server's guard for that repository.

## Files

Every file is inside `extensions/project-git`.

- `web.tsx`: the exported loop, the `Sync all` button in the popover footer with its busy state, and the answer of `syncRepo`.
- `test/web/chip.test.ts`: the button, its disabled state with no counted row, the order of the syncs, the stop at the first ask, and the dialog.
- `README.md`: the button in the chip section and in "Sync and merge".
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Answers from the user at capture, before refinement:
- A Sync all click that meets more than one failed fast-forward stops at the first failure. The rows before it are synced, the dialog shows that failure, and the remaining rows stay unsynced until the next click.
- The task sits in m-3.

Approved by the user on 2026-12-06 in #33584.

Rejected: a new `syncAll` server action or a reference in `refs.ts`: `sync` already takes one path and the server already guards one write per repository.
Rejected: queueing one dialog per failed pull: the user chose to stop at the first failure.
Rejected: fetching before the syncs: a pull fetches.
Rejected: a button on the status-line chip itself or a phone-only surface.
Rejected: a module store for the button's busy state.
Rejected: a new e2e test: `test/e2e/chip.test.ts` already proves the `sync` action.

Refinement review by the `refinement-review` subagent in #34620 settled two gaps as calls: the loop takes the per-repository sync as an argument, so a row keeps its busy state and the loop can stop on its answer; and the busy state stays in `Details` component state.

Implementation branch: `ult-55-sync-all` in the worktree `/home/node/worktrees/ult-55-sync-all`, a worktree of `/repo/src`. This conversation has no `branch` tool, so I made the worktree with `git worktree add` and ran the project's isolate setup (`pnpm install --frozen-lockfile --prefer-offline`).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The chip's popover now carries a `Sync all` button in its footer, left of `Fetch now`. It syncs each row with a count, one after another, in the order of the tracked set, and stops at the first pull that does not fast-forward, so the one dialog it opens is about that repository. A row without a count is skipped, and the button is disabled while it runs and while no row has a count. `syncRepo` now answers whether its pull asked, which is how the loop stops; the row's own Sync ignores that answer. There is no new action, no `refs.ts` reference and no server change: `sync` already takes one path, and the server already guards one write per repository.

Landed as `840f4c05` on branch `ult-55-sync-all`, merged into `ulti-agent-main` as `ce4ed739`. Worktree `/home/node/worktrees/ult-55-sync-all` removed after the merge. The running host has not reloaded the built-in extension yet (`project-git` server facet loaded at 20:34, before the change), so the page shows the button after a host restart.

Evidence, run on the landed checkout at `ce4ed739`:
- `CI=true pnpm test extensions/project-git/`: 5 files, 51 tests pass, 22 of them in `test/web/chip.test.ts`. The five new tests cover each acceptance criterion that names a test: the button's attribute and label before `Fetch now`, its disabled state with no counted row, the order over three repositories with one uncounted, the stop at the first ask with Git's message in the dialog, and the carry-on after a bare reason.
- `pnpm check`: formatting, lint with the import boundaries, types and `pnpm deps` pass. The first run found one formatting issue in the test file, and `vp check --fix` fixed it before the commit.
- `git diff --name-only 8a4fc65c 840f4c05` lists three files, all under `extensions/project-git`: `web.tsx`, `test/web/chip.test.ts` and `README.md`.
- An independent read-only audit of `840f4c05` found no blocking finding: each of the eight criteria is proved, and every changed hunk serves an approved decision or criterion.

Known limit, as decided: a click that meets two failed fast-forwards shows only the first dialog, and the rows after it stay unsynced until the next click. Each failing row keeps its own reason and its own Sync button, so a second click on that row opens its dialog.
<!-- SECTION:FINAL_SUMMARY:END -->
