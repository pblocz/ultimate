---
id: ULT-28
title: Show the Git state of a checkout in a status-line chip
status: Done
assignee: []
created_date: '2026-12-06T12:42:10Z'
updated_date: '2026-12-06T18:16:37Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The chip shows `in sync`, `N ahead`, `N behind`, `N ahead · M behind` or `no upstream`, and nothing when no repository is tracked. Check: `pnpm test extensions/project-git/test/label.test.ts` covers every case of `label.tsx`.
- [x] #2 The tracked set is the project folder when it is inside a repository, plus every `trackedRepos` entry resolved and deduplicated by repository root, and a project folder outside Git is ignored. Check: `pnpm test extensions/project-git/test/tracked.test.ts` covers the project folder inside a repository, the project folder outside Git, a relative entry, an absolute entry, a `~/` entry, a subfolder of a repository, two entries in one repository, a folder that is not a repository, and a setting that is not an array of strings with its one notice.
- [x] #3 The reading names the repository root, the branch, the upstream, both counts and the FETCH_HEAD path, and runs no `git status`. Check: `pnpm test extensions/project-git/test/state.test.ts` with a stub `git` asserts the six commands and the state for a tracked branch, no upstream, a local upstream, a detached HEAD and a folder outside Git.
- [x] #4 A fetch starts only when a repository's gate is older than five minutes, and one fetch runs per repository at a time. Check: `state.test.ts` sets FETCH_HEAD's mtime and an attempt record, then asserts no `fetch` for a fresh gate, one for an old gate, one for two reads that start together, and none within five minutes of a failed attempt.
- [x] #5 Fetch now forces a fetch of every tracked repository even with a fresh gate. Check: `state.test.ts` calls `fetch` with five seconds on the gate and asserts one `git fetch` call per countable repository.
- [x] #6 The fetch updates the counts of a real repository against its real remote. Check: `pnpm test:e2e extensions/project-git/test/e2e/chip.test.ts` builds two bare origins and their clones in a temporary folder, drives the two actions through a stub host whose `projectSettings()` returns the clones in `trackedRepos` and whose `projectRoot` is no repository, pushes a commit to one clone, and asserts the sums before and after the fetch.
- [x] #7 `state` answers from the refs and leaves the fetch running, and `fetch` answers after it. Check: the same e2e test calls `state` once and gets the count from before the fetch, then calls `fetch` and gets the count after it.
- [x] #8 The popover lists one row per repository with its name, path, branch, upstream, counts and age or reason, and the one button, and with nothing tracked it names `trackedRepos` and the project settings file. Check: `pnpm test extensions/project-git/test/web/chip.test.ts` renders `Details` and the chip's trigger with `renderToStaticMarkup` and a mocked `@/sdk`, as `extensions/onboarding/test/web/onboarding-statusline.test.ts` does.
- [x] #9 The item sits in `statusline.right` with `order: -1` and no `phone`, so a phone lists it in the ⋯ popover. Check: the same web test asserts the contribution, and a screenshot at 390 px width shows the item inside the popover, by the `verify-ui` skill.
- [x] #10 A failed fetch shows its reason on that repository's row, hides the age, keeps the last counts and raises no notice. Check: `state.test.ts` with a failing stub asserts the reason, the absent age, the counts and a resolved promise.
- [x] #11 Every change is inside `extensions/project-git`: `git diff --name-only` lists no other path. Check: the command itself, run on the branch before the commit.
- [x] #12 No Git enters the core: `git diff --name-only -- server shared lib web` prints nothing. Check: the command itself, run on the branch before the commit.
- [ ] #13 The commit trailers and commit events still work: the existing `test/e2e/commit-events.test.ts` and `test/e2e/commit-trailer.test.ts` pass. Check: `pnpm test:e2e extensions/project-git/`.
- [x] #14 `pnpm check` passes: format, lint with the import boundaries, types, and `pnpm deps`.
- [x] #15 `extensions/project-git/README.md` states what the chip sums, the tracked set and `trackedRepos`, the five minute gate, the one write it makes, and the rows without a count. Check: the README section exists and names each of those.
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

