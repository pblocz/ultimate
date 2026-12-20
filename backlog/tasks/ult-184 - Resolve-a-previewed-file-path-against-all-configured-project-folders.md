---
id: ULT-184
title: Resolve a previewed file path against all configured project folders
status: Done
assignee: []
created_date: '2026-12-19T23:38:10Z'
updated_date: '2026-12-20T00:21:59Z'
labels: []
milestone: m-6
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A relative path with no file in the conversation's folder is read from a folder listed in the project's `folders` setting, and the answer keeps the path as the reader gave it. Check: one fast test in `extensions/files/`: the conversation folder lacks `src/a.ts` and a listed folder holds it; `read` answers `state: 'text'` with that file's text and `path: 'src/a.ts'`; this test fails before the change and passes after it.
- [x] #2 When several candidate folders hold the relative path, the preview reads the first in the order: the conversation's folder, the project root, then the listed folders in setting order. Check: one fast test in `extensions/files/`: a path held by the conversation folder, the project root and two listed folders returns the text of the expected level for each level, and the first listed folder wins over the second; this test fails before the change and passes after it.
- [x] #3 A relative path that no candidate holds answers `missing` with the path as given. Check: one fast test in `extensions/files/`: the conversation folder and a listed folder hold no `src/gone.ts`; `read` answers `{ state: 'missing', path: 'src/gone.ts' }` (passes before and after the change).
- [x] #4 A candidate folder that holds a folder at the relative path passes the read to the next candidate. Check: one fast test in `extensions/files/`: the conversation folder holds a folder at `src/a.ts` and a listed folder holds a file at `src/a.ts`; `read` answers that file's text; this test fails before the change and passes after it.
- [x] #5 An absolute path and a path that starts with `~/` are read as written, and a folder listed in `folders` does not supply a file for them. Check: one fast test in `extensions/files/`: a listed folder holds `src/a.ts` and `notes.md`; an absolute path and `~/notes.md` read their own files, and an absolute path and a `~/` path that exist only under a listed folder answer `missing` (passes before and after the change).
- [x] #6 The documentation and the action comment state the resolution order and its reason. Check: observation of `extensions/files/README.md` and `docs/settings.md`: both state the order (the conversation's folder, the project root, then the folders in the `folders` setting in setting order, first file wins) and that the preview needs it because a message can name paths of configured folders outside the workspace; and the comment on `ReadAction` in `extensions/files/refs.ts` states the same order.
- [x] #7 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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
### Problem

The file preview resolves a relative path against one folder only: the shown conversation's folder, or the project root when the harness does not list that conversation. A project can configure more folders in its `folders` setting; this project lists `/repo` and `/repo/src`, while most conversations work in `/workspace`. A link such as `extensions/files/server.ts` then shows `No file at extensions/files/server.ts`, although `/repo/src/extensions/files/server.ts` exists.

**Why:** The user's words: "use all configured projects for paths. We have 2 repos here and a lot of the links are not based on the workspace." Success: clicking a relative path that names a file in any configured folder opens its preview.

### Outcome

A relative path that exists in the conversation's folder, the project root, or a folder in the project's `folders` setting opens the file from the first of these that holds it.

### Approach

The `read` action of `extensions/files` keeps an absolute path and a path that starts with `~/` as written. For a relative path it tries candidates in order: the conversation's folder (or the project root when the harness does not list the conversation), the project root, then each folder in the project's `folders` setting in setting order, with duplicate folders tried once. A candidate holds the file when the path opens a regular file to preview. A candidate with no file, or with a folder at the path, passes the read to the next candidate. The first file found is answered as today; when no candidate holds a file, the answer is `missing` with the path as the reader gave it. The folder list comes from the project's settings through the existing `folders` setting reader that branch starts use. The comment on `ReadAction` in `extensions/files/refs.ts` states the same order.

```mermaid
flowchart LR
  click["click a path"] --> question{"absolute or ~/ path?"}
  question -- "yes" --> written["read as written"]
  question -- "no" --> cwd["conversation folder"]
  cwd -- "no file" --> root["project root"]
  root -- "no file" --> listed["folders setting, in order"]
  listed -- "no file" --> missing["missing"]
```

### Scope

**Size:** one branch: `extensions/files` and the `folders` paragraph of `docs/settings.md`.

**Non-goals:**
- Do not change which code spans look clickable as file paths. ULT-183 owns that.
- Do not add a picker or a choice when several folders hold the same relative path.
- Do not use `trackedRepos` as a path source.
- Do not change the dialog, the shape of the read answer, or the open errors that reject.
- Do not search inside a folder for a matching file name, and do not search folders other than the listed roots.

**Files:**
- `extensions/files`: server resolution, the read action and its comment, README documentation of the resolution order, tests.
- `docs/settings.md`: the `folders` paragraph states that the file preview resolves relative paths against the listed folders after the conversation folder and the project root.

