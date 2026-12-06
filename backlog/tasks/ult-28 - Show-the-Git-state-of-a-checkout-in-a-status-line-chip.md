---
id: ULT-28
title: Show the Git state of a checkout in a status-line chip
status: To Do
assignee: []
created_date: '2026-12-06T12:42:10Z'
updated_date: '2026-12-06T15:16:11Z'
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
## Outcome

One chip on the global status bar sums how many commits every tracked repository is ahead of and behind its upstream branch, a background fetch at most every five minutes per repository keeps those counts current, and the project's `trackedRepos` setting adds repositories to the ones tracked by default.

## What exists today

- A status-line item is a web contribution, `slots: { 'statusline.right': [{ component, order?, phone? }] }` (`web/src/sdk/registry.ts:94-96`, `:320-345`). The closest item is `extensions/update/web.tsx:489`.
- On a phone only the items marked `phone: true` stay on the line. The others move into the ⋯ popover (`web/src/app/primitives.tsx:51-105`; the filter is `web/src/app/boundary.tsx:373-375`).
- The browser calls a server action with `useAction(ref, args, { every, on, onError })` (`web/src/sdk/hooks.ts:483-528`).
- Project settings are `<project>/.ultimate/settings.json`, read whole through `host.projectSettings()` (`server/project-setup.ts:115-136`); a project that is not trusted reads as `{}`. An extension validates its own key, and `settings.md:89-113` documents `folders` the same way.
- A setting names folders as keys relative to the project root, absolute, or `~/`. `resolveFolder` does that resolution and `isWithin` tests a path (`@ultimate/lib/folders-settings.ts:15-22`). Both are pure lib helpers an extension may import.
- A `.ts` file that a `web.tsx` imports must be listed in `tsconfig.web.json` (`:27-31`); the browser project is composite, so an unlisted file fails the type check. `extensions/update/item.ts` sits there for that reason (`tsconfig.web.json:59`).
- The fetch pattern lives in `update`, and another extension may not import it: a server facet reaches another extension only through its `api.ts` (`lint/ultimate.ts:380-412`). Those pieces stay there: `TICK` and `gitIn` (`extensions/update/server.ts:36-49`), `FETCH_EVERY` and the FETCH_HEAD gate (`extensions/update/clone.ts:13,27-51`).
- Two parts read Git for a checkout already, and neither is this task. `workspaces.info` counts ahead of the local target branch (`extensions/workspaces/workspaces.ts:1238-1250`). `source-git` reads branch, sha and dirty for the application's clone only (`extensions/source-git/server.ts:10-30`).
- ULT-29 adds pull and push to this chip, and it reuses this task's reading, its repository resolution and its fetch.

Facts measured for this spec in throwaway repositories under `/tmp`, and in this installation; no checkout changed:

- This project's root, `/workspace`, is not a Git repository: `git rev-parse --show-toplevel` exits 128 at the mount boundary.
- The application's clone, `/repo/src`, is one, on `ulti-agent-main` tracking `origin/ulti-agent-main`, 17 commits ahead and 0 behind.
- This installation's `/workspace/.ultimate/settings.json` already names `/repo/src` in `folders`.
- `FETCH_HEAD` belongs to one checkout: `git rev-parse --git-path FETCH_HEAD` gives `<repo>/.git/worktrees/<id>/FETCH_HEAD`.
- A fetch that brings one commit adds objects under `.git/objects/`, moves the remote-tracking ref and leaves the working tree clean. `# branch.ab` then reads `+0 -1`.
- A fetch that fails for lack of a remote leaves `FETCH_HEAD` at zero bytes with a fresh mtime. So its mtime alone is not a record of success.
- `git fetch --dry-run origin` on this clone, already current, took 0.33 seconds.
- A branch that tracks a local branch has `branch.<name>.remote` set to `.`; `git rev-parse --abbrev-ref --symbolic-full-name @{upstream}` answers `fatal: no upstream configured` for a branch that tracks nothing, and every worktree branch that `workspaces` makes tracks nothing.

## Non-goals

Do not:

