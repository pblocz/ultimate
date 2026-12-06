---
id: ULT-28
title: Show the Git state of a checkout in a status-line chip
status: To Do
assignee: []
created_date: '2026-12-06T12:42:10Z'
updated_date: '2026-12-06T14:57:25Z'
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

The status line shows the shown conversation's checkout as the commits it is ahead of and behind its upstream branch, and a background fetch at most every five minutes keeps that count current.

## What exists today

- A status-line item is a web contribution, `slots: { 'statusline.right': [{ component, order?, phone? }] }` (`web/src/sdk/registry.ts:94-96`, `:320-345`). The closest item is `extensions/update/web.tsx:489`.
- On a phone only the items marked `phone: true` stay on the line. The others move into the ⋯ popover (`web/src/app/primitives.tsx:51-105`; the filter is `web/src/app/boundary.tsx:373-375`).
- The browser calls a server action with `useAction(ref, args, { every, on, onError })` (`web/src/sdk/hooks.ts:483-528`). The call acts on the shown conversation when no scope encloses it (`web/src/sdk/api.ts:152-156`). The status line has no scope.
- A server action runs a command in the calling conversation's cwd, else in the project root (`server/extensions.ts:701-707`). That `ctx.exec` caps the time at 30 seconds (`server/actions.ts:22-32`).
- A `.ts` file that a `web.tsx` imports must be listed in `tsconfig.web.json` (`:27-31`); the browser project is composite, so an unlisted file fails the type check. `extensions/update/item.ts` sits there for that reason (`tsconfig.web.json:59`).
- The fetch pattern lives in `update`, and another extension may not import it: a server facet reaches another extension only through its `api.ts` (`lint/ultimate.ts:380-412`). Those pieces stay there: `TICK` and `gitIn` (`extensions/update/server.ts:36-49`), `FETCH_EVERY` and the FETCH_HEAD gate (`extensions/update/clone.ts:13,27-51`), and the per-source serial gate (`extensions/workspaces/workspaces.ts:226-239`).
- Two parts read Git for a checkout already, and neither is this task. `workspaces.info` counts ahead of the local target branch (`extensions/workspaces/workspaces.ts:1238-1250`). `source-git` reads branch, sha and dirty for the installed application only (`extensions/source-git/server.ts:10-30`).
- ULT-29 adds pull and push to this chip, and it reuses this task's reading and its repository resolution.

Facts measured for this spec in throwaway repositories under `/tmp`; no checkout of this machine changed:

- `git status --porcelain=v2 --branch` prints `# branch.upstream` and `# branch.ab +a -b` only with an upstream. It exits 0 without either line.
- The branch of this worktree, `ultimate/2d418b-19323`, has no upstream: `git rev-parse --abbrev-ref --symbolic-full-name @{upstream}` answers `fatal: no upstream configured for branch …`. A checkout that `workspaces` makes has no upstream either.
- `FETCH_HEAD` belongs to one checkout: `git rev-parse --git-path FETCH_HEAD` gives `<repo>/.git/worktrees/<id>/FETCH_HEAD`.
- A fetch that brings one commit adds objects under `.git/objects/`, moves the remote-tracking ref and leaves the working tree clean. `# branch.ab` then reads `+0 -1`.
- A fetch that fails for lack of a remote leaves `FETCH_HEAD` at zero bytes with a fresh mtime. So its mtime is not a record of success.
- `git fetch --dry-run origin` on this clone, already current, took 0.33 seconds.
- Outside a repository, `git rev-parse --show-toplevel` exits 128. A branch that tracks a local branch has `branch.<name>.remote` set to `.`.

## Non-goals

Do not:

1. Change `web/`, `server/`, `shared/` or `lib/`.
2. Change or import `status-line`, `update`, `workspaces`, `project-git` or `source-git`. An extension reaches another only through its `api.ts` (`lint/ultimate.ts:380-412`), and this chip needs none.
3. Change the working tree, the index or a local branch. The one write is `git fetch`.
4. Fetch when nobody looks. No fetch starts without a reader of the shown conversation, and the gate holds a failed attempt for the same five minutes as a good one.
5. Add a setting, a package, a dependency or a lockfile change.
6. Count open pull requests, call the GitHub API or read a token.
7. Push, pull, merge, rebase or open a browser URL. ULT-29 adds pull and push.
8. Show a count for a fixed checkout, for a branch with no upstream, for a detached HEAD or for a folder outside Git.

## Decisions

