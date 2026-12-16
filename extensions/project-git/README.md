Git support for the user's repositories. It does not inspect Ultimate's own source; that is `source-git`.

## What it provides

- **Bash instrumentation.** It provides the `coding-tools.bash` point (`BashInstrumentation` in
  `extensions/coding-tools/api.ts`). For each `bash` call it adds process-local Git config hooks:
  - Commits made through `bash` get an `Ultimate-Conversation: <id>` trailer unless `commitTrailers` is `false`. Existing
    attribution stays when a commit is rebased, cherry-picked or amended. Commits outside the tool and the repository's
    hook files are not changed.
  - Each commit made through `bash` is recorded as the durable event `coding-tools.committed`: the conversation, the
    full sha, its parents, the repository, the linked worktree and branch, the subject, and `rewrittenFrom` for an
    amend or rebase. The `post-commit`, `post-applypatch`, `post-merge` and `post-rewrite` hooks append to a temp log
    unique to the call, and every hook ends in `|| true`. When the call ends, also after an error or a timeout, the
    instrumentation reads and removes the log and emits one event for each commit. A merge counts only when it made a
    merge commit. Commits made during a rebase have no `branch`, because HEAD is detached.
  - The events commit right after the call, not in the tool result's commit. A crash between the Git commit and that
    commit loses the event; the trailer stays.
  - An `interruptible` command that runs `git push`, `git commit` or `git merge` is refused, so a steer cannot cut it.
  - An instrumentation failure is logged and does not replace the Bash result.
- **Worktree identity** (`worktree-identity.ts`). The installation's startup module (`ultimate-startup.json`, see
  `docs/settings.md`) maps a registered linked worktree to its main checkout, so the worktree shares the main
  checkout's trust and saved presets. It requires the gitdir under `<common>/worktrees` and a matching backlink, and
  otherwise returns the directory itself.