1. Read the shown conversation's cwd, `pi.agent`, a workspace record or any other conversation state. The chip is global and shows the same repositories in every conversation.
2. Change `web/`, `server/`, `shared/` or `lib/`, or change or import `status-line`, `update`, `workspaces`, `project-git` or `source-git`. An extension reaches another only through its `api.ts` (`lint/ultimate.ts:380-412`), and this chip needs none.
3. Change the working tree, the index or a local branch of any repository. The one write is `git fetch`.
4. Fetch when nobody looks, or fetch faster than the five minute gate per repository, a failed attempt included.
5. Add a package, a dependency, a lockfile change, or any setting besides `trackedRepos`.
6. Count open pull requests, call the GitHub API or read a token.
7. Push, pull, merge, rebase or open a browser URL. ULT-29 adds pull and push.
8. Show a count for a repository whose branch tracks nothing, for a detached HEAD, or for a folder that is not a repository.
9. Edit a project's `.ultimate/settings.json`. The work documents the key; the person writing the project sets it.

## Decisions

1. **The chip is global.** It reports a set of repositories that the server resolves, and it reads nothing about the shown conversation. One chip, one popover, the same in every conversation.
2. **Two repositories are tracked by default.** First the project's repository, when `git rev-parse --show-toplevel` in `host.projectRoot` names one; in this installation it does not. Second the application's clone, `host.ultimateRoot`, when it is a Git checkout and holds a different repository; in this installation it is, 17 commits ahead of `origin/ulti-agent-main`. Both are what a person means by "the source", so the setting never has to name them.
3. **`trackedRepos` adds repositories.** `<project>/.ultimate/settings.json`: `"trackedRepos": ["src", "modules/api", "~/notes/x"]`. Each entry is a folder, relative to the project root, absolute, or `~/`, resolved with `resolveFolder` (`@ultimate/lib/folders-settings.ts:15-16`). An entry names the repository that holds it, so a subfolder works. Two entries with the same repository collapse to one row. An entry that is not a repository, or does not exist, is a row that says `not a Git repository` and contributes no count.
4. **An invalid setting reports once and adds nothing.** `trackedRepos` that is not an array of strings gives a notice through `host.notice` and tracks the two defaults only. No throw.
5. **The setting is read on each poll.** `host.projectSettings()` per `state` call, so a change applies within 30 seconds and needs no reload.
6. **The reading is per repository, refs only, and never scans a working tree.** For each repository: `rev-parse --show-toplevel`, `symbolic-ref -q --short HEAD`, `rev-parse --abbrev-ref --symbolic-full-name @{upstream}`, `rev-list --left-right --count HEAD...@{upstream}`, `config --get branch.<branch>.remote`, and `rev-parse --git-path FETCH_HEAD`. No `git status`: a worktree scan costs seconds on a large repository, and this chip shows no dirty state.
7. **The reading holds no lock and no cache.** Refs are local, so each call reads what the last fetch left. The remote side is as old as the last fetch of that repository by any tool, including the user's own and `update`'s.
8. **The fetch is `git fetch --quiet <remote>`, where `<remote>` is the upstream's remote.** Never `origin` by name. It has a 60 second timeout and `GIT_TERMINAL_PROMPT=0`, so a missing login fails instead of hanging. It bypasses `ctx.exec`, whose cap is 30 seconds, and it writes only inside the git directory.
9. **The gate is five minutes per repository, from the later of FETCH_HEAD's mtime and this process's last attempt.** FETCH_HEAD alone is not enough, because a failed fetch empties it with a fresh mtime. The attempt record lives per repository in a `host.resource` (`extensions/update/server.ts:294`), and it holds the time, the reason and the running promise. One fetch runs per repository at a time; a second caller joins the running promise.
10. **`state` never waits for a fetch, and `fetch` forces every repository.** `state` reads, starts each due fetch detached, and answers; the next poll shows the new counts. `fetch` skips the gate for every tracked repository, joins a fetch already running, and answers with the new state. Neither passes `ctx.signal` to git: a closed page must not abort a fetch that the next page joins.
11. **A failure is remembered, not noticed.** The reason stays on the attempt record and shows on that repository's row. The action never throws and raises no notice. A row shows `fetched <ago>` only when FETCH_HEAD is not empty; after a failure it shows the reason and no age. A remembered failure is dropped when FETCH_HEAD is not empty and newer than the attempt: another tool fetched after it. A fetch that loses a race with `update`'s fetch of the same clone lands here as that failure and retries after the gate.
12. **A repository with no count says why.** A detached HEAD, a branch that tracks nothing, a local-only upstream (`branch.<name>.remote` is `.`) and a folder that is not a repository each get a row with its reason. Only the last three appear; a detached HEAD row says `detached`.
13. **The chip label sums the counted repositories.** Let `ahead` and `behind` be the sums over the repositories that have an upstream. All zero: `in sync`. Ahead only: `N ahead`. Behind only: `N behind`. Both: `N ahead · M behind`. At least one tracked entry but nothing countable: `no upstream`. No tracked entry at all: the chip renders nothing. No glyph: `↑` and `↓` already mean input and output tokens on the same bar (`extensions/status-line/web.tsx:145-148`).
14. **The tone is fixed.** `behind > 0` uses `text-brand`; every other label uses `text-muted-foreground/70` (`extensions/update/web.tsx:452-462`). Any remembered failure uses `text-warning`.
15. **The popover lists one row per repository and one button.** The body is a `Details` component, so a test renders it without a portal. Heading `Upstream` with `section-label`. Each row: the name (`the project`, `the source`, or the setting's entry as written), the shortened path, `branch → upstream`, the counts in the label's words, and the reason, the age or the failure. Then **Fetch now**, which spins while any fetch runs. Nothing else.
16. **The browser polls `state` every 30 seconds,** with `useAction(StateAction, null, { every: 30_000, onError: () => {} })`, and the action is declared a poll (`export const pollActions = ['state']`, `server/extensions.ts:693`). The answer is global, so a conversation switch only repeats the same read.
17. **The item is `statusline.right` with `order: -1`, and without `phone`.** A phone therefore shows it in the ⋯ popover (`web/src/app/primitives.tsx:85-105`); that popover is the phone overflow this task asks for. The shell follows `extensions/update/web.tsx:468-472`.
18. **The extension keeps no document.** The only facts it keeps are the attempt records of this process and FETCH_HEAD, which Git writes.
19. **`update` and `workspaces` are untouched.** `update` keeps its clone-wide chip and its hourly fetch of the same clone; both read FETCH_HEAD, so whichever fetches first satisfies the other's gate. `workspaces` keeps its count ahead of the local target branch, a different meaning.

## Acceptance criteria

1. The chip shows `in sync`, `N ahead`, `N behind`, `N ahead · M behind` or `no upstream`, and nothing when no repository is tracked. **Check:** `pnpm test extensions/upstream/test/label.test.ts` covers every case of `label.ts`.
2. The tracked set is the project's repository when the project root is inside one, the application's clone when it is a different repository, and every `trackedRepos` entry resolved, deduplicated by repository root. **Check:** `pnpm test extensions/upstream/test/settings.test.ts` with a stub `git` and temporary folders covers a relative entry, an absolute entry, a `~/` entry, a subfolder of a repository, two entries in one repository, a folder that is not a repository, and an invalid setting with its notice.
3. The reading names the repository root, the branch, the upstream, both counts and the FETCH_HEAD path, and runs no `git status`. **Check:** `pnpm test extensions/upstream/test/state.test.ts` with a stub `git` asserts the six commands and the parsed state for a tracked branch, no upstream, a local upstream, a detached HEAD and a folder outside Git.
4. A fetch starts only when a repository's gate is older than 5 minutes, and one fetch runs per repository at a time. **Check:** the same `state.test.ts` sets FETCH_HEAD's mtime and a supplied attempt record, then asserts no `fetch` for a fresh gate, one for an old gate, one for two reads that start together, and none within 5 minutes of a failed attempt.
5. Fetch now forces a fetch of every tracked repository, even with a fresh gate. **Check:** the same test calls `fetch` with 5 seconds on the gate and asserts one `git fetch` call per countable repository.
6. The fetch updates the counts of a real repository against its real remote. **Check:** `pnpm test:e2e extensions/upstream/` builds two bare origins and their clones in a temporary folder, tracks both through `trackedRepos`, pushes a commit to one, and asserts the sums before and after the fetch.
7. `state` answers from the refs and leaves the fetch running, and `fetch` answers after it. **Check:** the e2e test calls `state` once and gets the count from before the fetch, then calls `fetch` and gets the count after it.
8. The popover lists one row per repository with its name, path, branch, upstream, counts and age or reason, and the button. **Check:** `pnpm test extensions/upstream/test/web/chip.test.ts` renders `Details` and the chip's trigger with `renderToStaticMarkup` and a mocked `@/sdk`, as `extensions/onboarding/test/web/onboarding-statusline.test.ts` does.
9. The item sits in `statusline.right` with `order: -1` and no `phone`, so a phone lists it in the ⋯ popover. **Check:** the same web test asserts the contribution, and a screenshot at 390 px width shows the item inside the popover (the `verify-ui` skill).
10. A failed fetch shows its reason on that repository's row, hides the age, keeps the last counts, and raises no notice. **Check:** `state.test.ts` with a failing stub asserts the reason, the absent age, the counts, and a resolved promise.
11. `pnpm check` passes: format, lint with the import boundaries, types, and `pnpm deps`.
12. `docs/settings.md` documents `trackedRepos` beside `folders`, and `extensions/upstream/README.md` states what the chip sums, the two defaults, the five minute gate, the one write it makes, and the cases that show no count.

## Files

New:

- `extensions/upstream/refs.ts`
- `extensions/upstream/settings.ts`
- `extensions/upstream/state.ts`
- `extensions/upstream/label.ts`
- `extensions/upstream/server.ts`
- `extensions/upstream/web.tsx`
- `extensions/upstream/README.md`
- `extensions/upstream/test/label.test.ts`
- `extensions/upstream/test/settings.test.ts`
- `extensions/upstream/test/state.test.ts`
- `extensions/upstream/test/web/chip.test.ts`
- `extensions/upstream/test/e2e/upstream.test.ts`

Changed:

- `tsconfig.web.json`, one line in `include`, `"extensions/upstream/label.ts",` next to `extensions/update/item.ts` (`:59`), so the browser project type-checks the file `web.tsx` imports.
- `docs/settings.md`, one paragraph and one example for `trackedRepos`, beside `folders` (`:89-113`).

Must not touch: `web/`, `server/`, `shared/`, `lib/`, `bin/`, `patches/`, `pnpm-lock.yaml`, `package.json`, `AGENTS.md`, any project's `.ultimate/settings.json`, and every other folder under `extensions/`. The tests make their repositories in the operating system's temporary folder, and they never run Git in a checkout of this machine.

## Boundaries

```mermaid
flowchart LR
  subgraph browser["browser: extensions/upstream/web.tsx"]
    chip["chip: 20 ahead · 3 behind"]
    pop["popover: one row per repository, Fetch now"]
  end
  subgraph server["server: extensions/upstream/server.ts, settings.ts, state.ts"]
    setting["trackedRepos + two defaults"]
    state["state action: reads every repository, starts due fetches, answers"]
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

## Size

One new extension: about 400 lines of code and 350 of test, one line in `tsconfig.web.json`, one paragraph in `docs/settings.md`. No core change, no other extension, no dependency. The work fits one branch and one commit, and a person approves or rejects it in two minutes.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Decision: "diverged" means commits ahead and behind the upstream branch, as editors show them ("3 commits ahead, 5 behind"), not a count of open pull requests. No GitHub API or token is needed for the count: it comes from the fetch's remote-tracking ref. An open pull request count is out of scope for ULT-28.

Direction change from the user, 2026-12-06, in the refinement branch #19323: "Why would this be per conversation? The chip should be on the global bar, and it should be a global tracking of the git repo. Also, I would just do a settings for repos, so multiple repos can be tracked on the same project."

The chip is therefore global. It tracks a set of repositories, not the shown conversation's checkout. A project setting `trackedRepos` adds repositories; the project's repository and the application's clone are tracked by default. This supersedes the description's line that the fetch runs in the repository of the conversation's cwd. The fetch still runs on the server, never in the browser.

The settled meaning of "diverged" stays: commits ahead of and behind the upstream branch. The open pull request count stays out of scope.
<!-- SECTION:NOTES:END -->
