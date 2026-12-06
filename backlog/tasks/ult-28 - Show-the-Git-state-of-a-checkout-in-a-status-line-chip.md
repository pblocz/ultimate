---
id: ULT-28
title: Show the Git state of a checkout in a status-line chip
status: To Do
assignee: []
created_date: '2026-12-06T12:42:10Z'
updated_date: '2026-12-06T16:03:19Z'
labels:
  - ui
  - git
milestone: m-3
dependencies: []
priority: medium
ordinal: 28000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "it would be good to have a automated fetch and show how many pull requests have diverged". They mean an automated fetch in the background and a chip that shows how far the checkout is from its upstream branch, the way editors show "3 commits ahead, 5 behind", not a count of open pull requests. No such task existed; ULT-7 covered branch targeting and ULT-11 added a status-line chip for model usage. Grounding: a fetch changes the user's checkout, so it must run in the repository of the conversation's cwd, on the server, not from the browser, and a checkout may have no upstream at all. The count needs no GitHub API or token: the fetch updates the remote-tracking ref. The chip belongs in the status line beside the existing items, with the phone overflow.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
## Why

The user's words: "it would be good to have a automated fetch and show how many pull requests have diverged". Then, in the refinement branch: "the chip should be on the global bar, and it should be a global tracking of the git repo. Also, I would just do a settings for repos, so multiple repos can be tracked on the same project. Let's say for example a project has its modules, then you could in the settings set the path for each repo you want to track, aside from the source."

Success: one glance at the status bar says whether any repository of this project has commits to pull or to push, and the popover names which repository and by how many.

## Outcome

One chip on the global status bar sums how many commits every tracked repository is ahead of and behind its upstream branch, a background fetch at most every five minutes per repository keeps the counts current, and the project setting `trackedRepos` adds repositories to the project folder.

## Tracked set

The tracked set is the project folder, when `git rev-parse --show-toplevel` in `host.projectRoot` names a repository, plus every folder the `trackedRepos` setting names. A project folder that is not a Git repository is ignored. Nothing else is tracked.

## Size

One branch. One new extension folder, one line in `tsconfig.web.json`, one paragraph in `docs/settings.md`. No core file, no other extension, no dependency, no lockfile change. About 350 lines of code and 300 of test.

## Today

- A status-line item is a web contribution, `slots: { 'statusline.right': [{ component, order?, phone? }] }` (`web/src/sdk/registry.ts:94-96`, `:320-345`). On a phone only items marked `phone: true` stay on the line; the others go to the ⋯ popover (`web/src/app/primitives.tsx:51-105`, filter at `web/src/app/boundary.tsx:373-375`).
- The two chips the user named: `limits` shows one summary value and a popover with a section per subscription (`extensions/limits/web.tsx:179-233`); `cloud` shows a row per item, each row carrying its own button (`extensions/cloud/web.tsx:87-120`, `:256-280`).
- The browser reads server data with `useAction(ref, args, { every, on, onError })` (`web/src/sdk/hooks.ts:483-528`).
- Project settings are `<project>/.ultimate/settings.json`, read whole through `host.projectSettings()` (`server/project-setup.ts:115-136`); an untrusted project reads as `{}`. `docs/settings.md:89-113` documents `folders` the same way, and `resolveFolder` resolves a folder key relative to the project root, absolute, or `~/` (`@ultimate/lib/folders-settings.ts:15-16`).
- A `.ts` file that a `web.tsx` imports must be listed in `tsconfig.web.json` (`:27-31`, `:59`), because that project is composite.
- Git lives in extensions. The core holds one Git call only, which clones an extension package (`server/extension-packages.ts:143-145`); `shared/`, `lib/` and `web/` hold none. `extensions/source-git/git.ts:7-11` is the accepted pattern for a small private Git wrapper.
- Another extension may not import a Git helper from `update` at runtime (`lint/ultimate.ts:380-412`).
- `workspaces` counts ahead of the local target branch (`extensions/workspaces/workspaces.ts:1238-1250`); `source-git` reports branch, sha and dirty for the installed copy only (`extensions/source-git/server.ts:10-30`).

