---
id: ULT-29
title: Pull and push from the Git chip, with an agent on conflict
status: Done
assignee: []
created_date: '2026-12-06T12:42:13Z'
updated_date: '2026-12-06T20:35:04Z'
labels:
  - ui
  - git
milestone: m-3
dependencies:
  - ULT-28
priority: medium
ordinal: 29000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "A follow up task can handle the pull and push, with an agent starting on conflict". After the chip shows divergence, the chip can pull and push the checkout it shows. When a pull meets a conflict, an agent starts on that conflict instead of leaving the checkout half-merged. Needs ULT-28's reading of the divergence and its repository resolution first.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A sync of a branch that is only behind fast-forwards it, and its row then reads `in sync`. Check: `pnpm test:e2e extensions/project-git/test/e2e/chip.test.ts` builds a bare origin and two clones in a temporary folder, commits in the second, and asserts the first clone's `HEAD` is the new tip and its counts are `0 0`.
- [x] #2 A sync of a branch that is only ahead pushes it, and the origin's branch tip becomes that clone's `HEAD`. Check: the same e2e test.
- [x] #3 A sync of a diverged branch changes nothing in the checkout but the remote-tracking ref, leaves no `MERGE_HEAD`, and answers Git's message with `ask`. Check: the same e2e test compares `git rev-parse HEAD` and `git status --porcelain` before and after, and asserts the answer holds `Not possible to fast-forward`.
- [x] #4 A sync in a checkout whose local change the incoming commit would overwrite answers Git's message naming that path, and changes neither `HEAD` nor the working tree. Check: the same e2e test.
- [x] #5 The ask dialog shows Git's message with `Start a branch` and `Not now`, and `Not now` closes it and calls nothing. Check: `pnpm test extensions/project-git/test/web/chip.test.ts` renders the ask and calls the exported handlers with a mocked `@/sdk`.
- [x] #6 `Start a branch` calls `merge`, opens the conversation it returns, and shows the reason when `merge` rejects. Check: the same web test.
- [x] #7 `merge` creates one conversation from the `coordinator` definition, ownerless, labelled `chat`, with no parent and the repository root, gives it a worktree of that repository, and submits one input naming the repository, the folder, the branch, the upstream and Git's message. Check: `pnpm test extensions/project-git/test/sync.test.ts` with a stub host.
- [x] #8 A second `merge` for the same divergence creates no second conversation, and a newer divergence does. Check: `test/sync.test.ts`.
- [x] #9 `merge` answers a reason and creates no conversation when `subagents` or `workspaces` is not enabled. Check: `test/sync.test.ts`.
- [x] #10 Every counted row carries one Sync button, no row without a count carries one, and the button is disabled while its own sync runs. Check: `test/web/chip.test.ts` renders a counted row, a row without a count and a busy row.
- [x] #11 A sync joins the fetch running in that repository, a second click joins the sync already running, a `state` read during a sync starts no fetch, and a sync refuses while the lander is landing into that repository. Check: `test/sync.test.ts`, with a stub workspaces document that holds a landing entry.
- [x] #12 `sync` and `merge` are the extension's only user-only actions. Check: `test/sync.test.ts` asserts the exported `userActions`.
- [x] #13 Every change is inside `extensions/project-git`, and no Git enters the core. Check: `git diff --name-only` lists no other path, and `git diff --name-only -- server shared lib web` prints nothing, both run on the branch before the commit.
- [x] #14 The chip still works: `pnpm test extensions/project-git/` passes, and `pnpm check` passes (format, lint with the import boundaries, types and `pnpm deps`). Check: the two commands.
- [x] #15 `extensions/project-git/README.md` states the sync, the fast-forward rule, the ask on a failed pull, the agent it starts and its worktree, and the two user-only actions. Check: the section exists and names each of them.
- [x] #16 The popover at 390 px lists a row with its Sync button inside the phone's ⋯ popover. Check: a screenshot by the `verify-ui` skill, against this project's own tracked repositories.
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

The user's words: "A follow up task can handle the pull and push, with an agent starting on conflict". Today the chip only fetches (ULT-28), so after it says `3 behind` a person still opens a terminal. Success: one click on a repository row brings that repository up to date with its upstream and publishes its own commits, and when the fast-forward fails the app shows Git's message in a dialog and asks whether an agent should merge it on a branch, so the checkout is never left half-merged.