- **Git state chip** (`web.tsx`, `label.tsx`, `settings.ts`, `state.ts`). One item on the status line says how far the
  tracked repositories are from their upstream branches, with a popover that names each repository. See
  [The Git state chip](#the-git-state-chip).
- **Git panel** (`panel.tsx`, `lanes.tsx`, `history.ts`). A `Git` tab in the right panel lists the commits of a tracked
  repository, on its branch or on its upstream, with the commits that only one side has marked. See
  [The Git panel](#the-git-panel).
- **Helper package** (`support/`, package `ultimate-project-git-support`): the `git` wrapper and the checkout, GitHub,
  backup identity, token weight and reset report helpers. Other extensions declare it in their `package.json`.

Commit attribution needs Git 2.54 or newer: older Git silently ignores config-based hooks. On an older Git, the two
hook test files (`test/e2e/commit-events.test.ts`, `test/e2e/commit-trailer.test.ts`) skip instead of failing; on 2.54 or
newer they run like every other test, and a failure is a failure.

## Switches

- `extensions.disable: ["project-git"]` turns off the Bash instrumentation, the Git state chip and the Git panel at
  runtime. A Bash call that started before the change keeps its own tracker until it ends.
- `commitTrailers: false` in the project settings or `~/.ultimate/settings.json` removes the `Ultimate-Conversation`
  trailer from commits made through `bash` and from the lander's merge commits. The project value overrides the user
  value, and the setting is on unless it is `false`. The `coding-tools.committed` commit events, the Git state chip
  and the Git panel stay on. The value is read on each `bash` call, so a change applies to the next call without a
  restart.
- Worktree identity follows `ultimate-startup.json`, not the disable switch. Remove the `projectIdentity` entry and
  restart to key projects by their own directory.
- The helper package is installed, not enabled. Its consumers work whether this facet is on or off.

Without the Bash provider, `bash` adds no Git hooks. Commits get no trailer or event from Ultimate. Without the startup
module, a linked worktree is a project of its own.

## The Git state chip

One item on the right of the status line says how far the tracked repositories are from their upstream branches, the
way an editor shows "3 commits ahead, 5 behind". It sums every repository that has a count: `in sync`, `N ahead`,
`N behind`, or `N ahead · M behind`. With no tracked repository the chip renders nothing. With tracked repositories
but no count, it says `no upstream`. A click opens one row per repository: its name, path, branch, upstream, counts,
and the age of its last fetch or the reason the last fetch failed. **Sync all** syncs every repository with a count, and
**Fetch now** fetches every repository at once.

It reads the counts from the Git refs of this project. It needs no GitHub API and no token, and it calls no pull
request count.

### The tracked set

The tracked set has two parts:

- the project folder, when a repository holds it. A project folder that is not in a Git repository is not tracked;
- every folder that the project setting `trackedRepos` names.

`trackedRepos` is an array of folders in the project settings file, `.ultimate/settings.json`. A folder is relative to
the project root, absolute, or starts with `~/`. A subfolder names the repository that holds it. Two entries that name
one repository make one row. A folder that no repository holds makes a row without a count. A value that is not an
array of strings reports one notice and tracks nothing.

```json
{ "trackedRepos": ["src", "modules/api", "~/notes/x"] }
```

The setting is read on each read of the chip, so a change applies within 30 seconds and needs no restart.

### The fetch

A fetch runs only while a page shows the chip. The pages read the state every 30 seconds, and a fetch runs at most
once per repository in five minutes. The gate counts from the later of two times: the time of the last fetch in that
repository, and the time of this process's last attempt. A failed attempt also waits five minutes, so a broken remote
is not retried on every read. One fetch runs per repository at a time, and a second reader waits for it.

A fetch runs `git fetch --quiet <remote>` for the remote that the upstream branch tracks. It writes inside the
Git directory only. It does not change the working tree, the index, or the branch. It does not run `git status`.

### Sync and merge

Each row with counts has a **Sync** button. Sync waits for a fetch in that repository. It cannot run while a
lander is landing into that repository.

**Sync all** syncs each row with a count, one after another, in the order of the tracked set. It stops at the first
pull that does not fast-forward, so the dialog it opens is about that repository; the rows after it stay unsynced
until the next click.

Sync runs `git pull --ff-only --quiet`. This permits a fast-forward but does not make a merge commit or rebase.
If the branch is ahead after the pull, Sync runs `git -c push.default=simple push --quiet`. A failed push shows
its Git error on the row.

If the pull fails, a dialog shows Git's error. **Not now** closes the dialog. **Start a branch** starts a
coordinator branch through `lineage`'s `startBranch` action, in a worktree of that repository, with the
merge prompt as its first input. The coordinator can merge the upstream there and ask the user about conflicts. When
no worktree can be made, the start refuses, leaves no branch behind, and the dialog shows its reason. A checkout whose
preparation fails after that is the branch's own error, which it retries on its next call.

The dialog starts that branch in the folder that isolates the tracked repository: the project root when it is a
folder of the same repository, else the tracked folder. A project root inside another repository, such as a
submodule, would otherwise isolate that one.

`sync` and `merge` are user-only actions. Both take `{ path }`, the root of a tracked repository. `merge` starts
nothing: it checks that the branch, the upstream and the tips are still those of the failed pull, and answers the
merge prompt, the branch title and the folder to start in, or why it cannot. The browser then calls
`startBranch {text, title, path, isolated: true}` with those values. The check and the start are two calls, so a refs
change between them is not caught, and nothing keeps a second merge of the same tips.

### Rows without a count

A row shows a count only for a branch that tracks a remote branch. The other rows say why: `not a Git repository`,
`detached`, `no upstream`, or `tracks the local branch <name>`.

A failed fetch shows its reason on its own row and hides the age. The counts stay as the last read found them, and no
notice appears. A fetch by another tool clears the reason when it succeeds after the failure.

## The Git panel

The right panel has a `Git` tab. It lists the commits of one tracked repository. A command, **Show Git history**, opens
it. A click on a row of the chip's popover opens it on that repository, on its Local side. The Sync button of the row
keeps its own click.

The panel has two sides:

- **Local** lists the newest commits of the checked-out branch, or of `HEAD` when it is detached.
- **Remote** lists the newest commits of the upstream branch.

Each side marks the commits that only it has. A violet dot is a commit that the upstream lacks: the work is not pushed
yet. An amber dot is a commit that the branch lacks: the work is not here yet. The line above the list says the ref of
the side, and the count of its own commits, as `3 ahead` or `2 behind`.

A row shows the subject, then the short hash, the date (`Dec 08`, in the browser's order of the day and the month,
with the year when the commit is not of this year), and then the author's name and email. The hash and the date come
before the author, so a narrow row cuts the email and not the date. The full date and time are in the row's title. The
first version is read-only: a click on a commit does nothing, and the panel opens no file and no diff.

### The drawing

An editor's commit graph shows a merge as a branch that leaves the list and comes back. The drawing does the same. Each
commit has a lane, the lane of the first child that waits for it. A merge opens one lane for each other parent, and a
lane that meets a commit which another lane already holds joins it there. The drawing fills the height of its row, so
the lanes of two rows meet and read as one continuous line. The lanes are green and blue, in turn. The panel draws at
most four lanes: a page with more folds its later lanes onto the fourth, so the rows keep their width.

### The page

A page holds 50 commits. **Load more** reads the next 50 in one read of the log, so a page has no gap and no repeated
commit. The panel keeps the list on screen while the next page arrives. The count is the number of commits the panel
asks for: the first read asks for 50, and each click of **Load more** adds 50.

### The read

The panel reads the log when it opens, when the repository or the side changes, and again every 30 seconds while it is
open. It reads nothing while it is closed, also on a phone, where the shell keeps the panel mounted after the first
open. The read runs `git log` and `git rev-list`. It runs no command that writes, fetches or checks out.

### The repository row

The row above the list names the repository and its path. When the tracked set holds more than one repository, a click
opens the list of them. With one repository it is a plain line that opens nothing.

### Empty states

The panel names the reason when it can list no commit:

- No repository is tracked. The panel names `trackedRepos` and `.ultimate/settings.json`, where a folder is added; see
  [The tracked set](#the-tracked-set).
- The tracked folder is not a Git repository. The panel names the folder.
- The repository has no commit yet.

A branch that has no upstream, a detached `HEAD` and a branch that tracks a local branch keep their Local list. The
Local side lists the commits of the branch, or of `HEAD`, and marks none. The Remote side names the reason instead of
a list.
