---
id: ULT-184
title: Resolve a previewed file path against all configured project folders
status: To refine
assignee: []
created_date: '2026-12-19T23:38:10Z'
updated_date: '2026-12-19T23:48:30Z'
labels: []
dependencies: []
type: enhancement
ordinal: 221000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "as a follow up improvement, create and start refinement of a task to use all configured projects for paths. We have 2 repos here and a lot of the links are not based on the workspace."

Today the file preview `read` action in `extensions/files/server.ts` resolves paths with `absolutePath`. An absolute path is read as written, a path that starts with `~/` against the user home, and any other path against the `cwd` of the shown conversation. When the harness does not list that conversation, it uses `host.projectRoot` (`/workspace` in this project).

This project's settings file `/workspace/.ultimate/settings.json` lists two folders in `folders`: `/repo` and `/repo/src`. Conversation working directories are `/workspace`, `/repo/src`, or a branch worktree. So a relative path such as `extensions/files/path.ts` or `docs/settings.md` resolves only under the conversation's one folder, and it is `missing` when the file is under another configured folder.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #338216

Decision (user, answer 1a on the card in #338216): a relative preview path resolves against the conversation's folder first, then the project root, then each folder in the project's `folders` setting in setting order. The first folder that holds a file wins; when several folders hold it, the first in that order wins without a picker. Today's first step (the conversation's folder, or the project root when the conversation is not listed) stays first. An absolute path and a path that starts with `~/` are read as written. The preview uses the `folders` setting; `trackedRepos` stays for the Git chip.

Related task: ULT-183 (A URL in inline code looks like a file path in the file preview) changes the file-path check and the README of the same extension folder. No order dependency.
<!-- SECTION:NOTES:END -->
