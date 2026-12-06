---
id: ULT-10
title: Commit ledger writes to the ledger's own checkout
status: Done
assignee:
  - '@ultimate'
created_date: '2026-12-05T20:28:01Z'
updated_date: '2026-12-06T02:07:24Z'
labels:
  - ledger
  - extension
milestone: m-0
dependencies: []
priority: high
type: feature
ordinal: 10000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: add to the extension or own tooling, so it commits automatically, and takes into account the actual location of the ledger, that is the main branch and not a worktree. The extension must work without the container, in another project, and it may keep a setting for the location because that works anywhere. The extension owns the wrapper around the backlog CLI.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 One function in extensions/backlog/server.ts runs the Backlog CLI for reads, writes and the agent tool, and no other code path writes a ledger file.
- [x] #2 The ledger folder comes from backlog.root, absolute or project-relative, with backlog/ when unset, and no container path or branch name is hardcoded.
- [x] #3 A write from a linked worktree lands in the main checkout's copy of the ledger and is committed there on that checkout's branch, and the worktree stays clean.
- [x] #4 A write on a detached HEAD is refused before the CLI runs, with a message that names the checkout and says what to do.
- [x] #5 Each commit message says what changed: Ledger: create <ID>, Ledger: edit <ID> - <field>, Ledger: close <ID>, and auto_commit stays false in backlog/config.yml.
- [x] #6 The backlog tool creates, edits (status, assignee, notes, plan, acceptance criteria) and closes tasks, and the location action reports the ledger, the checkout and the branch.
- [x] #7 The Backlog surface stays read-only.
- [x] #8 pnpm check passes and pnpm test extensions/backlog/ passes, with tests for the worktree write, the setting override, the detached refusal and the ledger path in temporary repositories.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Landed in /repo/src on ulti-agent-main as commit dfa657572 "Own the ledger writes in the Backlog extension" (pushed to origin). It changes extensions/backlog/server.ts, refs.ts, README.md and test/server.test.ts. The work ran in the branch #5687 worktree as c8403fc8, concluded without landing, and reached ulti-agent-main later.

Verified on 2026-12-06: pnpm check exits 0 with no lint, type or warning findings in 956 files. pnpm test extensions/backlog/ passes 16 tests in 2 files. The write tests cover the linked-worktree write, the pending change left out of the commit, the submodule main worktree named by its git directory, the edit and close commit subjects, the detached HEAD refusal, the write that changes nothing and the argument checks. backlog/config.yml has auto_commit: false. The board actions in refs.ts are board, task and location, so the surface still only reads.

Live check: ultimate.action('backlog','location') reports ledger /repo/src/backlog, checkout /repo/src, branch ulti-agent-main, and the ledger commits in this session (such as "Ledger: close ULT-18") came from the tool, not from a hand-run CLI.

Follow-ups, not in this task: the ledger skill still tells agents to call the backlog CLI directly and does not name the backlog tool; ULT-12, ULT-13 and ULT-14 (writing from the board) build on this work and list no dependency on ULT-10.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The Backlog extension now owns every ledger write. One function runs the Backlog CLI, then commits in the checkout that holds the ledger, on that checkout's branch, so a conversation in a worktree writes the main checkout's ledger and the worktree stays clean. The ledger folder comes from the backlog.root setting with backlog/ as the default, and the extension hardcodes no container path or branch name. A write is refused before the CLI runs when git knows no checkout for the ledger or when that checkout is on a detached HEAD. The backlog agent tool creates, edits and closes tasks, the location action reports the ledger, the checkout and the branch, and the Backlog surface stays read-only. auto_commit stays false in backlog/config.yml, so the extension commits and not the CLI.

Evidence: commit dfa657572 on ulti-agent-main, pushed to origin. pnpm check exits 0 over 956 files and pnpm test extensions/backlog/ passes 16 tests, which cover the linked-worktree write, the pending change left out of the commit, the submodule main worktree, the edit and close subjects, the detached refusal and the ledger path from the setting. The live location action reports ledger /repo/src/backlog, checkout /repo/src, branch ulti-agent-main.
<!-- SECTION:FINAL_SUMMARY:END -->