Measured for this spec in throwaway repositories under `/tmp` and in this installation; no checkout changed:

- This project's folder, `/workspace`, is a mount, so Git discovery stops there: it is no repository, and the chip ignores it.
- The source checkout `/repo/src` is a repository on `ulti-agent-main`, 17 commits ahead of `origin/ulti-agent-main`. This project's `folders` setting names it so branches can work there; the chip does not read `folders`.
- `git rev-parse --git-path FETCH_HEAD` gives the caller's own checkout, so the gate is per checkout.
- A fetch that brings one commit writes objects, moves the remote-tracking ref, and leaves the working tree clean. A fetch that fails for lack of a remote empties `FETCH_HEAD` and moves its mtime, so its mtime alone does not record success.
- `git fetch --dry-run origin` on the source checkout, already current, took 0.33 seconds. A branch that tracks nothing answers `fatal: no upstream configured`; a branch that tracks a local branch has `branch.<name>.remote` set to `.`.

## Non-goals

Do not:

1. Read the shown conversation's cwd, `pi.agent`, a workspace record or any other conversation state. The chip is global.
2. Put Git in the core. Do not change `server/`, `shared/`, `lib/` or `web/`, and do not add a Git helper to any of them.
3. Change any other extension: not `update`, `workspaces`, `source-git`, `project-git`, `status-line`, `limits` or `cloud`.
4. Write to a working tree, an index or a branch of any repository. The one write is `git fetch`.
5. Fetch when nobody looks, or faster than the gate per repository, a failed attempt included.
6. Add a package, a dependency or a lockfile change, or any setting beyond `trackedRepos`.
7. Count open pull requests, call the GitHub API or read a token.
8. Add a button per repository. **Fetch now** is the only button in this task; pull, push and a per-repository sync belong to ULT-29.
9. Show a count for a branch that tracks nothing, a detached HEAD, or a folder that is not a repository.
10. Edit a project's `.ultimate/settings.json`.

## Decisions