## Outcome

Every counted repository row carries one Sync button that fast-forwards the branch and pushes it, and a failed fast-forward opens a dialog with Git's message that can start an agent on a worktree of that repository to merge and land the upstream.

## Size

One branch, one component, `extensions/project-git`: one new file, one new test file, six changed files, two more test files. About 350 lines of code and 350 of test. No other component changes.

## Today

- `state.ts:62-96` reads one repository: root, branch, upstream, remote, the two counts and FETCH_HEAD, with no `git status`. `state.ts:104-118` keeps one attempt per repository in a `host.resource`, which holds the running promise, and `upstreamState` starts each due fetch without waiting.
- `web.tsx:23-64` is the row, `web.tsx:66-115` the popover with the one `Fetch now` button, and `web.tsx:117-137` the chip in `statusline.right` with `order: -1` and no `phone`.
- `support/run.ts` is the Git wrapper (`git(cwd | GitOptions, ...args)`), and `GitOptions` already carries `env` and `timeout`, so the 60 second pull and push need no change there.
- `extensions/automations/scheduler.ts:44-90` creates an agent conversation from a definition inside one commit, with `SubagentsApi.createChild`, then submits its input in a second phase. `extensions/automations/scheduler.ts:26-32` finds a definition with `discoverAgents`.
- `extensions/workspaces/workspaces.ts:1194-1235` gives a conversation a worktree of a folder inside `tx`, and `:939-977` refuses `workspace submit` only for a conversation that has an owner or is a lander.
- `extensions/questions/server.ts:110-119` lets a conversation ask the user when it has the `chat` label, no owner and no parent.
- `extensions/update/server.ts:428-444` refuses to touch the clone while the lander has a submission landing into it, reading the workspaces queue.
- Measured with Git 2.39.5 in throwaway repositories: `git pull --ff-only` on a diverged branch prints `fatal: Not possible to fast-forward, aborting.` and moves only the remote-tracking ref; a local change the incoming commit touches makes the pull abort and name the path; `git -c push.default=simple push` refuses a branch whose upstream branch has another name, and pushes a same-name branch. `git pull` with no strategy refuses outright (`fatal: Need to specify how to reconcile divergent branches`), so the task must name `--ff-only`.

## Non-goals

Do not:

1. Merge, rebase, reset, stash, clean or check out anything in the user's repository. The pull is fast-forward only; the merge happens in the agent's worktree.
2. Refuse a sync for a dirty checkout, or read the working tree before the pull.
3. Leave a checkout half-merged, or abort a merge in it.
4. Special-case the repository Ultimate runs from, or install, restart or ask for a restart.
5. Add a control to a row without a count (`not a Git repository`, `detached`, `no upstream`, `tracks the local branch <name>`).
6. Add a Sync all button, a sync of another branch, or a fetch schedule other than ULT-28 decision 11's five minute gate.
7. Change the lander, `workspaces`, `coding-workflow` or a lander setting, or set `lander.push`.
8. Change `extensions/coding-workflow`: the agent is created with APIs extensions already export.
9. Touch `docs/`, a root config, a project settings file, or any file outside `extensions/project-git`.

## Decisions