1. **The checkout is the shown conversation's.** The action reads the cwd through `ctx.exec` (`server/extensions.ts:701-707`), so it reads no `pi.agent` document and no `workspaces` record. A fixed checkout would be wrong: the project root and the isolated worktrees are different repositories on different branches, and the composer line already names the shown conversation's cwd and branch (`extensions/status-line/web.tsx:51-88`).
2. **A new extension, `extensions/upstream`,** with two facets and no dependency: `refs.ts` (the state type and the two action refs), `state.ts` (the reading, the gate, the job map and the fetch, as plain functions that take `git` and the map), `label.ts` (the chip text and tone, pure), `server.ts` (the two actions and the `host.resource` that holds the map), `web.tsx` (the chip, its popover, and the popover body as its own `Details` component), and `README.md`.
3. **The reading uses refs only and never scans the working tree.** `state.ts` runs `rev-parse --show-toplevel`, `symbolic-ref -q --short HEAD`, `rev-parse --abbrev-ref --symbolic-full-name @{upstream}`, `rev-list --left-right --count HEAD...@{upstream}`, `config --get branch.<branch>.remote`, and `rev-parse --git-path FETCH_HEAD`. It runs no `git status`: a worktree scan costs seconds on a large repository, and this chip shows no dirty state.
4. **The reading holds no lock and no cache.** Refs are local, so each call reads what the last fetch left. The remote side is as old as the last fetch of that checkout by any tool, including the user's own.
5. **The fetch is `git fetch --quiet <remote>`, where `<remote>` is the upstream's remote.** Never `origin` by name. It has a 60 second timeout and `GIT_TERMINAL_PROMPT=0`, so a missing login fails instead of hanging. It bypasses `ctx.exec`, whose cap is 30 seconds, and it writes only inside the git directory.
6. **The gate is five minutes per checkout, from the later of FETCH_HEAD's mtime and this process's last attempt.** FETCH_HEAD alone is not enough: a failed fetch leaves it empty with a fresh mtime. The attempt record lives per repository root in a `host.resource` (`extensions/update/server.ts:294`), and it holds the time, the reason, and the running promise. One fetch runs per checkout at a time: a second caller joins the running promise.
7. **`state` never waits for a fetch, and `fetch` forces one.** `state` reads, starts a due fetch detached, and answers; the next poll shows the new count. `fetch` skips the age gate, joins a fetch already running for that checkout, and answers with the new state. Neither passes `ctx.signal` to git: a closed page must not abort a fetch that the next page joins.
8. **A failure is remembered, not noticed.** The reason stays on the attempt record and shows in the popover. The action never throws and raises no notice. The popover shows `fetched <ago>` only when FETCH_HEAD is not empty; after a failure it shows the reason and no age. A remembered failure is dropped when FETCH_HEAD is not empty and newer than the attempt: another tool fetched after it.
9. **No upstream means no fetch, and the label reads `no upstream`.** The popover gives the reason.
10. **A local upstream, where `branch.<name>.remote` is `.`, shows its counts and never fetches.** The popover says it tracks a local branch.
11. **A detached HEAD and a folder outside Git render nothing.** Any Git failure to name the repository counts as outside Git.
12. **The browser polls `state` every 30 seconds,** with `useAction(StateAction, null, { every: 30_000, onError: () => {} })`. The action is declared a poll: `export const pollActions = ['state']` (`server/extensions.ts:693`). The chip follows the shown conversation because `useAction` keys its read on that conversation (`web/src/sdk/hooks.ts:487-490`).
13. **The labels are fixed.** Up to date: `even`. Ahead only: `N ahead`. Behind only: `N behind`. Both: `N ahead · M behind`. No upstream: `no upstream`. No other word and no glyph, because `↑` and `↓` already mean input and output tokens on the same line (`extensions/status-line/web.tsx:145-148`).
14. **The tone is fixed.** `behind > 0` uses `text-brand`; every other count and `no upstream` uses `text-muted-foreground/70` (`extensions/update/web.tsx:452-462`). A remembered failure uses `text-warning`.
15. **The popover holds the details and one button.** The body is a `Details` component, so a test renders it without a portal. In order: the `Upstream` heading with `section-label`, the checkout path and branch, the upstream ref, the counts in the label's words, `fetched <ago>` or the failure in `text-error`, and **Fetch now**, which spins while a fetch runs. It shows no Fetch now without an upstream. The shell follows `extensions/update/web.tsx:468-472`.
16. **The item is `statusline.right` with `order: -1`, and without `phone`.** A phone therefore shows it in the ⋯ popover (`web/src/app/primitives.tsx:85-105`); that popover is the phone overflow this task asks for.
17. **The extension keeps no document.** The only facts it keeps are the attempt record of this process and FETCH_HEAD, which Git writes.
18. **`workspaces` keeps its own count.** It counts ahead of the local target branch, a different meaning. This chip counts against the upstream only, and no code moves between them.

## Acceptance criteria