The user's words: "it would be good to have a automated fetch and show how many pull requests have diverged". Then, in the refinement branch: "the chip should be on the global bar, and it should be a global tracking of the git repo. Also, I would just do a settings for repos, so multiple repos can be tracked on the same project. Let's say for example a project has its modules, then you could in the settings set the path for each repo you want to track, aside from the source."

Success: one glance at the status bar says whether any repository of this project has commits to pull or to push, and the popover names which repository and by how many.

## Outcome

One chip on the global status bar sums how many commits every tracked repository is ahead of and behind its upstream branch, a background fetch at most every five minutes per repository keeps the counts current, and the project setting `trackedRepos` adds repositories to the project folder.

## Tracked set

The tracked set is the project folder, when `git rev-parse --show-toplevel` in `host.projectRoot` names a repository, plus every folder the `trackedRepos` setting names. A project folder that is not a Git repository is ignored. Nothing else is tracked.

## Home

`extensions/project-git`, the extension that already says "Git support for the user's repositories" (`extensions/project-git/README.md:1`). Its facet runs Git through the same wrapper this work needs (`extensions/project-git/bash.ts:10` imports `./support/run.ts`), so the chip adds no wrapper, no dependency and no manifest, and Git stays out of the core.

## Size

One branch, and every change is inside `extensions/project-git`: five new files, three new test files, and two small edits (`server.ts`, `support/run.ts`), plus a README section. No root file, no core file, no other extension, no dependency, no lockfile. About 350 lines of code and 300 of test.

## Today

- `extensions/project-git/server.ts` is 9 lines: it implements `BashInstrumentation` and returns the facet. `bash.ts` adds commit trailers and commit events. `worktree-identity.ts` maps a linked worktree to its main checkout. `support/` is the `ultimate-project-git-support` package other extensions import.
- A status-line item is a web contribution, `slots: { 'statusline.right': [{ component, order?, phone? }] }` (`web/src/sdk/registry.ts:94-96`, `:320-345`). On a phone only items marked `phone: true` stay on the line; the others go to the ⋯ popover (`web/src/app/primitives.tsx:51-105`, filter at `web/src/app/boundary.tsx:373-375`). `project-git` has no web facet yet, so `web.tsx` is new.
- The two chips the user named: `limits` shows one summary value and a popover with a section per subscription (`extensions/limits/web.tsx:179-233`); `cloud` shows a row per item, each row carrying its own button (`extensions/cloud/web.tsx:87-120`, `:256-280`).
- The browser reads server data with `useAction(ref, args, { every, on, onError })` (`web/src/sdk/hooks.ts:483-528`).
- Project settings are `<project>/.ultimate/settings.json`, read whole through `host.projectSettings()` (`server/project-setup.ts:115-136`); an untrusted project reads as `{}`. `resolveFolder` resolves a folder key relative to the project root, absolute, or `~/` (`@ultimate/lib/folders-settings.ts:15-16`).
- Two type-check projects. `tsconfig.json` covers the server side and includes `extensions/**/*.ts` only. `tsconfig.web.json` covers the browser side and includes `extensions/**/*.tsx` (`:30`) plus 57 named `.ts` files. So a browser-only helper named `.tsx` needs no root file change.
- The git wrapper is `extensions/project-git/support/run.ts:3-11`: `git(cwd | GitOptions, ...args)` with a 30 second default timeout and a 1 MiB buffer.
- Git lives in extensions. The core holds one Git call only, which clones an extension package (`server/extension-packages.ts:143-145`); `shared/`, `lib/` and `web/` hold none.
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
2. Change any file outside `extensions/project-git`. No root config, no `docs/`, no core, no other extension. A `.tsx` helper is picked up by the browser project's glob, so `tsconfig.web.json` is not edited, and `docs/settings.md` is not edited.
3. Put Git in the core. Do not change `server/`, `shared/`, `lib/` or `web/`.
4. Change `status-line`, `update`, `workspaces`, `source-git`, `limits` or `cloud`. Inside `project-git` the bash instrumentation and the worktree identity do not change.
5. Write to a working tree, an index or a branch of any repository. The one write is `git fetch`.
6. Fetch when nobody looks, or faster than the gate per repository, a failed attempt included.
7. Add a package, a dependency or a lockfile change, or any setting beyond `trackedRepos`.
8. Count open pull requests, call the GitHub API or read a token.
9. Add a button per repository. **Fetch now** is the only button in this task; pull, push and a per-repository sync belong to ULT-29.
10. Show a count for a branch that tracks nothing, a detached HEAD, or a folder that is not a repository.