1. (user) **The extension never merges in the user's repository.** The sync pulls fast-forward only.
2. (user) **A failed fast-forward asks first.** A dialog shows Git's message and asks whether to start an agent on a branch.
3. (user) **One button per row, the Sync.** It fast-forwards, then pushes.
4. (user) **The work stays in ULT-29**, with no split into other tasks.
5. (user) **No pre-check of the working tree.** The pull runs; a refusal is Git's own message.
6. (user) **No special case for the repository Ultimate runs from.**
7. (user) **The extension starts the agent itself**, as automations do, instead of asking @ultimate to start a branch.
8. (user) **The ask is a modal dialog.**
9. (user) **The agent is offered for any tracked repository**; a repository that cannot get a worktree shows that reason instead.
10. (user) **Guard the writes, and make `sync` and `merge` user-only actions.**
11. (call) **Two commands in the repository root**, through `support/run.ts` with 60 seconds and `GIT_TERMINAL_PROMPT=0`: `git pull --ff-only --quiet`, then `git -c push.default=simple push --quiet`. Neither names a remote or a branch, so the configured upstream decides; the flags override `pull.rebase` and `push.default`, a renamed upstream branch makes Git refuse the push, and `pushRemote` is honored.
12. (call) **The push follows only a pull that succeeded, and only for a branch that is ahead.** A rejected push is a reason on the row, with no dialog.
13. (call) **`reason()` keeps Git's indented lines**, up to 200 characters, so `Your local changes to the following files would be overwritten by merge:` keeps the paths below it.
14. (call) **The agent is created as automations create one**, inside one commit: `SubagentsApi.createChild` with the `coordinator` definition found by `discoverAgents`, the parent agent `{...the root's agent, ...hostDefault}`, ownership ownerless, the label `chat`, a title `<repository> · merge <upstream>`, and the repository root as `cwd`; then `WorkspacesApi.create(tx, id, root)` gives it a worktree of that repository, whose target is the checked-out branch. Then one input is submitted to it.
15. (call) **That input** names the repository, its folder, its branch, the upstream and Git's message, and says: fetch and merge `<upstream>` into the worktree branch, never a rebase, reset or force push, resolve the conflicts that are safe to resolve, ask the user about the others with `ask_user`, run the checks, and land the merge with `workspace submit`. Its `requestId` is `git-sync:<root>:<head>..<upstream tip>`, so the same divergence starts no second agent and a later one still asks.
16. (call) **`subagents` and `workspaces` are imported with `want`.** The chip keeps working when either is disabled, and `merge` then answers a reason and creates nothing.
17. (call) **One write at a time per repository.** The sync shares the fetch's attempt record, so a `state` poll starts no fetch during a sync, a second click joins the sync already running, and a sync refuses while the lander has a submission landing into that repository.
18. (call) **A failure is the row's reason, with no notice**, as ULT-28 decision 13. The reading does not change: `state.ts` keeps its six commands and its row states, so an upstream whose tracking ref is missing still reads `no upstream`.

## Files

Every file is inside `extensions/project-git`.

New:

- `sync.ts`: the two commands, the one-write record, the lander guard, the agent creation and its prompt.
- `test/sync.test.ts`: the actions against a stub host, the guards, the user-only exports and the agent creation.

Changed:

- `refs.ts`: `SyncAction` with `{ path }` and `{ done?: string; reason?: string; ask?: boolean }`, and `MergeAction` with `{ path }` and `{ id: number }`.
- `state.ts`: `reason()` only (decision 13).
- `web.tsx`: the Sync button on each counted row, its busy state, the row reason, and an exported ask component registered in `slots.overlay`, with the open ask held in a module store.
- `server.ts`: register `sync` and `merge`, export `userActions`.
- `test/web/chip.test.ts`: the button, the ask dialog, the row without a count, and the handlers with a mocked `@/sdk`.
- `test/e2e/chip.test.ts`: the sync against two real clones of a real origin.
- `README.md`: a section on the sync, the fast-forward rule, the ask on a failed pull, the agent it starts and its worktree, and the two user-only actions.

Must not touch: `tsconfig.json`, `tsconfig.web.json`, `docs/`, `web/`, `server/`, `shared/`, `lib/`, `bin/`, `patches/`, `pnpm-lock.yaml`, `package.json`, `AGENTS.md`, any project's `.ultimate/settings.json`, every other folder under `extensions/`, and inside `project-git` the files `bash.ts`, `worktree-identity.ts`, `settings.ts`, `label.tsx` and the rest of `state.ts`. Tests make their repositories in the system temporary folder and never run Git in a checkout of this machine.

## Boundary

```mermaid
flowchart LR
  subgraph browser["browser: extensions/project-git/web.tsx"]
    button["Sync on a row"]
    dialog["the ask: Git's message, Start a branch, Not now"]
  end
  subgraph server["server: extensions/project-git/sync.ts"]
    sync["sync: git pull --ff-only, then git push"]
    merge["merge: one agent, one input"]
    guard["one write per repository, the lander guard"]
  end
  git["support/run.ts: git in the tracked repository"]
  remote[("the upstream's remote")]
  agent["an agent conversation in a worktree of that repository"]
  lander["the lander: merge and land"]

  button -- "sync" --> sync
  sync --> guard
  guard --> git
  git <--> remote
  sync -. "a failed pull" .-> dialog
  dialog -- "merge" --> merge
  merge --> agent
  agent -- "workspace submit" --> lander
```
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approved by the user on 2026-12-06 in #28449.

