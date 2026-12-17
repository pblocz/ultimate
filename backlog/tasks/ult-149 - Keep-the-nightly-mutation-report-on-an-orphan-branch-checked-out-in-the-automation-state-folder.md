---
id: ULT-149
title: >-
  Keep the nightly mutation report on an orphan branch checked out in the
  automation state folder
status: In progress
assignee: []
created_date: '2026-12-17T16:20:02Z'
updated_date: '2026-12-17T16:20:16Z'
labels: []
milestone: m-4
dependencies: []
ordinal: 182000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words, thread #275989 on 2026-12-17: "It seems that what we need to do is to commit and version that file in the repo so we can actually after each rank commit it and keep a track of this incremental rank."

The user's words, conversation #279047 on 2026-12-17: "Why the fuck would we just copy it somewhere? ... Why can't you have an orphan branch with just that file and a work tree and a checkout of that branch specifically?" and "The checkout should be on the automation state and ... use the same ... that way if for some reason I need to recreate the container the checkout will be there and ... if the automation fails or anything like that, then I can come back and see if there is anything salvageable there."

Run R16 on 2026-12-17 filled the disk. Stryker's save of the partial report was cut off mid-file, and `stryker-incremental.json` in the A5 state folder was the only copy. Three nights of incremental results were lost.

The unapproved commit c30f4ef2 in `/repo` implemented a different design: it copied the report between the state folder and an unmerged branch with git plumbing. This task replaces it.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `mutation-state` is an orphan branch that holds only `mutation/stryker-incremental.json`, checked out in the worktree `$AUTOMATION_STATE/worktree`; the source run worktree stays detached at `ulti-agent-main` and `/repo/src`'s checkout is unchanged. Check: a scratch git repository test calls `ensure_state_worktree` and shows a worktree with only `mutation/stryker-incremental.json`, an unborn branch before the first commit, and a clean source checkout.
- [ ] #2 At the start of a run, a valid uncommitted report left by a failed run is committed as a recovery and kept for the run; an invalid report is moved to `$AUTOMATION_STATE/stryker-incremental.invalid.json` and the branch head file is restored; a missing report is restored from the branch head. Check: a scratch git repository test of `prepare_state_report` covers the valid leftover, the invalid leftover, and the missing file.
- [ ] #3 At the end of a run, a valid report becomes one commit on `mutation-state` whose message names the `ulti-agent-main` commit the run checked out, an unchanged report makes no commit, and an invalid report is not committed. Check: a scratch git repository test of `store_report` covers a new commit, an unchanged report, and the valid check that rejects an invalid report.
- [ ] #4 The state worktree is created by the first run, reused by later runs, and kept after the script exits, so a container recreate keeps the checkout in the state folder. Check: two `ensure_state_worktree` calls on a scratch repository keep one worktree, and a 5-second run with a temporary state folder leaves `worktree/mutation/stryker-incremental.json` there.
- [ ] #5 The script stops before it creates a worktree or starts Stryker when free space is below `MIN_FREE_MB`. Check: run the script with a temporary state folder and `MIN_FREE_MB` above the free space; it exits 1, logs the free-space line, and leaves no run worktree.
- [ ] #6 `docs/nightly-mutation.md` describes the orphan branch, the state worktree path, the recovery of a failed run's report, and how to read the report. Check: read the changed sections of the document.
- [ ] #7 `bash -n` passes on `nightly.sh` and a 5-second run with a temporary automaton state folder exits 124, logs the start and stop lines, and makes no commit on `mutation-state`. Check: command output.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
## Approach

Replace the copy-and-plumbing design of commit `c30f4ef2` with a checked-out orphan branch:

1. `mutation-state` is an orphan branch of `/repo/src` that holds only `mutation/stryker-incremental.json`. It has no source tree and never lands on `ulti-agent-main`.
2. `ensure_state_worktree` creates the worktree `$AUTOMATION_STATE/worktree` on that branch with `git worktree add` and reuses it on later runs. On the first run it creates the orphan branch with `git worktree add --no-checkout --detach` and `git switch --orphan mutation-state`.
3. `prepare_state_report` handles the report left in the state worktree by the previous run: a valid uncommitted report becomes a recovery commit; an invalid report moves to `$AUTOMATION_STATE/stryker-incremental.invalid.json` and the branch head file is restored; a missing report is restored from the branch head.
4. Stryker runs in the detached `/tmp` worktree of `ulti-agent-main` with `--incrementalFile "$STATE_REPORT"`, which points at `mutation/stryker-incremental.json` in the state worktree.
5. `store_report` commits a valid report on `mutation-state` with `git add` and `git commit` in the state worktree. The commit message names the `ulti-agent-main` commit the run checked out. An invalid report is not committed.
6. The `MIN_FREE_MB` check (default 4096) stays, and the run worktree is still removed at the end.
7. `docs/nightly-mutation.md` describes the orphan branch, the state worktree, the recovery, and how to read the report.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approval record. The user and the agent settled the design in conversation #279047 on 2026-12-17:

- The report is versioned on an orphan branch `mutation-state` of `/repo/src` that holds only `mutation/stryker-incremental.json`.
- The branch is checked out in its own worktree in the automation state folder (`$AUTOMATION_STATE/worktree`), created by the first run and reused after that.
- Stryker runs in the detached `/tmp` worktree of `ulti-agent-main` with `--incrementalFile` pointing at the report in the state worktree.
- The script commits a valid report in the state worktree, and recovers or moves aside a report left by a failed run.
- The user said "Okay, make these changes." after the design playback. No separate refinement branch exists for this task; the agent implements it directly because the `branch` tool is not offered in conversation #279047.
<!-- SECTION:NOTES:END -->