## Decisions

1. (user) **The chip is global.** It sums the tracked set and reads nothing about the shown conversation. It sits in the global status bar, never in the conversation's composer line.
2. (user) **The tracked set is the project folder plus the folders the setting names.** The project folder counts when `git rev-parse --show-toplevel` in `host.projectRoot` names a repository; otherwise it is ignored, with no message.
3. (call) **The work lives in `extensions/project-git`, not in a new folder.** That extension's subject is already Git support for the user's repositories, its facet already runs Git through `support/run.ts`, and adding the chip there needs no manifest, no dependency and no copy of the wrapper. A new folder would have needed its own wrapper, or a helper in `lib/`, which the core rule forbids. `update` was the other candidate and is wrong: its subject is the app clone, and its state drives installs and restarts. `workspaces` is wrong too: its subject is conversation checkouts and the lander.
4. (user) **The extension is plug and play: every change stays inside its folder.** A browser-only helper is named `.tsx`, so `tsconfig.web.json` is untouched. The setting is documented in `extensions/project-git/README.md`, and the popover names the setting in its empty state, so `docs/settings.md` is untouched. Deleting the folder removes the whole feature.
5. (call) **One switch for Git features.** `extensions.disable: ["project-git"]` turns off the chip with the commit trailers, which is intended: a person who turns off the project's Git features loses both.
6. (call) **The chip reuses `support/run.ts`.** `GitOptions` gains an optional `env`, which passes through to `exec`, so the fetch runs with `GIT_TERMINAL_PROMPT=0` and a 60 second timeout instead of the 30 second default. No other caller changes.
7. (call) **`trackedRepos` adds folders, as a key of its own.** It is `<project>/.ultimate/settings.json` `"trackedRepos": ["src", "modules/api", "~/notes/x"]`, and it does not read or reuse `folders`. Each entry is a folder, relative to the project root, absolute or `~/`, resolved with `resolveFolder`. An entry names the repository that holds it, so a subfolder works. Entries that resolve to one repository collapse to one row. An entry that does not exist or is not a repository is a row that says `not a Git repository` and adds no count. A `trackedRepos` that is not an array of strings reports one notice through `host.notice` and adds nothing; it never throws.
8. (call) **The setting is read on each `state` call,** through `host.projectSettings()`, so a change applies within 30 seconds with no reload.
9. (call) **The reading is refs only, six calls per repository, and never scans a working tree:** `rev-parse --show-toplevel`, `symbolic-ref -q --short HEAD`, `rev-parse --abbrev-ref --symbolic-full-name @{upstream}`, `rev-list --left-right --count HEAD...@{upstream}`, `config --get branch.<branch>.remote`, and `rev-parse --git-path FETCH_HEAD`. No `git status`: a worktree scan costs seconds on a large repository, and this chip shows no dirty state. Nothing is cached: the counts are read fresh, and the remote side is as old as the last fetch by any tool, `update` included.
10. (call) **The fetch is `git fetch --quiet <remote>`, where `<remote>` is the upstream's remote.** Never `origin` by name. It runs through `support/run.ts` with a 60 second timeout and `GIT_TERMINAL_PROMPT=0`, bypassing `ctx.exec`, whose cap is 30 seconds (`server/actions.ts:22-32`). It writes only inside the git directory. It carries no GitHub transport fallback; that one exists for the app clone in `update` and stays there.
11. (call) **The gate is five minutes per repository, from the later of FETCH_HEAD's mtime and this process's last attempt,** because a failed fetch empties FETCH_HEAD and moves its mtime. The attempt record lives per repository in a `host.resource` and holds its time, its reason and its running promise. One fetch runs per repository at a time, and a second caller joins the promise. A fetch that loses a race with `update`'s fetch of the same clone is that failure: it shows on the row and retries after the gate.
12. (call) **`state` never waits for a fetch; `fetch` forces every repository.** `state` reads, starts each due fetch detached and answers, so the next poll shows the new counts. `fetch` skips the gate for every tracked repository, joins a fetch already running, and answers with the new state. Neither passes `ctx.signal` to git, so a closed page cannot abort a fetch that the next page joins.
13. (call) **A failure is remembered, not noticed.** The reason shows on that repository's row, the action never throws and no notice appears. A row shows `fetched <ago>` only when FETCH_HEAD is not empty; after a failure it shows the reason and no age. A remembered failure is dropped when FETCH_HEAD is not empty and newer than the attempt, because another tool fetched after it.
14. (call) **A row without a count says why:** `not a Git repository`, `detached`, `no upstream`, or `tracks the local branch <name>`.
15. (call) **The chip label sums the counted repositories.** All zero: `in sync`. Ahead only: `N ahead`. Behind only: `N behind`. Both: `N ahead · M behind`. At least one tracked entry but nothing countable: `no upstream`. No tracked entry, which is this installation until `trackedRepos` names one: the chip renders nothing. No glyph, because `↑` and `↓` already mean input and output tokens on the same bar (`extensions/status-line/web.tsx:145-148`).
16. (call) **The tone is fixed.** `behind > 0` uses `text-brand`; every other label uses `text-muted-foreground/70` (`extensions/update/web.tsx:452-462`). A remembered failure uses `text-warning`, and it wins over the brand tone.
17. (user) **The popover is the shape of the two chips the user named.** The trigger shows the summary and carries a `title` with a one-line summary for a mouse-over; a click opens the popover, as `limits` does. The popover is `w-80 max-w-[calc(100vw-2rem)] divide-y divide-border/70 p-0 font-mono text-[11px]`, and the body is its own `Details` component so a test renders it without a portal. One row per repository, laid out as `cloud` lays out `BackupRow`: the name and the shortened path on the left, the counts and the age or reason, and free space at the right where ULT-29 adds the sync button. With nothing tracked, the body names `trackedRepos` and the project settings file. Then one **Fetch now** button for every repository.
18. (call) **The counts arrive by an action the chip polls every 30 seconds** (`useAction(StateAction, null, { every: 30_000, onError: () => {} })`, declared with `pollActions = ['state']`, `server/extensions.ts:693`), not by a document. A document would need a server tick that fetches while nobody looks, because an extension cannot see open pages (`pages()` stays inside `extensions/web/routes.ts:286`). An action that the open pages poll fetches only while someone watches, as an editor does, and each read costs tens of milliseconds per repository.
19. (call) **The item is `statusline.right` with `order: -1`, without `phone`,** so a phone keeps it in the ⋯ popover, which is the phone overflow this task asks for. The extension keeps no document; `FETCH_HEAD` and the attempt record are its only memory.