**Related tasks:**
- ULT-183 A URL in inline code looks like a file path in the file preview: changes the clickable-path check and the README of the same extension folder; no order dependency.

### Decisions

1. Resolution order and ties: the conversation's folder, then the project root, then the `folders` entries in setting order; the first folder with a file wins without a picker. [user]
2. An absolute path and a path that starts with `~/` are read as written. [user]

### Choices I made

- Use the project's `folders` setting, not `trackedRepos`: `folders` is the list that branch starts and workspace settings use, and `trackedRepos` belongs to the Git chip.
- Read the list with the existing `folders` setting reader of `lib/folders-settings.ts`: listed folders that do not exist are left out, and a folder given as relative or `~/` resolves against the project root as it does for branch starts.
- Skip a candidate where the path is a folder and try the next candidate: the preview opens files only, and another candidate may hold a file at that path.
- Pass to the next candidate only when the path opens no file or is not a regular file; any other open error rejects as it does today.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #338216

Decision (user, answer 1a on the card in #338216): a relative preview path resolves against the conversation's folder first, then the project root, then each folder in the project's `folders` setting in setting order. The first folder that holds a file wins; when several folders hold it, the first in that order wins without a picker. Today's first step (the conversation's folder, or the project root when the conversation is not listed) stays first. An absolute path and a path that starts with `~/` are read as written. The preview uses the `folders` setting; `trackedRepos` stays for the Git chip.

Related task: ULT-183 (A URL in inline code looks like a file path in the file preview) changes the file-path check and the README of the same extension folder. No order dependency.

Draft 1 (unapproved), #338216

### Problem

The file preview resolves a relative path against one folder only: the shown conversation's folder, or the project root when the harness does not list that conversation. A project can configure more folders in its `folders` setting; this project lists `/repo` and `/repo/src`, while most conversations work in `/workspace`. A link such as `extensions/files/server.ts` then shows `No file at extensions/files/server.ts`, although `/repo/src/extensions/files/server.ts` exists.

**Why:** The user's words: "use all configured projects for paths. We have 2 repos here and a lot of the links are not based on the workspace." Success: clicking a relative path that names a file in any configured folder opens its preview.

### Outcome

A relative path that exists in the conversation's folder, the project root, or a folder in the project's `folders` setting opens the file from the first of these that holds it.

### Approach

The `read` action of `extensions/files` keeps an absolute path and a path that starts with `~/` as written. For a relative path it tries candidates in order: the conversation's folder (or the project root when the harness does not list the conversation), the project root, then each folder in the project's `folders` setting in setting order, with duplicate folders tried once. A candidate holds the file when the path opens a regular file to preview. A candidate with no file, or with a folder at the path, passes the read to the next candidate. The first file found is answered as today; when no candidate holds a file, the answer is `missing` with the path as the reader gave it. The folder list comes from the project's settings through the existing `folders` setting reader that branch starts use.

```mermaid
flowchart LR
  click["click a path"] --> question{"absolute or ~/ path?"}
  question -- "yes" --> written["read as written"]
  question -- "no" --> cwd["conversation folder"]
  cwd -- "no file" --> root["project root"]
  root -- "no file" --> listed["folders setting, in order"]
  listed -- "no file" --> missing["missing"]
```

### Scope

**Size:** one branch: `extensions/files` and the `folders` paragraph of `docs/settings.md`.

**Non-goals:**
- Do not change which code spans look clickable as file paths. ULT-183 owns that.
- Do not add a picker or a choice when several folders hold the same relative path.
- Do not use `trackedRepos` as a path source.
- Do not change the dialog, the shape of the read answer, or the open errors that reject.
- Do not search inside a folder for a matching file name, and do not search folders other than the listed roots.

**Files:**
- `extensions/files`: server resolution, the read action and its comment, README documentation of the resolution order, tests.
- `docs/settings.md`: the `folders` paragraph states that the file preview resolves relative paths against the listed folders after the conversation folder and the project root.

**Related tasks:**
- ULT-183 A URL in inline code looks like a file path in the file preview: changes the clickable-path check and the README of the same extension folder; no order dependency.

### Decisions

1. Resolution order and ties: the conversation's folder, then the project root, then the `folders` entries in setting order; the first folder with a file wins without a picker. [user]
2. An absolute path and a path that starts with `~/` are read as written. [user]

### Choices I made

- Use the project's `folders` setting, not `trackedRepos`: `folders` is the list that branch starts and workspace settings use, and `trackedRepos` belongs to the Git chip.
- Read the list with the existing `folders` setting reader of `lib/folders-settings.ts`: listed folders that do not exist are left out, and a folder given as relative or `~/` resolves against the project root as it does for branch starts.
- Skip a candidate where the path is a folder and try the next candidate: the preview opens files only, and another candidate may hold a file at that path.
- Pass to the next candidate only when the path opens no file or is not a regular file; any other open error rejects as it does today.

### Acceptance criteria

1. A relative path with no file in the conversation's folder is read from a folder listed in the project's `folders` setting, and the answer keeps the path as the reader gave it. Check: one fast test in `extensions/files/`: the conversation folder lacks `src/a.ts` and a listed folder holds it; `read` answers `state: 'text'` with that file's text and `path: 'src/a.ts'`.
2. When several candidate folders hold the relative path, the preview reads the first in the order: the conversation's folder, the project root, then the listed folders in setting order. Check: one fast test in `extensions/files/`: a path held by every level returns the text of the expected level for each level.
3. A relative path that no candidate holds answers `missing` with the path as given. Check: one fast test in `extensions/files/`: the conversation folder and a listed folder hold no `src/gone.ts`; `read` answers `{ state: 'missing', path: 'src/gone.ts' }`.
4. A candidate folder that holds a folder at the relative path passes the read to the next candidate. Check: one fast test in `extensions/files/`: the conversation folder holds a folder at `src/a.ts` and a listed folder holds a file at `src/a.ts`; `read` answers that file's text.
5. An absolute path and a path that starts with `~/` are read as written, and a folder listed in `folders` does not change their result. Check: the existing fast test in `extensions/files/` for an absolute path and `~/notes.md` passes before and after the change unchanged.
6. The documentation states the resolution order and its reason. Check: observation of `extensions/files/README.md` and `docs/settings.md`: both state the order (the conversation's folder, the project root, then the folders in the `folders` setting in setting order, first file wins) and that the preview needs it because a message can name paths of configured folders outside the workspace.
7. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

Refinement review of Draft 1, #338216

Independent review by the `refinement-review` subagent. Three findings, each resolved in Draft 2:

1. Criterion 5 did not prove that a listed folder leaves an absolute or `~/` path unchanged. Fixed: criterion 5 now names a fast test with a listed folder that holds same-named files, and asserts that absolute and `~/` paths that exist only in the listed folder answer `missing`. The test passes before and after the change.
2. Criterion 2 did not require two listed folders in the order test. Fixed: criterion 2 now requires two listed folders with different contents and asserts that the first listed folder wins over the second.
3. `extensions/files/refs.ts` states the old resolution rule in the `ReadAction` comment. Fixed: the comment is in the `extensions/files` Files area, the Approach says the comment states the same rule, and criterion 6 checks the comment next to the README and `docs/settings.md`.

Draft 2 (unapproved), #338216

### Problem

The file preview resolves a relative path against one folder only: the shown conversation's folder, or the project root when the harness does not list that conversation. A project can configure more folders in its `folders` setting; this project lists `/repo` and `/repo/src`, while most conversations work in `/workspace`. A link such as `extensions/files/server.ts` then shows `No file at extensions/files/server.ts`, although `/repo/src/extensions/files/server.ts` exists.

**Why:** The user's words: "use all configured projects for paths. We have 2 repos here and a lot of the links are not based on the workspace." Success: clicking a relative path that names a file in any configured folder opens its preview.

### Outcome

A relative path that exists in the conversation's folder, the project root, or a folder in the project's `folders` setting opens the file from the first of these that holds it.

### Approach

The `read` action of `extensions/files` keeps an absolute path and a path that starts with `~/` as written. For a relative path it tries candidates in order: the conversation's folder (or the project root when the harness does not list the conversation), the project root, then each folder in the project's `folders` setting in setting order, with duplicate folders tried once. A candidate holds the file when the path opens a regular file to preview. A candidate with no file, or with a folder at the path, passes the read to the next candidate. The first file found is answered as today; when no candidate holds a file, the answer is `missing` with the path as the reader gave it. The folder list comes from the project's settings through the existing `folders` setting reader that branch starts use. The comment on `ReadAction` in `extensions/files/refs.ts` states the same order.

```mermaid
flowchart LR
  click["click a path"] --> question{"absolute or ~/ path?"}
  question -- "yes" --> written["read as written"]
  question -- "no" --> cwd["conversation folder"]
  cwd -- "no file" --> root["project root"]
  root -- "no file" --> listed["folders setting, in order"]
  listed -- "no file" --> missing["missing"]
```

### Scope

**Size:** one branch: `extensions/files` and the `folders` paragraph of `docs/settings.md`.

**Non-goals:**
- Do not change which code spans look clickable as file paths. ULT-183 owns that.
- Do not add a picker or a choice when several folders hold the same relative path.
- Do not use `trackedRepos` as a path source.
- Do not change the dialog, the shape of the read answer, or the open errors that reject.
- Do not search inside a folder for a matching file name, and do not search folders other than the listed roots.

**Files:**
- `extensions/files`: server resolution, the read action and its comment, README documentation of the resolution order, tests.
- `docs/settings.md`: the `folders` paragraph states that the file preview resolves relative paths against the listed folders after the conversation folder and the project root.

**Related tasks:**
- ULT-183 A URL in inline code looks like a file path in the file preview: changes the clickable-path check and the README of the same extension folder; no order dependency.

### Decisions

1. Resolution order and ties: the conversation's folder, then the project root, then the `folders` entries in setting order; the first folder with a file wins without a picker. [user]
2. An absolute path and a path that starts with `~/` are read as written. [user]

### Choices I made

- Use the project's `folders` setting, not `trackedRepos`: `folders` is the list that branch starts and workspace settings use, and `trackedRepos` belongs to the Git chip.
- Read the list with the existing `folders` setting reader of `lib/folders-settings.ts`: listed folders that do not exist are left out, and a folder given as relative or `~/` resolves against the project root as it does for branch starts.
- Skip a candidate where the path is a folder and try the next candidate: the preview opens files only, and another candidate may hold a file at that path.
- Pass to the next candidate only when the path opens no file or is not a regular file; any other open error rejects as it does today.

### Acceptance criteria

1. A relative path with no file in the conversation's folder is read from a folder listed in the project's `folders` setting, and the answer keeps the path as the reader gave it. Check: one fast test in `extensions/files/`: the conversation folder lacks `src/a.ts` and a listed folder holds it; `read` answers `state: 'text'` with that file's text and `path: 'src/a.ts'`.
2. When several candidate folders hold the relative path, the preview reads the first in the order: the conversation's folder, the project root, then the listed folders in setting order. Check: one fast test in `extensions/files/`: a path held by the conversation folder, the project root and two listed folders returns the text of the expected level for each level, and the first listed folder wins over the second.
3. A relative path that no candidate holds answers `missing` with the path as given. Check: one fast test in `extensions/files/`: the conversation folder and a listed folder hold no `src/gone.ts`; `read` answers `{ state: 'missing', path: 'src/gone.ts' }` (passes before and after the change).
4. A candidate folder that holds a folder at the relative path passes the read to the next candidate. Check: one fast test in `extensions/files/`: the conversation folder holds a folder at `src/a.ts` and a listed folder holds a file at `src/a.ts`; `read` answers that file's text.
5. An absolute path and a path that starts with `~/` are read as written, and a folder listed in `folders` does not supply a file for them. Check: one fast test in `extensions/files/`: a listed folder holds `src/a.ts` and `notes.md`; an absolute path and `~/notes.md` read their own files, and an absolute path and a `~/` path that exist only under a listed folder answer `missing` (passes before and after the change).
6. The documentation and the action comment state the resolution order and its reason. Check: observation of `extensions/files/README.md` and `docs/settings.md`: both state the order (the conversation's folder, the project root, then the folders in the `folders` setting in setting order, first file wins) and that the preview needs it because a message can name paths of configured folders outside the workspace; and the comment on `ReadAction` in `extensions/files/refs.ts` states the same order.
7. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

Independent review by the `refinement-review` subagent of Draft 1:

1. Criterion 5 did not prove that a listed folder leaves an absolute or `~/` path unchanged. **Fixed:** criterion 5 now names a fast test with a listed folder that holds same-named files, and asserts that absolute and `~/` paths that exist only in the listed folder answer `missing`. The test passes before and after the change.
2. Criterion 2 did not require two listed folders in the order test. **Fixed:** criterion 2 now requires two listed folders with different contents and asserts that the first listed folder wins over the second.
3. `extensions/files/refs.ts` states the old resolution rule in the `ReadAction` comment. **Fixed:** the comment is in the `extensions/files` Files area, the Approach says the comment states the same rule, and criterion 6 checks the comment next to the README and `docs/settings.md`.

Documentation check: the lasting decisions are the resolution order and the use of the `folders` setting. The behavior and the reason go in `extensions/files/README.md` and `docs/settings.md`, both in the Files list with criterion 6; the behavior does not exist before implementation, so this branch lands no document. No architecture document changes, and no settings key is added or changed.

Final criteria check, #338216

Draft fix: criteria 1, 2 and 4 now say that their fast test fails before the change and passes after it. No scope change, so the independent review was not run again. No criterion needs a post-landing check.

Draft 3 (unapproved), #338216

### Problem

The file preview resolves a relative path against one folder only: the shown conversation's folder, or the project root when the harness does not list that conversation. A project can configure more folders in its `folders` setting; this project lists `/repo` and `/repo/src`, while most conversations work in `/workspace`. A link such as `extensions/files/server.ts` then shows `No file at extensions/files/server.ts`, although `/repo/src/extensions/files/server.ts` exists.

**Why:** The user's words: "use all configured projects for paths. We have 2 repos here and a lot of the links are not based on the workspace." Success: clicking a relative path that names a file in any configured folder opens its preview.

### Outcome

A relative path that exists in the conversation's folder, the project root, or a folder in the project's `folders` setting opens the file from the first of these that holds it.

### Approach

The `read` action of `extensions/files` keeps an absolute path and a path that starts with `~/` as written. For a relative path it tries candidates in order: the conversation's folder (or the project root when the harness does not list the conversation), the project root, then each folder in the project's `folders` setting in setting order, with duplicate folders tried once. A candidate holds the file when the path opens a regular file to preview. A candidate with no file, or with a folder at the path, passes the read to the next candidate. The first file found is answered as today; when no candidate holds a file, the answer is `missing` with the path as the reader gave it. The folder list comes from the project's settings through the existing `folders` setting reader that branch starts use. The comment on `ReadAction` in `extensions/files/refs.ts` states the same order.

```mermaid
flowchart LR
  click["click a path"] --> question{"absolute or ~/ path?"}
  question -- "yes" --> written["read as written"]
  question -- "no" --> cwd["conversation folder"]
  cwd -- "no file" --> root["project root"]
  root -- "no file" --> listed["folders setting, in order"]
  listed -- "no file" --> missing["missing"]
```

### Scope

**Size:** one branch: `extensions/files` and the `folders` paragraph of `docs/settings.md`.

**Non-goals:**
- Do not change which code spans look clickable as file paths. ULT-183 owns that.
- Do not add a picker or a choice when several folders hold the same relative path.
- Do not use `trackedRepos` as a path source.
- Do not change the dialog, the shape of the read answer, or the open errors that reject.
- Do not search inside a folder for a matching file name, and do not search folders other than the listed roots.

**Files:**
- `extensions/files`: server resolution, the read action and its comment, README documentation of the resolution order, tests.
- `docs/settings.md`: the `folders` paragraph states that the file preview resolves relative paths against the listed folders after the conversation folder and the project root.

**Related tasks:**
- ULT-183 A URL in inline code looks like a file path in the file preview: changes the clickable-path check and the README of the same extension folder; no order dependency.

### Decisions

1. Resolution order and ties: the conversation's folder, then the project root, then the `folders` entries in setting order; the first folder with a file wins without a picker. [user]
2. An absolute path and a path that starts with `~/` are read as written. [user]

### Choices I made

- Use the project's `folders` setting, not `trackedRepos`: `folders` is the list that branch starts and workspace settings use, and `trackedRepos` belongs to the Git chip.
- Read the list with the existing `folders` setting reader of `lib/folders-settings.ts`: listed folders that do not exist are left out, and a folder given as relative or `~/` resolves against the project root as it does for branch starts.
- Skip a candidate where the path is a folder and try the next candidate: the preview opens files only, and another candidate may hold a file at that path.
- Pass to the next candidate only when the path opens no file or is not a regular file; any other open error rejects as it does today.

### Acceptance criteria

1. A relative path with no file in the conversation's folder is read from a folder listed in the project's `folders` setting, and the answer keeps the path as the reader gave it. Check: one fast test in `extensions/files/`: the conversation folder lacks `src/a.ts` and a listed folder holds it; `read` answers `state: 'text'` with that file's text and `path: 'src/a.ts'`; this test fails before the change and passes after it.
2. When several candidate folders hold the relative path, the preview reads the first in the order: the conversation's folder, the project root, then the listed folders in setting order. Check: one fast test in `extensions/files/`: a path held by the conversation folder, the project root and two listed folders returns the text of the expected level for each level, and the first listed folder wins over the second; this test fails before the change and passes after it.
3. A relative path that no candidate holds answers `missing` with the path as given. Check: one fast test in `extensions/files/`: the conversation folder and a listed folder hold no `src/gone.ts`; `read` answers `{ state: 'missing', path: 'src/gone.ts' }` (passes before and after the change).
4. A candidate folder that holds a folder at the relative path passes the read to the next candidate. Check: one fast test in `extensions/files/`: the conversation folder holds a folder at `src/a.ts` and a listed folder holds a file at `src/a.ts`; `read` answers that file's text; this test fails before the change and passes after it.
5. An absolute path and a path that starts with `~/` are read as written, and a folder listed in `folders` does not supply a file for them. Check: one fast test in `extensions/files/`: a listed folder holds `src/a.ts` and `notes.md`; an absolute path and `~/notes.md` read their own files, and an absolute path and a `~/` path that exist only under a listed folder answer `missing` (passes before and after the change).
6. The documentation and the action comment state the resolution order and its reason. Check: observation of `extensions/files/README.md` and `docs/settings.md`: both state the order (the conversation's folder, the project root, then the folders in the `folders` setting in setting order, first file wins) and that the preview needs it because a message can name paths of configured folders outside the workspace; and the comment on `ReadAction` in `extensions/files/refs.ts` states the same order.
7. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

Independent review by the `refinement-review` subagent of Draft 1:

1. Criterion 5 did not prove that a listed folder leaves an absolute or `~/` path unchanged. **Fixed:** criterion 5 now names a fast test with a listed folder that holds same-named files, and asserts that absolute and `~/` paths that exist only in the listed folder answer `missing`. The test passes before and after the change.
2. Criterion 2 did not require two listed folders in the order test. **Fixed:** criterion 2 now requires two listed folders with different contents and asserts that the first listed folder wins over the second.
3. `extensions/files/refs.ts` states the old resolution rule in the `ReadAction` comment. **Fixed:** the comment is in the `extensions/files` Files area, the Approach says the comment states the same rule, and criterion 6 checks the comment next to the README and `docs/settings.md`.

Final criteria check: criteria 1, 2 and 4 name a fast test that fails before the change and passes after it; criteria 3 and 5 name a fast regression test that passes before and after the change; criterion 6 names the observation of the documents and the comment. No criterion needs a post-landing check. No scope change was made after the review, so the review was not run again.

Documentation check: the lasting decisions are the resolution order and the use of the `folders` setting. The behavior and the reason go in `extensions/files/README.md` and `docs/settings.md`, both in the Files list with criterion 6; the behavior does not exist before implementation, so this branch lands no document. No architecture document changes, and no settings key is added or changed.

Approved by the user on 2026-12-19 in #338216. The approved draft is `Draft 3 (unapproved), #338216`; the plan and criteria are now the task fields. The user approved the milestone m-6 "Conversation improvements" with the draft.

Rejected: none. The refinement laid out one approach.

Refinement review outcome (independent review by `refinement-review` of Draft 1): three findings, all fixed in the approved draft. Criterion 5 now proves that absolute and `~/` paths are not supplied by a listed folder; criterion 2 now requires two listed folders and the first wins; the `ReadAction` comment in `extensions/files/refs.ts` is covered by the Approach and criterion 6. No finding remained open.

Implementation, #338852

Tip: a847935aa (branch ultimate/2d418b-338852), base 4813857ef.

Changed files: extensions/files/server.ts, extensions/files/refs.ts (ReadAction comment), extensions/files/README.md, extensions/files/test/files.test.ts, docs/settings.md. No drift from the approved Files list. One extra fast test proves that absolute and `~/` paths do not read the `folders` setting; it serves criterion 5.

Acceptance evidence, test file `extensions/files/test/files.test.ts`:

1. Test "reads a relative path from a folder of the folders setting when the conversation folder lacks it". Asserts `read({ path: 'src/a.ts' })` equals `{ state: 'text', path: 'src/a.ts', text: 'listed\n', size: 7 }`. Base 4813857ef: FAIL (answered missing). Tip a847935aa: PASS.
2. Test "reads the first folder in order that holds the path: conversation folder, project root, then the listed folders". The path exists in conv, project, one and two; each file is removed in turn and the test asserts each level's text in that order, then missing when all are gone; the first listed folder wins over the second. Base 4813857ef: FAIL (second level answered missing). Tip a847935aa: PASS.
3. Test "answers missing with the path as given when no folder in the resolution order holds it". Asserts `{ state: 'missing', path: 'src/gone.ts' }`. Base 4813857ef: PASS. Tip a847935aa: PASS.
4. Test "passes a folder at the relative path to the next folder in the order". The conversation folder holds a directory at `src/a.ts`; listed folder one holds the file; asserts `state: 'text'`, `path: 'src/a.ts'`, `text: 'listed\n'`. Base 4813857ef: FAIL (answered missing). Tip a847935aa: PASS.
5. Test "reads an absolute path and a ~/ path as written, never from a folder of the folders setting". Listed folder one holds `src/a.ts` and `notes.md`; asserts an absolute path reads `own\n`, `~/notes.md` reads the home `home\n`, and `join(base, 'conv/src/a.ts')` and `~/src/a.ts` answer missing. Base 4813857ef: PASS. Tip a847935aa: PASS. Extra test "reads an absolute path and a ~/ path without reading the folders setting" uses a malformed `folders` setting and asserts `~/notes.md` and an absolute path read their text and `~` answers missing. Base 4813857ef: PASS. Tip a847935aa: PASS.
6. Observed: `extensions/files/README.md` ("The read.") states the order (conversation's working directory, project root, then each folder of the project's `folders` setting in setting order, first file wins) and the reason (a message can name a path of a configured folder outside the workspace). `docs/settings.md` `folders` paragraph states the same order and reason. The `ReadAction` comment in `extensions/files/refs.ts` states the same order.
7. Review: see the Review section below.

Checks: `pnpm test --run extensions/files/test/files.test.ts` -> 13 passed. `pnpm exec vp check --no-fmt extensions/files/server.ts extensions/files/refs.ts extensions/files/test/files.test.ts` -> pass. `pnpm exec vp fmt --check` on the same files -> pass. `node scripts/deps.ts` -> 54 extensions, 108 edges, no cycles. `pnpm test --run test/contract-text.test.ts test/refs.test.ts test/lint-api.test.ts` -> 16 passed. `pnpm test:mutation:ranges 4813857ef HEAD` -> `extensions/files/refs.ts:15-18,extensions/files/server.ts:7-7,extensions/files/server.ts:77-91,extensions/files/server.ts:100-113`. `pnpm test:mutation --mutate <those ranges> --testFiles extensions/files/test/files.test.ts` -> 25 mutants, 25 killed, 0 survived, 0 no coverage, 0 timeout, 0 ignored. The base failing run used a copy of tree 4813857ef with this branch's test file (`vitest run extensions/files/test/files.test.ts` -> 3 failed, 10 passed).

Final evidence, #338852 (supersedes the Implementation note above)

Tip: c0c844d01, base 4813857ef. Commits: a847935aa (resolution order and docs), 4705629f9 (try conversation folder and project root before reading the folders setting), c0c844d01 (deduplicate resolved candidates through candidatePaths and add its test).

Files: extensions/files/server.ts, extensions/files/refs.ts, extensions/files/README.md, extensions/files/test/files.test.ts, extensions/files/test/candidates.test.ts, docs/settings.md. The new test file serves the task; no approval is needed. No file is outside the approved Files list.

Acceptance evidence, test file `extensions/files/test/files.test.ts` unless named:

1. Test "reads a relative path from a folder of the folders setting when the conversation folder lacks it": asserts `{ state: 'text', path: 'src/a.ts', text: 'listed\n', size: 7 }`. Base 4813857ef (copy of its tree with this branch's files.test.ts): FAIL (answered missing). Tip c0c844d01: PASS.
2. Test "reads the first folder in order that holds the path: conversation folder, project root, then the listed folders": each level's text in order, then missing; first listed folder wins over the second. Base 4813857ef: FAIL (project root level answered missing). Tip c0c844d01: PASS.
3. Test "answers missing with the path as given when no folder in the resolution order holds it": `{ state: 'missing', path: 'src/gone.ts' }`. Base 4813857ef: PASS. Tip c0c844d01: PASS.
4. Test "passes a folder at the relative path to the next folder in the order": asserts `{ state: 'text', path: 'src/a.ts', text: 'listed\n', size: 7 }`. Base 4813857ef: FAIL (answered missing). Tip c0c844d01: PASS.
5. Test "reads an absolute path and a ~/ path as written, never from a folder of the folders setting": listed folder one holds `src/a.ts` and `notes.md`; absolute path reads `own\n`, `~/notes.md` reads the home `home\n`, and `join(base, 'conv/src/a.ts')` and `~/src/a.ts` answer missing. Base 4813857ef: PASS. Tip c0c844d01: PASS. Test "reads an absolute path and a ~/ path without reading the folders setting" with a malformed folders setting: Base 4813857ef: PASS. Tip c0c844d01: PASS. Regression test "reads a file from the conversation folder or the project root when the folders setting is malformed": failed on a847935aa with `folders must map folders to their settings`, passed on 4705629f9 and c0c844d01. Unit test `extensions/files/test/candidates.test.ts` "resolves candidate paths in order, each once, and leaves out paths already tried": PASS on tip; the helper is new, so the base revision cannot run this test.
6. Observed: `extensions/files/README.md` ("The read.") states the order (conversation's working directory, project root, then each folder of the project's `folders` setting in setting order, first file wins) and the reason (a message can name a path of a configured folder outside the workspace). `docs/settings.md` `folders` paragraph states the same order and reason. The `ReadAction` comment in `extensions/files/refs.ts` states the same order.
7. Review: see below. The Review sections cover the submitted tip c0c844d01, and every P0 to P2 finding is fixed or recorded.

Checks on tip c0c844d01: `pnpm test --run extensions/files/test/files.test.ts extensions/files/test/candidates.test.ts` -> 15 passed. `pnpm exec vp check --no-fmt extensions/files/server.ts extensions/files/refs.ts extensions/files/test/files.test.ts extensions/files/test/candidates.test.ts` -> pass. `pnpm exec vp fmt --check` on the same files -> pass. `node scripts/deps.ts` -> 54 extensions, 108 edges, no cycles. `pnpm test --run test/contract-text.test.ts test/refs.test.ts test/lint-api.test.ts` -> 16 passed. `pnpm test:mutation:ranges 4813857ef HEAD` -> `extensions/files/refs.ts:15-18,extensions/files/server.ts:7-7,extensions/files/server.ts:77-115,extensions/files/server.ts:124-136`. `pnpm test:mutation --mutate <those ranges> --testFiles extensions/files/test/files.test.ts,extensions/files/test/candidates.test.ts --force` -> 38 mutants, 38 killed, 0 survived, 0 no coverage, 0 timeout, 0 ignored. Base files.test.ts run (copy of tree 4813857ef with this branch's test file): 4 failed, 10 passed.

Review, #339205, range 4813857ef..a847935aa: NEEDS CHANGES
- [P2] A settings error blocks files in the conversation folder, extensions/files/server.ts:106-113: fixed in 4705629f9
- [P2] The required code review is not yet recorded, task notes: fixed by this Review section
Decisions: none

Review follow-up, #339205, range a847935aa..4705629f9: NEEDS CHANGES
- [P2] Listed candidates can still be tried more than once, extensions/files/server.ts:120-123: fixed in c0c844d01
- [P2] The surviving mutant is not equivalent, extensions/files/server.ts:120-122: fixed in c0c844d01
- [P2] A settings error blocks files in the conversation folder: fixed in 4705629f9 (verified unchanged)
- [P2] The required code review is not yet recorded: fixed by this Review section
Decisions: none

Review follow-up, #339205, range 4705629f9..c0c844d01: NEEDS CHANGES
- [P2] The review is not yet recorded in the ULT-184 task notes, task notes: fixed by this Review section
- [P2] Listed candidates can still be tried more than once: fixed in c0c844d01 (confirmed)
- [P2] The surviving mutant is not equivalent: fixed in c0c844d01 (confirmed)
Decisions: none
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-20T00:12:46Z

---

Landing audit #339589 checked c0c844d: passed.
- Criterion 1: met. The test 'reads a relative path from a folder of the folders setting when the conversation folder lacks it' asserts state 'text', path 'src/a.ts' and text 'listed\n'. The commit a847935aa message and the final evidence note record that it failed on base 4813857ef and passed on tip c0c844d01 (15 passed).
- Criterion 2: met. The test 'reads the first folder in order that holds the path' removes each of conv, project, one and two in turn and asserts each level's text, then missing, so the first listed folder wins over the second. The commit a847935aa message records that it failed on base 4813857ef and passed on tip c0c844d01.
- Criterion 3: met. The test 'answers missing with the path as given when no folder in the resolution order holds it' asserts { state: 'missing', path: 'src/gone.ts' }. The final evidence note records a pass on base 4813857ef and on tip c0c844d01.
- Criterion 4: met. The test 'passes a folder at the relative path to the next folder in the order' puts a folder at conv/src/a.ts and a file at one/src/a.ts, and asserts state 'text' with text 'listed\n'. The a847935aa message records a fail on base 4813857ef and a pass on tip c0c844d01.
- Criterion 5: met. The test 'reads an absolute path and a ~/ path as written, never from a folder of the folders setting' holds src/a.ts and notes.md in listed folder one, reads its own files, and asserts missing for an absolute path and a ~/ path that exist only under the listed folder. The final evidence note records a pass on base 4813857ef and on tip c0c844d01.
- Criterion 6: met. The diff of extensions/files/README.md and docs/settings.md states the order (the conversation's folder, the project root, then the folders of the `folders` setting in setting order, first file wins) and the reason (a message can name a path of a configured folder outside the workspace). The comment on ReadAction in extensions/files/refs.ts states the same order.
- Criterion 7: met. The three Review sections of #339205 cover 4813857ef..a847935aa, a847935aa..4705629f9 and 4705629f9..c0c844d01, so together they end at the submitted tip c0c844d01. Each P0 to P2 finding has a result: the settings error and the duplicate candidates are fixed in 4705629f9 and c0c844d01, the mutant finding is fixed in c0c844d01, and the finding that the review was not yet recorded is resolved by the Review section itself.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 38ec80efc5ad436b15e348948ab9c07fe89c72a1 on ulti-agent-main (#24069), 4 commits.

The file preview now resolves a relative path against the conversation's folder, then the project root, then the folders of the project's `folders` setting in setting order, and it reads the first regular file it opens. Absolute paths and `~/` paths are read as written. Fast tests in `extensions/files` prove each case, including the failing runs on the base revision for the new behavior, and `extensions/files/README.md`, `docs/settings.md` and the `ReadAction` comment state the order and its reason. A recorded code review covers the submitted tip, and each P0 to P2 finding is fixed or resolved. The branch is not yet landed, and the lander will run the full checks and the tests.
<!-- SECTION:FINAL_SUMMARY:END -->