1. (user) **The chip is global.** It sums the tracked set and reads nothing about the shown conversation. It sits in the global status bar, never in the conversation's composer line.
2. (user) **The tracked set is the project folder plus the folders the setting names.** The project folder counts when `git rev-parse --show-toplevel` in `host.projectRoot` names a repository; otherwise it is ignored, with no message.
3. (call) **A new extension, `extensions/upstream`.** None of the four Git extensions owns this job. `source-git` (50 lines, no web facet) answers one question about the installed copy and feeds `system.code`. `project-git` is infrastructure with no web facet: bash hooks, a worktree identity module and the `ultimate-project-git-support` package. `update` has the chip and the fetch gate, but its contract is the clone it runs from, and its state drives installs and restarts (`installOwed`, `loadable`, `restartOnStaleLoad` in `extensions/update/server.ts:58-187`, and `needsRestart` in `lib/layers.ts:14`), a clone-wide lock and a summary model; foreign repository paths in that state would enter the logic that decides a restart, and its rule that a preview never touches the clone would need an exception. `workspaces` owns per-conversation checkouts and the lander (2642 lines in `workspaces.ts` and `lander.ts`), and a tracked repository is not a checkout record. A new folder keeps one job in one place, disables cleanly, and keeps Git out of the core, which is the repository's rule.
4. (call) **The extension runs Git itself, through its own small wrapper.** `git.ts` in the extension wraps `exec` with a 30 second timeout and `GIT_TERMINAL_PROMPT=0`, as `extensions/source-git/git.ts:7-11` does for its one call. No Git helper is added to `lib/`, and `update` is not changed: `update`'s `fetchOrigin` carries a GitHub transport fallback for the app clone, and that stays there. A user's folder gets a plain fetch.
5. (call) **`trackedRepos` adds folders, as a key of its own.** It is `<project>/.ultimate/settings.json` `"trackedRepos": ["src", "modules/api", "~/notes/x"]`, and it does not read or reuse `folders`. Each entry is a folder, relative to the project root, absolute or `~/`, resolved with `resolveFolder`. An entry names the repository that holds it, so a subfolder works. Entries that resolve to one repository collapse to one row. An entry that does not exist or is not a repository is a row that says `not a Git repository` and adds no count. A `trackedRepos` that is not an array of strings reports one notice through `host.notice` and adds nothing; it never throws.
6. (call) **The setting is read on each `state` call,** through `host.projectSettings()`, so a change applies within 30 seconds with no reload.
7. (call) **The reading is refs only, six calls per repository, and never scans a working tree:** `rev-parse --show-toplevel`, `symbolic-ref -q --short HEAD`, `rev-parse --abbrev-ref --symbolic-full-name @{upstream}`, `rev-list --left-right --count HEAD...@{upstream}`, `config --get branch.<branch>.remote`, and `rev-parse --git-path FETCH_HEAD`. No `git status`: a worktree scan costs seconds on a large repository, and this chip shows no dirty state. Nothing is cached: the counts are read fresh, and the remote side is as old as the last fetch by any tool, `update` included.
8. (call) **The fetch is `git fetch --quiet <remote>`, where `<remote>` is the upstream's remote.** Never `origin` by name. It runs with a 60 second timeout, bypassing `ctx.exec`, whose cap is 30 seconds (`server/actions.ts:22-32`), and it writes only inside the git directory.
9. (call) **The gate is five minutes per repository, from the later of FETCH_HEAD's mtime and this process's last attempt,** because a failed fetch empties FETCH_HEAD and moves its mtime. The attempt record lives per repository in a `host.resource` and holds its time, its reason and its running promise. One fetch runs per repository at a time, and a second caller joins the promise. A fetch that loses a race with `update`'s fetch of the same clone is that failure: it shows on the row and retries after the gate.
10. (call) **`state` never waits for a fetch; `fetch` forces every repository.** `state` reads, starts each due fetch detached and answers, so the next poll shows the new counts. `fetch` skips the gate for every tracked repository, joins a fetch already running, and answers with the new state. Neither passes `ctx.signal` to git, so a closed page cannot abort a fetch that the next page joins.
11. (call) **A failure is remembered, not noticed.** The reason shows on that repository's row, the action never throws and no notice appears. A row shows `fetched <ago>` only when FETCH_HEAD is not empty; after a failure it shows the reason and no age. A remembered failure is dropped when FETCH_HEAD is not empty and newer than the attempt, because another tool fetched after it.
12. (call) **A row without a count says why:** `not a Git repository`, `detached`, `no upstream`, or `tracks the local branch <name>`.
13. (call) **The chip label sums the counted repositories.** All zero: `in sync`. Ahead only: `N ahead`. Behind only: `N behind`. Both: `N ahead · M behind`. At least one tracked entry but nothing countable: `no upstream`. No tracked entry, which is this installation until `trackedRepos` names one, the chip renders nothing. No glyph, because `↑` and `↓` already mean input and output tokens on the same bar (`extensions/status-line/web.tsx:145-148`).
14. (call) **The tone is fixed.** `behind > 0` uses `text-brand`; every other label uses `text-muted-foreground/70` (`extensions/update/web.tsx:452-462`). A remembered failure uses `text-warning`, and it wins over the brand tone.
15. (user) **The popover is the shape of the two chips the user named.** The trigger shows the summary and carries a `title` with a one-line summary for a mouse-over; a click opens the popover, as `limits` does. The popover is `w-80 max-w-[calc(100vw-2rem)] divide-y divide-border/70 p-0 font-mono text-[11px]`, and the body is its own `Details` component so a test renders it without a portal. One row per repository, laid out as `cloud` lays out `BackupRow`: the name and the shortened path on the left, the counts and the age or reason, and free space at the right where ULT-29 adds the sync button. Then one **Fetch now** button for every repository.
16. (call) **The counts arrive by an action the chip polls every 30 seconds** (`useAction(StateAction, null, { every: 30_000, onError: () => {} })`, declared with `pollActions = ['state']`, `server/extensions.ts:693`), not by a document. A document would need a server tick that fetches while nobody looks, because an extension cannot see open pages (`pages()` stays inside `extensions/web/routes.ts:286`). An action that the open pages poll fetches only while someone watches, as an editor does, and each read costs tens of milliseconds per repository.
17. (call) **The item is `statusline.right` with `order: -1`, without `phone`,** so a phone keeps it in the ⋯ popover, which is the phone overflow this task asks for. The extension keeps no document; `FETCH_HEAD` and the attempt record are its only memory.