1. The status line shows `N ahead`, `M behind`, `N ahead · M behind`, `even` or `no upstream` for the shown conversation, and nothing outside Git or on a detached HEAD. **Check:** `pnpm test extensions/upstream/test/label.test.ts` covers every case of `label.ts`.
2. The reading names the repository root, the branch, the upstream, both counts and the FETCH_HEAD path, and runs no `git status`. **Check:** `pnpm test extensions/upstream/test/state.test.ts`, with a stub `git`, asserts the six commands and the parsed state for a tracked branch, no upstream, a local upstream, a detached HEAD and a folder outside Git.
3. A fetch starts only when the checkout's gate is older than 5 minutes, and one fetch runs per checkout at a time. **Check:** the same `state.test.ts` sets FETCH_HEAD's mtime and a supplied attempt record, then asserts no `fetch` for a fresh gate, one `fetch` for an old gate, one `fetch` for two reads that start together, and no `fetch` for a read within 5 minutes of a failed attempt.
4. Fetch now forces a fetch even when the gate is fresh. **Check:** the same test calls `fetch` with 5 seconds on the gate and asserts one `git fetch` call.
5. The fetch updates the counts of a real repository against its real remote. **Check:** `pnpm test:e2e extensions/upstream/` builds a bare origin and a clone in a temporary folder, pushes a commit from a second clone, and asserts `behind: 0` before the fetch and `behind: 1` after it.
6. `state` answers from the refs and leaves the fetch running, and `fetch` answers after it. **Check:** the e2e test calls `state` once and gets the count from before the fetch, then calls `fetch` and gets the count after it.
7. The chip opens a popover with the path, the branch, the upstream, the counts, the age and **Fetch now**, and no Fetch now without an upstream. **Check:** `pnpm test extensions/upstream/test/web/chip.test.ts` renders `Details` and the chip's trigger with `renderToStaticMarkup` and a mocked `@/sdk`, as `extensions/onboarding/test/web/onboarding-statusline.test.ts` does.
8. The item sits in `statusline.right` with `order: -1` and no `phone`, so a phone lists it in the ⋯ popover. **Check:** the same web test asserts the contribution, and a screenshot at 390 px width shows the item inside the popover (the `verify-ui` skill).
9. A failed fetch shows its reason in the popover, hides the age, keeps the last count, and raises no notice. **Check:** `state.test.ts` with a failing stub asserts the reason, the absent age, the counts, and a resolved promise.
10. `pnpm check` passes: format, lint with the import boundaries, types, and `pnpm deps`.
11. `extensions/upstream/README.md` states what the chip shows, the 5 minute gate, the one write it makes, and the cases that show no count.

## Files

New:

- `extensions/upstream/refs.ts`
- `extensions/upstream/state.ts`
- `extensions/upstream/label.ts`
- `extensions/upstream/server.ts`
- `extensions/upstream/web.tsx`
- `extensions/upstream/README.md`
- `extensions/upstream/test/label.test.ts`
- `extensions/upstream/test/state.test.ts`
- `extensions/upstream/test/web/chip.test.ts`
- `extensions/upstream/test/e2e/upstream.test.ts`

Changed, one added line in the `include` list of `tsconfig.web.json` (`:27-70`):

- `tsconfig.web.json`, `"extensions/upstream/label.ts",` next to `extensions/update/item.ts` (`:59`), so the browser project type-checks the file `web.tsx` imports.

Must not touch: `web/`, `server/`, `shared/`, `lib/`, `bin/`, `patches/`, `pnpm-lock.yaml`, `package.json`, `docs/`, `AGENTS.md`, and every other folder under `extensions/`. The tests make their repositories in the operating system's temporary folder, and they never run Git in a checkout of this machine.

## Boundaries

```mermaid
flowchart LR
  subgraph browser["browser: extensions/upstream/web.tsx"]
    chip["chip: 2 ahead · 5 behind"]
    pop["popover: path, upstream, fetched 3m ago, Fetch now"]
  end
  subgraph server["server: extensions/upstream/server.ts + state.ts"]
    state["state action: reads the refs, starts a due fetch, answers"]
    fetch["fetch action: forces a fetch, then answers"]
    gate["gate: 5 min per checkout, one fetch at a time"]
  end
  git["git in the shown conversation's checkout"]
  remote[("the upstream's remote")]

  chip -- "poll every 30 s" --> state
  pop -- "Fetch now" --> fetch
  state --> git
  state --> gate
  fetch --> gate
  gate -- "git fetch --quiet remote" --> git
  git <--> remote
  state -. "UpstreamState" .-> chip
```

## Size

One new extension: about 320 lines of code and 320 lines of test, plus one line in `tsconfig.web.json`. No core change, no other extension, no dependency, no setting. The work fits one branch and one commit, and a person approves or rejects it in two minutes.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Decision: "diverged" means commits ahead and behind the upstream branch, as editors show them ("3 commits ahead, 5 behind"), not a count of open pull requests. No GitHub API or token is needed for the count: it comes from the fetch's remote-tracking ref. An open pull request count is out of scope for ULT-28.
<!-- SECTION:NOTES:END -->