Rejected: a split into ULT-29.1 (pull and push) and ULT-29.2 (the handoff): the user said the task already exists and is being refined.
Rejected: the extension merging in the checkout, with the agent resolving the conflict there: the user requires fast-forward only, so the extension never merges.
Rejected: merging in the checkout and aborting the merge on conflict, then doing it again on a branch: the merge would be done twice.
Rejected: a message to @ultimate, which starts the branch with the branch tool: the user chose the extension creating the agent itself, as automations do.
Rejected: a bare fork through `LineageApi.branch`: it inherits @ultimate's instructions and, without `Started.by` or the `chat` label, cannot ask the user anything.
Rejected: a new start-branch API in `extensions/coding-workflow`: the work stays in one component, and `SubagentsApi.createChild` plus `WorkspacesApi.create` already do the job.
Rejected: a pre-check of the working tree before the pull, and a refusal for a dirty checkout: Git's own message is what the dialog shows.
Rejected: a special case for the repository Ultimate runs from (`/opt/ultimate` and `/repo/src` are one folder here): restarting on a change is another system's job.
Rejected: hiding the branch button for a repository the project does not list in `folders`: the button is offered and the workspaces reason is what the user sees.
Rejected: a toast or a dialog line inside the popover for the ask: the user chose a modal dialog.

Implementation branch: #30876 (`ultimate/2d418b-30876`).

Scope change approved by the user in #30876, question 285: allow the per-repository attempt record and its helpers in state.ts to change so Sync and Fetch can share one guard. Keep the existing fetch schedule, commands, and row counts. This replaces the plan's `state.ts: reason() only` limit; acceptance criteria and milestone/dependencies remain the same.

User direction in #30876: keep the approved Git commands and follow repository configuration. Do not add overrides for custom autostash, push refspecs, or mirror settings. Neither of this project's tracked repositories sets those options.

Pre-submit audit #32225 passed evidence and scope for `7a06f146`. All 16 criteria have evidence: 4 Git e2e tests, 46 fast tests, `pnpm check`, and a clean nine-file diff limited to `extensions/project-git`. Chromium at 390 px showed the two Sync buttons in More status for `/repo` and `/repo/src` in light and dark. A separate preview with temporary repositories showed the failed-pull dialog; Not now closed it, and Start a branch opened a conversation with a prepared worktree. No Git writes ran against the real tracked repositories in the preview. The merge offer is in memory; if the server restarts while the dialog is open, run Sync again. Close ULT-29 only after the landing is confirmed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 9d5100bc on ulti-agent-main from commit 7a06f146, one submission from #30876 (#30876-7a06f14-mxcaul60). Not pushed.

Every counted repository row now carries one Sync button. Sync waits for the fetch in that repository, joins a running sync, and refuses while the lander holds the write turn. It runs `git pull --ff-only --quiet`, then `git -c push.default=simple push --quiet` when the branch is ahead. A failed pull opens a dialog with Git's message, Not now closes it, and Start a branch creates one ownerless coordinator conversation with a worktree of that repository to merge the upstream and ask the user about conflicts. `sync` and `merge` are the extension's only user-only actions.

Evidence, run by me on the landed checkout:
- `CI=true pnpm test extensions/project-git/`: 5 files, 46 tests pass (sync 7, web/chip 17, state 6, tracked 10, web/label 6).
- `CI=true pnpm test:e2e extensions/project-git/test/e2e/chip.test.ts`: 4 tests pass, including the fast-forward of a behind clone and the push of an ahead one, after which the row reads in sync.
- `CI=true pnpm check`: format, lint with the import boundaries, types and pnpm deps pass (68 extensions, 156 edges, no cycles; 40 Pi couplings).
- `git show --name-only 7a06f146` lists nine files, all under `extensions/project-git`, and no path outside it.
- `extensions/project-git/README.md` section "Sync and merge" states the fast-forward rule, the dialog, the coordinator worktree and the two user-only actions.

Evidence from the branch, recorded by pre-submit audit #32225: the dialog and buttons in the Chromium previews, and the 390 px screenshot with the two Sync buttons inside the phone's More status popover. No Git writes ran against the real tracked repositories in the preview.

Known limit: the merge offer lives in memory, so if the server restarts while the dialog is open, run Sync again.
<!-- SECTION:FINAL_SUMMARY:END -->