## Files

New, all inside the extension:

- `extensions/upstream/refs.ts`, `settings.ts`, `state.ts`, `label.ts`, `git.ts`, `server.ts`, `web.tsx`, `README.md`
- `extensions/upstream/test/label.test.ts`, `settings.test.ts`, `state.test.ts`, `web/chip.test.ts`, `e2e/upstream.test.ts`

Changed:

- `tsconfig.web.json`: one line in `include`, `"extensions/upstream/label.ts",` next to `extensions/update/item.ts` (`:59`).
- `docs/settings.md`: one paragraph and one example for `trackedRepos`, beside `folders` (`:89-113`).

Must not touch: `web/`, `server/`, `shared/`, `lib/`, `bin/`, `patches/`, `pnpm-lock.yaml`, `package.json`, `AGENTS.md`, any project's `.ultimate/settings.json`, and every other folder under `extensions/`. Tests make their repositories in the operating system's temporary folder and never run Git in a checkout of this machine.

## Boundary

```mermaid
flowchart LR
  subgraph browser["browser: extensions/upstream/web.tsx"]
    chip["chip: 20 ahead · 3 behind"]
    pop["Details: a row per repository, Fetch now"]
  end
  subgraph server["server: extensions/upstream, server/settings/state/label/git.ts"]
    setting["the project folder + trackedRepos"]
    state["state action: reads every repository, starts due fetches"]
    fetch["fetch action: forces every repository"]
    gate["gate per repository: 5 min, one fetch at a time"]
  end
  repos["git in each tracked repository"]
  remote[("each upstream's remote")]

  setting --> state
  chip -- "poll every 30 s" --> state
  pop -- "Fetch now" --> fetch
  state --> repos
  state --> gate
  fetch --> gate
  gate -- "git fetch --quiet remote" --> repos
  repos <--> remote
  state -. "UpstreamState" .-> chip
```

## Acceptance criteria