## Files

Every file below is inside `extensions/project-git`.

New:

- `refs.ts` (the state type and the two action refs, browser-safe)
- `settings.ts` (the tracked set from the project folder and `trackedRepos`)
- `state.ts` (the reading, the gate and the fetch)
- `label.tsx` (the chip label and tone, pure, so the browser project's `extensions/**/*.tsx` glob includes it)
- `web.tsx` (the facet: the chip and its `Details`)
- `test/tracked.test.ts`, `test/state.test.ts`, `test/web/chip.test.ts`, `test/e2e/chip.test.ts`

Changed:

- `server.ts`: also registers the two actions, `pollActions` and the `host.resource` that holds the attempt records.
- `support/run.ts`: `GitOptions` gains an optional `env` that passes through to `exec`.
- `README.md`: a section on the chip, the tracked set, the gate, the one write, and the rows without a count. This is where `trackedRepos` is documented.

Must not touch: any other file. `tsconfig.json` and `tsconfig.web.json`, `docs/`, `web/`, `server/`, `shared/`, `lib/`, `bin/`, `patches/`, `pnpm-lock.yaml`, `package.json`, `AGENTS.md`, any project's `.ultimate/settings.json`, and every other folder under `extensions/`. Inside `project-git`, `bash.ts` and `worktree-identity.ts` do not change. Tests make their repositories in the operating system's temporary folder and never run Git in a checkout of this machine.

## Boundary

```mermaid
flowchart LR
  subgraph browser["browser: extensions/project-git/web.tsx + label.tsx"]
    chip["chip: 20 ahead · 3 behind"]
    pop["Details: a row per repository, Fetch now"]
  end
  subgraph server["server: extensions/project-git, server/settings/state.ts"]
    hooks["bash.ts: commit trailers and commit events, unchanged"]
    setting["the project folder + trackedRepos"]
    state["state action: reads every repository, starts due fetches"]
    fetch["fetch action: forces every repository"]
    gate["gate per repository: 5 min, one fetch at a time"]
  end
  git["support/run.ts: git in each tracked repository"]
  remote[("each upstream's remote")]

  setting --> state
  chip -- "poll every 30 s" --> state
  pop -- "Fetch now" --> fetch
  state --> git
  state --> gate
  fetch --> gate
  gate --> git
  git <--> remote
  state -. "UpstreamState" .-> chip
```

## Acceptance criteria

1. The chip shows `in sync`, `N ahead`, `N behind`, `N ahead · M behind` or `no upstream`, and nothing when no repository is tracked. **Check:** `pnpm test extensions/project-git/test/label.test.ts` covers every case of `label.tsx`.
2. The tracked set is the project folder when it is inside a repository, plus every `trackedRepos` entry resolved and deduplicated by repository root, and a project folder outside Git is ignored. **Check:** `pnpm test extensions/project-git/test/tracked.test.ts` covers the project folder inside a repository, the project folder outside Git, a relative entry, an absolute entry, a `~/` entry, a subfolder of a repository, two entries in one repository, a folder that is not a repository, and a setting that is not an array of strings with its one notice.
3. The reading names the repository root, the branch, the upstream, both counts and the FETCH_HEAD path, and runs no `git status`. **Check:** `pnpm test extensions/project-git/test/state.test.ts` with a stub `git` asserts the six commands and the state for a tracked branch, no upstream, a local upstream, a detached HEAD and a folder outside Git.
4. A fetch starts only when a repository's gate is older than five minutes, and one fetch runs per repository at a time. **Check:** the same test sets FETCH_HEAD's mtime and an attempt record, then asserts no `fetch` for a fresh gate, one for an old gate, one for two reads that start together, and none within five minutes of a failed attempt.
5. Fetch now forces a fetch of every tracked repository even with a fresh gate. **Check:** the same test calls `fetch` with five seconds on the gate and asserts one `git fetch` call per countable repository.
6. The fetch updates the counts of a real repository against its real remote. **Check:** `pnpm test:e2e extensions/project-git/test/e2e/chip.test.ts` builds two bare origins and their clones in a temporary folder, and drives the two actions through a stub host whose `projectSettings()` returns `{"trackedRepos": [...]}` with those clones and whose `projectRoot` is a temporary folder that is no repository; it pushes a commit to one clone and asserts the sums before and after the fetch.
7. `state` answers from the refs and leaves the fetch running, and `fetch` answers after it. **Check:** the same e2e test calls `state` once and gets the count from before the fetch, then calls `fetch` and gets the count after it.
8. The popover lists one row per repository with its name, path, branch, upstream, counts and age or reason, and the one button, and with nothing tracked it names `trackedRepos` and the project settings file. **Check:** `pnpm test extensions/project-git/test/web/chip.test.ts` renders `Details` and the chip's trigger with `renderToStaticMarkup` and a mocked `@/sdk`, as `extensions/onboarding/test/web/onboarding-statusline.test.ts` does.
9. The item sits in `statusline.right` with `order: -1` and no `phone`, so a phone lists it in the ⋯ popover. **Check:** the same web test asserts the contribution, and a screenshot at 390 px width shows the item inside the popover, by the `verify-ui` skill.
10. A failed fetch shows its reason on that repository's row, hides the age, keeps the last counts and raises no notice. **Check:** `state.test.ts` with a failing stub asserts the reason, the absent age, the counts and a resolved promise.
11. Every change is inside `extensions/project-git`: `git diff --name-only` lists no other path. **Check:** the command itself, run on the branch before the commit.
12. No Git enters the core: `git diff --name-only -- server shared lib web` prints nothing. **Check:** the command itself, run on the branch before the commit.
13. The commit trailers and commit events still work: the existing `test/e2e/commit-events.test.ts` and `test/e2e/commit-trailer.test.ts` pass. **Check:** `pnpm test:e2e extensions/project-git/`.
14. `pnpm check` passes: format, lint with the import boundaries, types, and `pnpm deps`.
15. `extensions/project-git/README.md` states what the chip sums, the tracked set and `trackedRepos`, the five minute gate, the one write it makes, and the rows without a count. **Check:** the README section exists and names each of those.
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

Approved by the user on 2026-12-06 in #19323.

Rejected: a new `extensions/upstream` folder: the user asked why not the extension that already handles Git, and `extensions/project-git` already owns Git for the user's repositories and already runs the wrapper the chip needs.
Rejected: the chip inside `update`: its subject is the application clone, and its state drives installs and restarts.
Rejected: the chip inside `workspaces`: its subject is conversation checkouts and the lander.
Rejected: a chip per shown conversation: the user requires one global bar over the project folder and the configured folders.
Rejected: a Git helper in `lib/`: the core holds no feature Git, and the only Git there clones an extension package.
Rejected: editing `tsconfig.web.json` and `docs/settings.md`: the extension is plug and play, so every change stays in its folder and the README documents the setting.

Landed manually on `ulti-agent-main` as `0ee0450c` (fast-forward from branch `ult-28-git-chip`, which is based on `9e3612a2`). The lander was not used: this branch had no workspace, because the project folder `/workspace` is not a Git repository and the branch started without a path.

Verified on the landed checkout `/repo/src`:

- `npx vp test extensions/project-git/`: 4 files, 32 tests pass (`test/state.test.ts` 6, `test/tracked.test.ts` 10, `test/web/label.test.ts` 6, `test/web/chip.test.ts` 10). Covers criteria 1, 2, 3, 4, 5, 8, 9 (contribution), 10.
- `npx vp run test:e2e extensions/project-git/test/e2e/chip.test.ts`: passes against two real clones of a real origin. Covers criteria 6 and 7.
- `npx vp check`: format, lint, types, `pnpm deps` (68 extensions, 154 edges, no cycles) and 40 Pi couplings pass. Covers criterion 14.
- `git show --name-only 0ee0450c` lists only `extensions/project-git/` paths, and `git show --name-only 0ee0450c -- server shared lib web` prints nothing. Covers criteria 11 and 12.
- A preview of the checkout at 1280 px and 390 px shows the chip first on the right of the status line, the item inside the phone's ⋯ popover, and the popover rows with `Fetch now` updating the age. Covers criterion 9's screenshot.
- `extensions/project-git/README.md` has "The Git state chip", the tracked set and `trackedRepos`, the five minute gate, the one write, and the rows without a count. Covers criterion 15.

Not proven here:

- Criterion 13 cannot pass in this container: `test/e2e/commit-events.test.ts` and `test/e2e/commit-trailer.test.ts` fail because this machine has Git 2.39.5 and the instrumentation needs 2.54. The same 15 tests fail at the base tip `3f195b8f` in a clean worktree, so the failures predate this change.
- One divergence from the plan: the label test is `extensions/project-git/test/web/label.test.ts`, not `extensions/project-git/test/label.test.ts`. The server type-check project refuses a `.ts` test that imports the browser project's `.tsx`, and every fix that stays inside the extension folder moves it under `test/web`.

The task stays `In progress`: the close is the user's decision.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
A status-line chip shows the Git state of the tracked repositories. It landed manually as `0ee0450c` on `ulti-agent-main`, fast-forwarded from branch `ult-28-git-chip`; the lander was not used, because this branch had no workspace. Nothing was pushed.

What it does, all inside `extensions/project-git`: the chip sums the commits the tracked repositories are ahead of and behind their upstream branches (`in sync`, `N ahead`, `N behind`, `N ahead · M behind`, `no upstream`, and nothing when nothing is tracked). A click shows one row per repository: name, path, branch, upstream, counts, and the age of its last fetch or the reason it failed, plus `Fetch now`. The tracked set is the project folder when a repository holds it, plus every folder the `trackedRepos` project setting names, resolved and deduplicated by repository root. A fetch runs only while a page shows the chip, at most once per repository in five minutes, one at a time, and it is the only write: `git fetch --quiet` on the upstream's remote, inside the Git directory. No GitHub API, no token, no `git status`, and no Git in the core.

Evidence, run on the landed checkout `/repo/src`:
- `npx vp test extensions/project-git/`: 4 files, 32 tests pass (`state` 6, `tracked` 10, `web/label` 6, `web/chip` 10).
- `npx vp run test:e2e extensions/project-git/test/e2e/chip.test.ts`: passes against two real clones of a real origin; `state` answers from the refs and `fetch` answers after it.
- `npx vp check`: format, lint, types, `pnpm deps` (68 extensions, 154 edges, no cycles) and 40 Pi couplings pass.
- `git show --name-only 0ee0450c` lists only `extensions/project-git/` paths, and the same command over `server shared lib web` prints nothing.
- A preview at 1280 px and 390 px: the chip comes first on the right of the status line, a phone lists it inside the ⋯ popover, and `Fetch now` updates the row's age. After the rebuild, the running host serves the extension's `state` action and answers `{ repos: [] }`, which is the untracked case.
- `extensions/project-git/README.md` states what the chip sums, the tracked set and `trackedRepos`, the five minute gate, the one write, and the rows without a count.

Criterion 13 stays unchecked. It cannot pass in this container: `test/e2e/commit-events.test.ts` and `test/e2e/commit-trailer.test.ts` fail because this machine has Git 2.39.5 and the Bash instrumentation needs 2.54. The same 15 tests fail at the base tip `3f195b8f` in a clean worktree, so the failures predate this change.

One divergence from the plan: the label test is `extensions/project-git/test/web/label.test.ts`, not `test/label.test.ts`. The server type-check project refuses a `.ts` test that imports the browser project's `.tsx`, and every fix that stays inside the extension folder moves that file under `test/web`.

Nothing is left open: `ult-28-git-chip` is merged and its checkout is removed. The pull, push and per-repository sync button belong to ULT-29, which the popover leaves room for.
<!-- SECTION:FINAL_SUMMARY:END -->