1. The chip shows `in sync`, `N ahead`, `N behind`, `N ahead · M behind` or `no upstream`, and nothing when no repository is tracked. **Check:** `pnpm test extensions/upstream/test/label.test.ts` covers every case of `label.ts`.
2. The tracked set is the project folder when it is inside a repository, plus every `trackedRepos` entry resolved and deduplicated by repository root, and a project folder outside Git is ignored. **Check:** `pnpm test extensions/upstream/test/settings.test.ts` covers the project folder inside a repository, the project folder outside Git, a relative entry, an absolute entry, a `~/` entry, a subfolder of a repository, two entries in one repository, a folder that is not a repository, and a setting that is not an array of strings with its one notice.
3. The reading names the repository root, the branch, the upstream, both counts and the FETCH_HEAD path, and runs no `git status`. **Check:** `pnpm test extensions/upstream/test/state.test.ts` with a stub `git` asserts the six commands and the state for a tracked branch, no upstream, a local upstream, a detached HEAD and a folder outside Git.
4. A fetch starts only when a repository's gate is older than five minutes, and one fetch runs per repository at a time. **Check:** the same test sets FETCH_HEAD's mtime and an attempt record, then asserts no `fetch` for a fresh gate, one for an old gate, one for two reads that start together, and none within five minutes of a failed attempt.
5. Fetch now forces a fetch of every tracked repository even with a fresh gate. **Check:** the same test calls `fetch` with five seconds on the gate and asserts one `git fetch` call per countable repository.
6. The fetch updates the counts of a real repository against its real remote. **Check:** `pnpm test:e2e extensions/upstream/` builds two bare origins and their clones in a temporary folder, and drives the two actions through a stub host whose `projectSettings()` returns `{"trackedRepos": [...]}` with those clones and whose `ultimateRoot` is a temporary folder that is no repository; it pushes a commit to one clone and asserts the sums before and after the fetch.
7. `state` answers from the refs and leaves the fetch running, and `fetch` answers after it. **Check:** the e2e test calls `state` once and gets the count from before the fetch, then calls `fetch` and gets the count after it.
8. The popover lists one row per repository with its name, path, branch, upstream, counts and age or reason, and the one button. **Check:** `pnpm test extensions/upstream/test/web/chip.test.ts` renders `Details` and the chip's trigger with `renderToStaticMarkup` and a mocked `@/sdk`, as `extensions/onboarding/test/web/onboarding-statusline.test.ts` does.
9. The item sits in `statusline.right` with `order: -1` and no `phone`, so a phone lists it in the ⋯ popover. **Check:** the same web test asserts the contribution, and a screenshot at 390 px width shows the item inside the popover, by the `verify-ui` skill.
10. A failed fetch shows its reason on that repository's row, hides the age, keeps the last counts and raises no notice. **Check:** `state.test.ts` with a failing stub asserts the reason, the absent age, the counts and a resolved promise.
11. No Git enters the core: `git diff --name-only -- server shared lib web` prints nothing for this branch. **Check:** the command itself, run on the branch before the commit.
12. `pnpm check` passes: format, lint with the import boundaries, types, and `pnpm deps`.
13. `docs/settings.md` documents `trackedRepos` beside `folders`, and `extensions/upstream/README.md` states what the chip sums, the tracked set, the five minute gate, the one write it makes, and the rows without a count.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Decision: "diverged" means commits ahead and behind the upstream branch, as editors show them ("3 commits ahead, 5 behind"), not a count of open pull requests. No GitHub API or token is needed for the count: it comes from the fetch's remote-tracking ref. An open pull request count is out of scope for ULT-28.

Direction change from the user, 2026-12-06, in the refinement branch #19323: "Why would this be per conversation? The chip should be on the global bar, and it should be a global tracking of the git repo. Also, I would just do a settings for repos, so multiple repos can be tracked on the same project."

The chip is therefore global. It tracks a set of repositories, not the shown conversation's checkout. A project setting `trackedRepos` adds repositories; the project's repository and the application's clone are tracked by default. This supersedes the description's line that the fetch runs in the repository of the conversation's cwd. The fetch still runs on the server, never in the browser.

The settled meaning of "diverged" stays: commits ahead of and behind the upstream branch. The open pull request count stays out of scope.

Correction, 2026-12-06, from #19323 after the standing agent read the plan against the last answer: the defaults are not two. One repository is tracked without a setting, the project's own, which is the repository that holds the project root. The installed copy at `host.ultimateRoot` (`/opt/ultimate` here) is neither tracked nor read: Git cannot read a repository there, and the source checkout is `/repo/src`.

Consequence for this installation: `/workspace` sits on a mount with no repository of its own, so the chip renders nothing here until `/repo/src` is added to `trackedRepos`.

The earlier notes paragraph that names "the project's repository and the application's clone ... by default" is superseded by this one. The paragraphs that the chip is global and that "diverged" means commits ahead of and behind the upstream branch stand.
<!-- SECTION:NOTES:END -->
