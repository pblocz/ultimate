---
id: ULT-70
title: Add an attachment action to the backlog tool for task images
status: Done
assignee: []
created_date: '2026-12-08T21:32:05Z'
updated_date: '2026-12-15T04:39:10Z'
labels: []
milestone: m-0
dependencies: []
ordinal: 85000
complexity: 3
effort: 3
uncertainty: 4
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
From the ULT-34.7 refinement (#62703, message 1163). The user's words: "For now, what I would do is allow copy to the assets folder and then create a follow-up task to create the proper attachment action. Because attachment action is more complicated, you need to create, delete, rename, etc. Or we need to make decisions on how we want to allow those operations, so I will leave that for a follow-up task."

Context from ULT-34.7: task note images live in `backlog/assets/<task id>/` in the ledger, linked relatively (decision 29). Until this task lands, a branch copies the image there and commits it by name, as an exception in `/workspace/AGENTS.md` (decisions 30 and 31). The `backlog` tool commits only task files today.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `attach` copies a file from outside the checkout into the ledger's `assets/<task folder>/<name>` and commits it there: the commit holds only that file, its subject names the operation, the task and the file, and a ledger change that was already pending stays pending. Check: a fast test in `extensions/backlog/`, run from a linked worktree, on a temporary git checkout with a scripted CLI and one pending ledger change: the file holds the source bytes, `HEAD` moved, the commit holds that one path, and the pending change is still uncommitted.
- [x] #2 `attach` with `name` uses that name, and a folder that matches the task ID ignoring case keeps its case. Check: a fast test: a ledger that holds `assets/work-1.2/` takes `name: 'board.png'` as `assets/work-1.2/board.png`, and no folder with another case appears.
- [x] #3 `attach` and `replace` answer with the stored file's path relative to the ledger's `tasks` folder, as a Markdown link. Check: a fast test: the answer holds `../assets/work-1.2/board.png`, and that path resolves to the stored file from the `tasks` folder.
- [x] #4 Each operation refuses the wrong name, changes no file and makes no commit: `attach` of a name that the folder holds, and `detach` and `replace` of a name that it does not hold. Check: a fast test that runs the three calls and asserts each message, that the existing file keeps its bytes, and that `HEAD` did not move.
- [x] #5 `detach` deletes one file and commits the deletion, and its subject names the operation, the task and the file. Check: a fast test: the file is gone from the folder and from the index, and the commit holds that one path.
- [x] #6 `replace` writes a new source over an existing name and commits it, so the folder holds one file with the new bytes. Check: a fast test: the folder holds one file, its bytes are the new source, and the commit holds that one path.
- [x] #7 A write that cannot commit changes nothing: a `replace` with the same bytes, a target that already has an uncommitted change, and a git commit that fails. Check: a fast test for each case: the message names the reason, the assets folder matches its earlier state, and no commit is added.
- [x] #8 Every operation fails for an unknown task and for an archived task, and copies no file. Check: a fast test that runs the three operations against both task states and asserts each message and the unchanged ledger.
- [x] #9 A `name` that holds a path separator or `..` fails, and no file is written outside the ledger's `assets/` folder. Check: a fast test: each name fails with its message, and a folder outside the checkout keeps its files.
- [x] #10 The tool accepts `attach`, `detach` and `replace`, with `id`, `file` and `name` as each one needs them, and its help names the three actions with their fields. Check: a fast test through the tool: each action runs, and the help holds the three action names and the fields.
- [x] #11 `extensions/backlog/README.md` and `extensions/backlog/skills/ledger/SKILL.md` describe the three operations, the folder rule and the returned link, and the README tells an attachment file write from a CLI task write. Check: read both files; each names `attach`, `detach`, `replace`, `assets/<task id>/` and the relative link, the image step of the skill names `attach`, and the README's account of a write holds both kinds.
- [x] #12 The rule at line 153 of `/workspace/AGENTS.md` and the step for an approved visual in both copies of `refine-task/references/ledger-write.md` and `visuals.md` tell an agent to use `attach` and no longer tell it to copy a file by hand. Check: read `/repo/data/agents/server/workspace/AGENTS.md`, `/repo/data/shared/skills/refine-task/references/ledger-write.md`, `/repo/data/shared/skills/refine-task/references/visuals.md`, `extensions/backlog/skills/refine-task/references/ledger-write.md` and `extensions/backlog/skills/refine-task/references/visuals.md`; each names `attach` and none tells an agent to copy a file by hand.
- [x] #13 A create from a linked worktree still commits in the main checkout. Check: the existing test that asserts it passes on the branch as it does on the base revision.
- [x] #14 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

An agent that puts a task note image in the ledger edits the ledger by hand. It copies the file to `backlog/assets/<task id>/`, adds it with `git add`, and commits it by name in the ledger checkout. `/workspace/AGENTS.md` allows this as an exception to "Never edit a file under `backlog/` by hand", because the `backlog` tool has no attachment action. The copy is easy to get wrong: the folder name, the checkout and the commit are three separate steps, and the commit is not the tool's.

**Why:** "For now, what I would do is allow copy to the assets folder and then create a follow-up task to create the proper attachment action. Because attachment action is more complicated, you need to create, delete, rename, etc." (the user, in the ULT-34.7 refinement). Success: an agent puts a screenshot on a task and links it with tool calls, and the ledger rule names that action instead of a hand copy.

### Outcome

The `backlog` tool attaches, detaches and replaces a task note file, commits the change in the checkout that holds the ledger, and answers `attach` and `replace` with the Markdown link for the note.

```
backlog {action: 'attach', id: 'ULT-86', file: '/tmp/playwright-cli/c203710-board.png', name: 'board-desktop.png'}
→ Ledger: attach ULT-86 - board-desktop.png in /repo/src/backlog; committed 1a2b3c4 in /repo/src on ulti-agent-main.
  Link: ../assets/ult-86/board-desktop.png

backlog {action: 'replace', id: 'ULT-86', file: '/tmp/playwright-cli/c203710-board-2.png', name: 'board-desktop.png'}
→ Ledger: replace ULT-86 - board-desktop.png in ...; committed 5d6e7f8 ...
  Link: ../assets/ult-86/board-desktop.png

backlog {action: 'detach', id: 'ULT-86', name: 'board-desktop.png'}
→ Ledger: detach ULT-86 - board-desktop.png in ...; committed 9a0b1c2 ...
```

### Approach

The three operations join the actions of the `backlog` tool, beside `create`, `edit` and `close`. Each one reuses the write path that every other write uses: it finds the ledger, runs one write at a time for that checkout, and commits only the paths that the write names. It fails for an unknown or an archived task, as the other writes fail. It writes the file in the ledger's `assets/<task folder>/`, where the folder is the task ID and an existing folder with the same letters in another case keeps its case. The ledger folder belongs to the checkout that the write commits, so no CLI option is needed.

### Scope

**Size:** one branch.

**Non-goals:**

- Do not show a task note image in the Backlog surface. Nothing serves the ledger's `assets/` folder to the page, so an image in a note stays out of the surface. A file endpoint for the surface is separate work.
- Do not add an attachment control to the board or to the task view.
- Do not add a rename operation. A wrong name is detached and attached again; `replace` keeps the name.
- Do not change how a note links its image: a relative Markdown link stays.
- Do not rename the asset folders that exist today with another case.

**Files:**

- `extensions/backlog/`: `server.ts` (the three actions and the tool help), `README.md` (the operations, the folder rule, and how an attachment write differs from a CLI task write), `skills/ledger/SKILL.md` (the action list and the step that links an image), `skills/refine-task/references/ledger-write.md` and `skills/refine-task/references/visuals.md` (the Visuals step), `test/server.test.ts` (the tests).
- `/repo` (the parent repository; the branch commits each file there by name, as ULT-34.7 did): `data/agents/server/workspace/AGENTS.md` (the rule that the user reads as `/workspace/AGENTS.md`), `data/shared/skills/refine-task/references/ledger-write.md` and `data/shared/skills/refine-task/references/visuals.md` (the user's copy of the same skill).

**Related tasks:**

- ULT-30 Extend the backlog tool with the read actions: it changes the same tool schema and the same README. Either task can go first, and neither decides anything for the other.

### Decisions

1. The operation set is add, remove and replace. Rename is out. [user]
2. An add of a name that the task's folder already holds fails and names the existing file; it never replaces it. Replace is its own operation. [user]
3. The rule in `/workspace/AGENTS.md` that allows the hand copy changes in this task, to name the attachment action. [user]

### Choices I made

- The action names are `attach`, `detach` and `replace`, one verb each, as `create`, `edit` and `close` are.
- An attachment name is one file name: a path separator or `..` fails the call.
- The source is an existing file, at an absolute path or at a path relative to the project root. Screenshots arrive from `/tmp`, outside the checkout.
- The default name is the source file's own name.
- Any file type is accepted and there is no size limit: the ledger already holds an HTML mockup beside its images.
- A new folder is named with the task ID as the ledger reports it. An existing folder with the same letters in another case keeps its case, so one task's files never split in two folders.
- The commit subjects keep the `edit` shape: `Ledger: attach <task> - <name>`, `Ledger: detach <task> - <name>`, `Ledger: replace <task> - <name>`.
- `attach` and `replace` answer with a second line, `Link: <path>`, where the path is the stored file relative to the ledger's `tasks` folder. `detach` answers without a link.
- A write that cannot commit puts the assets folder back as it was, as the record of a landing audit already restores its file.
- A target file that already has an uncommitted change fails before the tool writes, as the audit record does.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Triage 2026-12-09, checked at d3e5c0fd

Origin: #62703, "For now, what I would do is allow copy to the assets folder and then create a follow-up task to create the proper attachment action. Because attachment action is more complicated, you need to create, delete, rename, etc. Or we need to make decisions on how we want to allow those operations, so I will leave that for a follow-up task." Created in d0318cd05. Siblings: none.

Record: type none; no criteria and no plan; the 4 Definition of Done items are unchecked; no open points in the task.

Estimate: complexity 3, effort 3, uncertainty 4; one branch.
- The change stays in `extensions/backlog`, across 5 or more files: `server.ts`, `refs.ts`, `test/server.test.ts`, `README.md` and `skills/ledger/SKILL.md:36`, which tells an agent to follow the project instructions for the place of an image.
- The uncertainty of 4 comes from two points that need the user: the origin leaves the operation set open, and the question whether the copy rule in `/workspace/AGENTS.md` stays.

Claims tested:
- "The `backlog` tool commits only task files today.": false. Evidence: `sed -n 615,640p extensions/backlog/server.ts` prints `const paths = relative(checkout, root) || '.'` (line 631) and `touched` from `changedPaths` (line 638), so a write commits every path that the Backlog CLI changed under the ledger folder; `git show --stat 774cb99c6` prints only `backlog/milestones/m-3 - remote-server-ui.md`, under the `Ledger: add milestone` subject that `AddMilestoneAction` (`server.ts:513`) builds on the same `write`. The tool copies no file, so an image placed by hand is still not committed.
- "you need to create, delete, rename" (the attachment operations do not exist): holds. Evidence: `grep -rn 'attachment' extensions/backlog --include=*.ts --include=*.tsx --include=*.md` prints nothing, and `grep -n WRITE_ACTIONS extensions/backlog/server.ts` prints `679:const WRITE_ACTIONS = ['create', 'edit', 'close']`.
- "task note images live in `backlog/assets/<task id>/` in the ledger, linked relatively": holds. Evidence: `git ls-files backlog/assets` prints three files under `backlog/assets/ult-63/`, and line 135 of the ULT-63 task links `../assets/ult-63/git-panel-desktop.png`.
- "the exception in `/workspace/AGENTS.md`": holds. Evidence: `grep -n assets /workspace/AGENTS.md` prints `140:Use the `backlog` tool for writes it supports. ... Exception: copy a task note image to `backlog/assets/<task id>/`, link it relatively from the note, and commit it by name in the ledger checkout.`
- Title: the title claims less than the origin: it asks for one attachment action, and the origin adds create, delete and rename, and says the operations are still to be decided.

Paths checked: `extensions/backlog`.

Context:
- Today: the `backlog` tool writes with `create`, `edit` and `close` only, and each write commits the ledger paths that the Backlog CLI changed, on the branch of the checkout that holds the ledger (`extensions/backlog/server.ts:615`). The extension's actions are `board`, `task`, `location`, `createTask`, `archiveTask`, `addMilestone` and `removeMilestone` (`refs.ts:113`), and no action copies, deletes or renames a file.
- ULT-34.7 (Done) leaves the attachment action to this task: "Do not build an attachment action. The follow-up task owns it."
- Decided: "A follow-up task in `To refine` builds an attachment action for the `backlog` tool (create, delete, rename)." and "The follow-up task goes in milestone `m-0`, with no parent and no dependency." (ULT-34.7 notes, decisions 30 and 32).
- related: ULT-34.11, the write surface of the same tool; ULT-30, the action set of the same tool; ULT-34.7, the image folder and the copy rule.
- Milestone: m-0; it fits, because ULT-30 and ULT-34.11 work on the same tool in `extensions/backlog`, and ULT-34.7 decision 32 puts this task in m-0.

Questions for the user:
- Which operations must the attachment action allow: add only, or add, delete and rename? The origin names create, delete and rename, then leaves the operations to a decision.
- Does the copy rule in `/workspace/AGENTS.md` stay after the action lands? The description calls it a stopgap until this task lands, and the file holds it today.

Not checked: the user message 1163 in #62703 was not read, because the description names the conversation and quotes the message; the board's UI (`actions.tsx`, `web.tsx`) was not read for a place to add an image control; the create, delete and rename operations were not designed or tested.

## Refinement in progress, #203710

Decision (user, message 2184): the attachment action offers add, remove and replace. The user first chose "Add and remove" over add only, and added replace in a note: "So fail would be the best, but we should also have maybe an axiom for replace that replaces a name, so that way we have add, remove and replace." Rename is not in the set.

Decision (user, message 2184): an add of a name that already exists in the task's folder fails and names the existing file. It never replaces. A replace is its own operation.

Decision (user, message 2191): the rule in `/workspace/AGENTS.md` that allows the hand copy changes in this task, and the task records it in its Files list as usual instead of asking a question. The user's words: "Just mention it in the task as usual and the task will get dealt with." The file is `data/agents/server/workspace/AGENTS.md` in the parent repository.

Draft choices (my choice, no question): the action names `attach`, `detach` and `replace`; an attachment name is one bare file name; the source is an existing file at an absolute path or a path relative to the project root; the default name is the source file's name; any file type is accepted with no size limit; a new folder is named with the task ID as the ledger reports it, and an existing folder that matches the ID ignoring case keeps its case; the answer gives the relative link `../assets/<task folder>/<name>`.

Approved by the user on 2026-12-14 in #203710.

Rejected: add only, with no remove operation: a wrong or a stale image would have no way out through the tool. Rejected: a rename operation: a wrong name is detached and attached again, and `replace` covers the case that the origin called rename. Rejected: an add that replaces an existing name: it replaces a file without the caller choosing that name.

## Refinement review

One independent review, by the `refinement-review` agent, against this draft and the code. Every finding has a result.

Answered by the project:
1. Where the parent repository edit is recorded. Fixed: the Files list says the branch commits each parent file by name in `/repo`, and criterion 12 reads the text of each file.
2. `backlog/assets` means the configured ledger, not a project path. Fixed: the Approach and criteria 1, 3, 9 and 11 say "the ledger's `assets/` folder".
3. A task lookup alone does not prove the task is active. No change: criterion 8 already requires an archived task to fail.
4. A target with a pending change, and a replace with the same bytes. Fixed: both are cases of criterion 7, and the choices state the pending-change rule.
5. Criterion 13 must run on the base revision too. Fixed: it names the base revision.

Minor:
1. A diff path does not prove the commit content. Fixed: criterion 1 checks the bytes, that `HEAD` moved, and that the run is from a linked worktree.
2. A name equal to the source name hides a naming bug. Fixed: criterion 2 uses `name: 'board.png'` over `c203710-board.png`, and criterion 3 checks that the link resolves.
3. A refusal could hide an overwrite. Fixed: criterion 4 checks the bytes of the existing file and that `HEAD` did not move.
4. One operation per task state leaves the others unchecked. Fixed: criterion 8 runs all three against both states.
5. An unchanged checkout does not prove containment. Fixed: criterion 9 checks a folder outside the checkout.
6. Words in the help do not prove the schema accepts the fields. Fixed: criterion 10 runs each action through the tool.

The user:
1. The refine-task skill also tells agents to copy visuals by hand, in the bundled copy and in the user's copy. Fixed: both copies of `ledger-write.md` and `visuals.md` are in the Files list, and criterion 12 reads them.
2. The README describes every write as a CLI write. Fixed: criterion 11 requires the README to tell an attachment file write from a CLI task write.
3. A failed commit after the file changed. Fixed: the choices restore the folder as the audit record restores its file, and criterion 7's third case proves it.
4. Only `attach` was checked for the link, and a `detach` link would point at a deleted file. Fixed: the Outcome and criterion 3 give the link to `attach` and `replace` only.

Too much:
1. The Approach named the CLI task view. Fixed: it states only the requirements.
2. The exact commit subjects were repeated in the criteria. Fixed: the subjects stay in one line of the choices, and the criteria require the subject to name the operation, the task and the file.
3. A fixed count of one test per criterion. Fixed: each check reads "a fast test", which may share a fixture or a run.

Documentation check: the lasting decision is that an image enters the ledger through the tool's `attach` action, never by hand. It lands in the extension README, the ledger skill, the refine-task skill references and `/workspace/AGENTS.md`, each in the Files list with a criterion. No page under `src/docs/` describes the backlog tool's write surface, so no design document is missing. No milestone or dependency change.

## Implementation, #231993

Commits: src `7c06ee72e` (extensions/backlog: server.ts, test/server.test.ts, README.md, skills/ledger/SKILL.md, skills/refine-task/references/ledger-write.md, skills/refine-task/references/visuals.md); parent `1ed8abdc` (data/agents/server/workspace/AGENTS.md, data/shared/skills/refine-task/references/ledger-write.md, data/shared/skills/refine-task/references/visuals.md, and the src pointer).

Files list note: the parent commit changes the `src` submodule pointer to `7c06ee72e`, which holds the files listed under `extensions/backlog/`.

Failing run (before the code, with the new tests): `pnpm test --run extensions/backlog/test/server.test.ts -t "Backlog attachments"` at 22:56:50 on src base `aad5ff9de`: 14 failed. Each action fell through to edit ("An edit needs one of title, ...") and the help held no attach, detach or replace.
Passing run: `pnpm test --run extensions/backlog/` at 01:20:19: 141 passed in 8 files; `extensions/backlog/test/server.test.ts` 69 passed (47 base tests plus 22 new).
Checks: `pnpm exec vp check --no-fmt extensions/backlog` passed; `pnpm exec vp lint extensions/backlog/server.ts extensions/backlog/test/server.test.ts` passed.
Mutation: `pnpm test:mutation --mutate extensions/backlog/server.ts:2-3,622-622,687-687,698-698,722-861,978-985,989-989,1009-1009,1012-1012,1035-1046,1082-1090 --testFiles extensions/backlog/test/server.test.ts --ignoreStatic --force` (ranges from `git diff -U0 aad5ff9de` without test files): 165 mutants, 155 killed, 10 timeout, 0 survived, 0 no coverage, 0 errors. Triage of the 10 timeouts: all are on the tool description, the parameter descriptions and the action dispatch condition (server.ts:1009-1045, 1082). The report lists the slow full-server test "records the task it checked and emits it with the branch, through lineage" (#68) among their covering tests; the fast help test and the action tests assert those values; each timed-out mutant run took about 39 s. Cause: the slow test under load, not the mutant. `--force` was used because the incremental report held results from earlier development ranges and one ENOSPC error.

Acceptance criteria. Test file is `extensions/backlog/test/server.test.ts`, suite `Backlog attachments` unless named; all ran at src `7c06ee72e`.
1. `attaches a file from a linked worktree into the main checkout and leaves a pending change alone`: runs from a linked worktree on a temporary git checkout with a scripted CLI and one pending ledger change (work-9); asserts stored bytes, HEAD moved, subject `Ledger: attach WORK-1.2 - c203710-board.png`, commit name-only one path, pending change still uncommitted, worktree clean, answer ends `Link: ../assets/WORK-1.2/c203710-board.png`. Pass.
2. `keeps the case of an existing assets folder and takes the given name` and `takes the folder whose name matches the task ID ignoring case, not another folder or a file`: `name: 'board.png'` over `c203710-board.png` lands in `assets/work-1.2/board.png`, `readdir assets` is `['work-1.2']`, link `../assets/work-1.2/board.png`. Pass.
3. `answers attach and replace with the link relative to the ledger tasks folder`: both answers hold `../assets/work-1.2/board.png`, and the file reads through `join(dir, 'tasks', '../assets/work-1.2/board.png')`. Pass.
4. `refuses attach of an existing name, and detach or replace of a missing one`: asserts each message (`Task WORK-1.2 already has the file assets/work-1.2/board.png. Use replace to change it.`, `Task WORK-1.2 has no file assets/work-1.2/missing.png.`), bytes `Old.\n` kept, HEAD unmoved, status clean. Pass.
5. `detaches a file and commits only the deletion`: answer exact without `Link:`, file ENOENT, other file kept, `git ls-files` empty for the path, commit name-status one `D` path, subject `Ledger: detach WORK-1.2 - board.png`. Pass.
6. `replaces an existing file by its default name and commits the new bytes`: folder holds one file with `New.\n`, subject `Ledger: replace WORK-1.2 - board.png`, commit one path, link. Pass.
7. `refuses a replace with the same bytes and changes nothing`; `refuses to change a file that has an uncommitted change` (replace and detach); `refuses to attach over a file that git reports as deleted but not committed`; `puts the file back when git cannot commit a replace`; `puts the file back when git cannot commit a detach`; `removes a new file and its folder when git cannot commit an attach`; `keeps an existing assets folder and its files when git cannot commit an attach`; `changes nothing when git does not see the attachment change`. Each asserts the message names the reason, the assets folder state and HEAD unmoved. Pass.
8. `refuses every attachment operation for an unknown task and for an archived task`: all three operations against both states, messages `Task WORK-9 is not in the ledger.` and `Task WORK-1.3 is archived.`, no assets folder, HEAD unmoved, clean; also `reports a CLI failure that is not a missing task` and `keeps the cause of a missing task on the error`. Pass.
9. `refuses an attachment name with a path separator or ".." and writes nothing outside the ledger`: names `../keep.png`, `folder/board.png`, `folder\\board.png`, `..`, `a..b`, `bad\0name.png` for attach and `../keep.png` for detach and replace; message asserted; the folder outside the checkout keeps `keep.png`; no assets folder; HEAD unmoved. Pass.
10. `names attach, detach and replace with their fields in the tool help`: description holds `attach {id, file, name?}`, `detach {id, name}`, `replace {id, file, name?}`; action enum holds the three; id, file and name properties hold descriptions; `needs file for attach and replace, and name for detach`; every action runs through the tool in the other tests. Pass.
11. Read `extensions/backlog/README.md` and `extensions/backlog/skills/ledger/SKILL.md` at `7c06ee72e`: each names `attach`, `detach`, `replace`, `assets/<task id>/` and the relative link `../assets/<task id>/<name>`; the skill's image step names `attach`; the README separates a CLI task write from an attachment file write. Pass.
12. Read `data/agents/server/workspace/AGENTS.md`, `data/shared/skills/refine-task/references/ledger-write.md`, `data/shared/skills/refine-task/references/visuals.md` at parent `1ed8abdc`, and `extensions/backlog/skills/refine-task/references/ledger-write.md` and `visuals.md` at `7c06ee72e`: each names `attach`; none tells an agent to copy a file by hand. These are the branch worktree paths of the `/repo/data/...` paths, which the branch lands into `/repo`. Pass.
13. Existing test `writes a task created in a linked worktree into the main checkout, committed on its branch`: passes on the branch (part of the 69 passing tests) and on base `aad5ff9de` in a detached worktree (`vitest run extensions/backlog/test/server.test.ts -t "writes a task created in a linked worktree"`: 1 passed of 47 in the file). Pass.
14. Review: pending.

Drift from the plan:
- The shared write path's no-change error reads `The write produced no change to commit.` (it was `The task edit produced no change to commit.`); attachments use the same path. Covered by `changes nothing when git does not see the attachment change`.
- `WriteRequest.run` receives the checkout path too, so an attachment checks the target's pending git change inside the write queue.
- The attachment rollback runs in `attachmentWrite`'s catch, outside the write queue, as `recordAudit`'s restore does; the plan named that restore.
- The parent overlay README `data/shared/skills/refine-task/README.md` still records the copy's changes without the two edited reference files. It is not in the Files list, so this branch leaves it.

## Review follow-up evidence, #231993

The review (#238026) of parent `459213ab..1ed8abdc` and src `aad5ff9de..7c06ee72e` returned NEEDS CHANGES. The fixes are parent `04d291c2` and src `bc1f77349`. The evidence below replaces the earlier counts.

Failing run for each final test: the final `extensions/backlog/test/server.test.ts` on base `aad5ff9de` in a detached worktree of the src repository: 30 of 30 tests in `Backlog attachments` fail. Each fails because the action falls through to edit ("An edit needs one of title, description, type, priority, milestone, status, assignee, notes, plan, labels, deps, acceptanceCriteria or parent") or, for the help test, because the description holds no `attach {id, file, name?}`. The failing assertion of each test is the assertion its criterion names: the stored bytes, the commit path, the message, the link, or the help text. The existing linked-worktree create test passes on the base revision with the final test file (1 passed of 79 in the file), which is criterion 13.
Passing run: `pnpm test --run extensions/backlog/` at 02:31:34: 151 passed in 8 files; `extensions/backlog/test/server.test.ts` 79 passed.
Checks: `pnpm exec vp check --no-fmt extensions/backlog` passed; `pnpm exec vp lint extensions/backlog/server.ts extensions/backlog/test/server.test.ts` passed.
Mutation: `pnpm test:mutation --mutate extensions/backlog/server.ts:2-3,622-622,628-629,634-636,639-643,694-700,711-714,725-732,734-734,745-932,1049-1056,1060-1060,1080-1080,1083-1083,1106-1117,1153-1161 --testFiles extensions/backlog/test/server.test.ts --ignoreStatic` (fresh report, ranges from `git diff -U0 aad5ff9de` without test files): 265 mutants, 264 killed, 0 survived, 0 no coverage, 0 errors, 0 timeout, 1 ignored static mutant. The ignored static mutant is the `attachmentLink` arrow at `server.ts:812`; `answers attach and replace with the link relative to the ledger tasks folder` and `encodes a name with a space or a hash in the link it returns` assert its value.

What the fixes changed for the criteria:
- Criterion 3: the link keeps the plain relative path for a simple name and percent-encodes a space or a `#`; `encodes a name with a space or a hash in the link it returns` reads the stored file through `decodeURIComponent` of the returned link from the tasks folder.
- Criterion 7: restoration now runs inside the write queue, removes only the folders the call made, keeps a detached file's mode, and ignores an aborted signal for its git reset. The same three cases of the criterion plus a write the folder refuses, a write git does not see, and a task write whose commit fails are covered.
- Criterion 9: the tool reads the ledger root and the task folder without following a link, refuses a linked assets folder, a linked target and a non-regular target, and creates a new file with an exclusive write. `refuses a linked assets folder and a linked target file` and `reports a write that the folder refuses and changes nothing` cover the cases.
- Criterion 10: the default name from the source is validated, `.` is refused, and a name or source path that starts with a hyphen is allowed. `needs file for attach and replace, and name for detach` and `takes a source path and a name that start with a hyphen` cover the cases.
- Criterion 12: the workspace rule and the shared refine-task references are unchanged from parent `1ed8abdc`; the read-back of all five files still holds.

Review findings and their fixes: recorded in the Review section below.

## Second review round evidence, #231993

The follow-up review (#238026) of parent `1ed8abdc..04d291c2` and src `7c06ee72e..bc1f77349` returned NEEDS CHANGES. The fixes are parent `b38752a0` and src `9d71fbbca`.

Failing runs for the hardening tests: the final `extensions/backlog/test/server.test.ts` on the reviewed tip `7c06ee72e` in a detached worktree: 12 of 35 tests in `Backlog attachments` fail, each with the assertion its criterion names: `takes a source path and a name that start with a hyphen, and a name of only spaces` (file must not start with "-"), `encodes a name with a space, a hash or a parenthesis in the link it returns` (no encoded link), `refuses attach of an existing name...` (no EEXIST cause), `refuses a linked assets folder and a linked target file` (write proceeds), `refuses a linked task folder` (promise resolves), `keeps a committed file when the commit ID lookup fails` (file removed), `keeps the permissions of a file that a failed detach puts back` (420 instead of 493), `keeps the folders that it did not make...` (folder removed), `refuses a literal wildcard name only against its own path` (wildcard matched the pending sibling), `reports a missing CLI instead of a missing task` (task message), `changes nothing when git does not see the attachment change` (other message), `needs file for attach and replace, and name for detach` (dot name accepted). 23 of 35 pass there. On base `aad5ff9de` all 35 fail because the actions do not exist. The existing linked-worktree create test passes on base `aad5ff9de` (1 passed of 88 in the file).
Passing run: `pnpm test --run extensions/backlog/` at 02:49:49: 160 passed in 8 files; `extensions/backlog/test/server.test.ts` 88 passed.
Checks: `pnpm exec vp check --no-fmt extensions/backlog` passed; `pnpm exec vp lint extensions/backlog/server.ts extensions/backlog/test/server.test.ts` passed.
Mutation: `pnpm test:mutation --mutate extensions/backlog/server.ts:2-3,622-622,628-629,634-636,639-643,694-694,696-736,738-739,744-939,1056-1063,1067-1067,1087-1087,1090-1090,1113-1124,1160-1168 --testFiles extensions/backlog/test/server.test.ts --ignoreStatic` (fresh report, ranges from `git diff -U0 aad5ff9de` without test files): 318 mutants, 314 killed, 0 survived, 0 no coverage, 0 errors, 0 timeout, 4 ignored. The ignored mutants are the stdout fallback string literals at `server.ts:699` (disabled with the reason that an output-less run's subject ignores the text) and the static arrows `linkSegment` and `attachmentLink` at `server.ts:816` and `820`; `answers attach and replace with the link relative to the ledger tasks folder` and `encodes a name with a space, a hash or a parenthesis in the link it returns` assert their values.

Second-round findings and their fixes:
- P1 linked task folder: `attachmentFolder` now also refuses a symbolic link whose name matches the task ID ignoring case, before any write. Test: `refuses a linked task folder`. `ignores a linked entry that is not the task folder` shows an unrelated link does not stop the attach.
- P1 restore around every pre-commit step: `write` wraps the run, the status check after it, the no-change check, the git add and the commit in one handler that calls `restore` inside the serial queue; a commit that succeeded is not undone by the later `rev-parse`; a git add failure keeps its own error. Tests: `puts the file back when git status fails after the write`, `puts the file back when git staging fails`, `keeps a committed file when the commit ID lookup fails`, `reports a git status failure after the write with its own reason`, `reports a git add failure with its own reason`, plus the commit-failure tests.
- P2 folder cleanup before mkdir: the attach restore is registered before `mkdir`. A failure between creating `assets/` and creating the task folder cannot be produced on this filesystem without a fault injector, because `mkdir` with `recursive` creates both folders in one call; the EACCES test and the commit-failure test show that created folders are removed and pre-existing ones are kept.
- P2 parentheses: `linkSegment` encodes `(` and `)` as well as the characters `encodeURIComponent` handles. Test: `encodes a name with a space, a hash or a parenthesis in the link it returns`.
- P2 test evidence: the failing runs above record the 12 hardening tests on the reviewed tip and all 35 on the base; the same tests pass on the new tip (88 in the file, 160 in the folder).
- P3 real git in the argument tests: no change.
- Scope decisions: the `src` pointer stays, as the project rules require the parent branch to record the src tip; the tool rejects only an empty name or source path, so a name of spaces is accepted; the task-write no-change error is unchanged; a git add failure keeps its own error.

Review findings and their fixes: recorded in the Review section below.

## Third review round evidence, #231993

The second follow-up review (#238026) of parent `04d291c2..b38752a0` and src `bc1f77349..9d71fbbca` returned NEEDS CHANGES. The fixes are parent `af536c09` and src `ecd21c087`.

Failing runs with the final `extensions/backlog/test/server.test.ts` in detached worktrees:
- On `bc1f77349`: 5 of 37 `Backlog attachments` tests fail: `takes a source path and a name that start with a hyphen, and a name of only spaces`, `encodes a name with a space, a hash or a parenthesis in the link it returns`, `refuses a linked task folder`, `puts the file back when git status fails after the write` (the corrected test fails there because the file stays after the status failure), and `keeps the commit and the file when git reports an error after it made the commit`. 32 pass.
- On `7c06ee72e`: 13 of 37 fail (the list above plus `refuses attach of an existing name...`, `refuses a linked assets folder and a linked target file`, `keeps a committed file when the commit ID lookup fails`, `keeps the permissions of a file that a failed detach puts back`, `keeps the folders that it did not make...`, `refuses a literal wildcard name only against its own path`, `reports a missing CLI instead of a missing task`, `changes nothing when git does not see the attachment change`, `needs file for attach and replace, and name for detach`). 24 pass.
- On base `aad5ff9de`: all 37 fail because the actions do not exist. The existing linked-worktree create test passes on base (1 passed of 92 in the file).
Passing run on the fixed tip: `pnpm test --run extensions/backlog/` at 03:25:44: 164 passed in 8 files; `extensions/backlog/test/server.test.ts` 92 passed.
Checks: `pnpm exec vp check --no-fmt extensions/backlog` passed; `pnpm exec vp lint extensions/backlog/server.ts extensions/backlog/test/server.test.ts` passed.
Mutation: `pnpm test:mutation --mutate extensions/backlog/server.ts:2-3,622-622,628-629,634-636,639-643,672-675,698-699,701-762,764-765,770-964,1081-1088,1092-1092,1112-1112,1115-1115,1138-1149,1185-1193 --testFiles extensions/backlog/test/server.test.ts --ignoreStatic` (fresh report, ranges from `git diff -U0 aad5ff9de` without test files): 363 mutants, 358 killed, 1 timeout, 0 survived, 0 no coverage, 0 errors, 4 ignored. The timed-out mutant is the empty-string check in `attachmentSource` at `server.ts:786` replaced with a literal; applied by hand, the fast test `needs file for attach and replace, and name for detach` fails on it in about one second, so the timeout came from the slow full-server test in its covering list under a loaded machine. The ignored mutants are the disabled stdout fallback StringLiteral at `server.ts:705` and the static arrows `rawRun`, `linkSegment` and `attachmentLink` at `server.ts:673`, `844` and `848`; the tests that assert them are `keeps the commit and the file when git reports an error after it made the commit` and the restore tests for `rawRun`, and `answers attach and replace with the link relative to the ledger tasks folder` and `encodes a name with a space, a hash or a parenthesis in the link it returns` for the link arrows.

Third-round findings and their fixes:
- P1 commit outcome: `write` records HEAD before the write and, when `git commit` rejects, reads HEAD again through `rawRun` (no caller signal). If HEAD moved, the commit is kept and the file is not put back. Test: `keeps the commit and the file when git reports an error after it made the commit`; `reports the commit failure when git cannot read HEAD after it` covers the failed commit with a failed HEAD read.
- P2 status test: `puts the file back when git status fails after the write` now fails the third status call (after the write), records the file content seen at that moment, asserts the content was there, and asserts the file is gone afterwards. It fails on `bc1f77349` and passes on the fixed tip.
- P2 exact path and folders: `changedPaths` lists untracked files individually (`-uall`), the reported path must equal the named file again, and a path that is now a folder is left out of staging. Test: `does not commit files under a folder at the task path`.
- P2 link beside a real folder: `attachmentFolder` returns the real folder that matches ignoring case before it checks a link, and checks only a non-folder entry when no real folder matches. Test: `uses the real task folder beside a link with another case`.
- P2 mutation exclusion: the type check and the fallback are on separate lines, and the disable directive sits only on the fallback line, so the StringLiteral mutant of the type check runs again and is killed; only the unobservable fallback is disabled.
- P3 real git in the argument tests: no change.

## Fourth review round evidence, #231993

The review of the previous tip by #242338 (parent `459213ab..af536c09`, src `aad5ff9de..ecd21c087`) returned NEEDS CHANGES with three P2 findings and P3 notes. The fixes are parent `6c297327` and src `41bb4d3e0`.

Failing runs with the final test file (97 tests in `extensions/backlog/test/server.test.ts`):
- On the reviewed tip `9d71fbbca` in a detached worktree: 7 of 97 fail, 90 pass. The failures are `writes the first commit in a repository with no commit yet`, `reports a commit failure in a repository with no commit yet`, `keeps the commit and the file when git reports an error after it made the commit`, `keeps the commit when it cannot read its ID after the commit moved HEAD`, `keeps the commit when the caller aborts after it moved HEAD`, `changes nothing when git does not see the attachment change` (message text), and `does not commit files under a folder at the task path`.
- On base `aad5ff9de`: all 39 tests in `Backlog attachments` fail because the actions do not exist; the existing linked-worktree create test passes on base.
Passing run on the fixed tip: `pnpm test --run extensions/backlog/` at 04:31:13: 169 passed in 8 files; `extensions/backlog/test/server.test.ts` 97 passed.
Checks: `pnpm exec vp check --no-fmt extensions/backlog` passed; `pnpm exec vp lint extensions/backlog/server.ts extensions/backlog/test/server.test.ts` passed.
Mutation: `pnpm test:mutation --mutate extensions/backlog/server.ts:2-3,622-622,628-631,636-638,641-645,674-677,700-705,707-769,771-772,777-972,1089-1096,1100-1100,1120-1120,1123-1123,1146-1157,1193-1201 --testFiles extensions/backlog/test/server.test.ts --ignoreStatic` (fresh run at 04:19:28 over the ranges from `git diff -U0 aad5ff9de` without test files, then the incremental rerun at 04:30:08 after the last test was added; 354 of 369 reused): 369 mutants, 364 killed, 0 survived, 0 no coverage, 0 errors, 0 timeout, 5 ignored. The ignored mutants are the static arrows `rawRun`, `linkSegment` and `attachmentLink` at `server.ts:675`, `851` and `855`, and two disabled StringLiteral mutants at `server.ts:703` (the missing-HEAD sentinel) and `710` (the output-less run stdout fallback). The fresh run's single survivor (`committed = false` at `server.ts:756`) was killed by the new commit-ID lookup test. The earlier timeout was the mutant at `server.ts:786`, column 44, replacing the empty-string comparison `''` in `attachmentSource` with `"Stryker was here!"`; applied by hand, the fast test `needs file for attach and replace, and name for detach` failed on it in about one second, so the timeout came from the slow full-server test under load. The three fresh dry runs at 03:41, 03:48 and 03:57 failed because the slow full-server test exceeded 30 s on a host loaded by other work; the run at 04:19 succeeded with a 28 s dry run.

Fourth-round findings and their fixes:
- P2 write in a repository with no commit yet: `write` reads HEAD through `.then((sha) => sha.trim(), () => '')` (the sentinel is disabled as its exact text cannot matter). Tests: `writes the first commit in a repository with no commit yet` and `reports a commit failure in a repository with no commit yet`.
- P2 cleanup ignores the caller signal: tests `puts the file back when the caller aborts during a failed commit` and `keeps the commit when the caller aborts after it moved HEAD` pass an `AbortSignal` that aborts around the commit, and the `exec` mock rejects any git call whose options hold an aborted signal. The first asserts the file and index are restored; the second asserts the commit made before the abort is kept and its ID is read without the signal.
- P2 test evidence: the runs on `9d71fbbca` above cover every test added in `ecd21c087` and `41bb4d3e0`.
- P3 commit ID lookup after a kept commit: `committed = true` is set before the short-ID lookup; test `keeps the commit when it cannot read its ID after the commit moved HEAD`.
- P3 attachment no-change message: `WriteRequest.empty` lets the attachment say `The attachment produced no change to commit.` while task writes keep `The task edit produced no change to commit.` The test `changes nothing when git does not see the attachment change` and the branch-start tests cover both.
- P3 timeout disposition: recorded with the exact mutant above.
- P3 restore error masking, undo-before-mkdir test gap and real git in the argument tests: no change (non-blocking).

Decisions in the diff that the reviewer listed, with the reasons:
- `changedPaths` uses `-uall` and literal pathspecs for every write: untracked files are listed individually so a directory entry cannot hide a descendant, and a wildcard name matches only itself. Existing task-write tests pass unchanged.
- `write` records HEAD before the write and reports success when a rejected commit moved HEAD for every write: a commit that exists is reported as made, never undone.
- A path that is now a folder is left out of staging for every write: adding a directory path stages the files under it.
- Link segments are percent-encoded, including parentheses: the returned path is the relative link for a Markdown note.
- Names refuse `.`, `\` and NUL and `..` anywhere: it keeps every stored file inside the task's folder.
- `replace` and `detach` refuse a non-regular target, and an attachment no-change message names the attachment: it keeps a write inside `assets/` and names the reason.
- The `Stryker disable` directive is limited to two string sentinels whose text is unobservable, each with a stated reason.

## P3 hand checks after the final review

- Test `uses the real task folder beside a link with another case`: the order of readdir decides which entry the old code found, so the test passes on old code when the real folder comes first; recorded as a known non-blocking limit (P3 A).
- `HEAD` read errors: the empty sentinel treats any failed `git rev-parse HEAD` as no commit yet; recorded as non-blocking (P3 B).
- On `ecd21c087` with the final test file, both no-commit tests fail with `Command failed: git rev-parse HEAD` (`writes the first commit in a repository with no commit yet` and `reports a commit failure in a repository with no commit yet`).
- Hand swap of `rawRun` to `source.run` in the cleanup and the HEAD checks: both abort tests fail (`puts the file back when the caller aborts during a failed commit` leaves `AD backlog/assets/work-1.2/board.png`; `keeps the commit when the caller aborts after it moved HEAD` rejects with `git could not commit it`). The source was restored to `rawRun`.

## Review

Review, #238026 (openai-codex/gpt-6.2-sol), range 459213ab..1ed8abdc (src aad5ff9de..7c06ee72e): NEEDS CHANGES
- [P1] A symbolic link could send a write outside `assets/`: fixed in bc1f77349 (readdir types, regular-file check, exclusive create), extended in 9d71fbbca (assets folder, task folder, real folder wins) and ecd21c087 (folders listed with -uall, folder path left out of staging).
- [P1] Restoration outside the write queue, cancelled cleanup, `rev-parse` after a commit: fixed in bc1f77349, moved inside the queue in 9d71fbbca, commit outcome checked in ecd21c087, signal-free cleanup proven in 41bb4d3e0.
- [P2] Restoration state (folders it did not make, detach mode): fixed in bc1f77349 and 9d71fbbca.
- [P2] Name and path rules (dot, default name, leading hyphen, spaces): fixed in bc1f77349, 9d71fbbca and 41bb4d3e0.
- [P2] Git wildcard paths: fixed in bc1f77349; folder path handling in ecd21c087.
- [P2] Markdown link encoding: fixed in bc1f77349; parentheses in 9d71fbbca.
- [P2] Missing CLI reported as a missing task: fixed in bc1f77349.
- [P2] Test evidence and mutation timeouts: failing runs recorded on base, 7c06ee72e, bc1f77349, 9d71fbbca and ecd21c087; mutation runs recorded with the one timeout explained at 41bb4d3e0.
- [P3] Argument tests start real git: no change.

Review follow-up, #238026, range 1ed8abdc..04d291c2 (src 7c06ee72e..bc1f77349): NEEDS CHANGES
- [P1] Linked task folder accepted: fixed in 9d71fbbca and ecd21c087.
- [P1] A status failure after the file change left the change; cleanup for git add and commit: fixed in 9d71fbbca and ecd21c087.
- [P2] Cleanup registered before folder creation: fixed in 9d71fbbca; the fault-injection gap stays P3.
- [P2] Parentheses in the link: fixed in 9d71fbbca.
- [P2] Test evidence for the hardening tests: recorded in 9d71fbbca and completed in 41bb4d3e0.
- [P2] Mutation exclusion too broad: fixed in 9d71fbbca (type check and fallback on separate lines; only the two unobservable string sentinels disabled with reasons).

Review follow-up, #238026, range 04d291c2..b38752a0 (src bc1f77349..9d71fbbca): NEEDS CHANGES
- [P1] A commit that moved HEAD and then rejected was undone: fixed in ecd21c087 (HEAD compared through rawRun), extended in 41bb4d3e0 (no commit yet, commit-ID lookup failure).
- [P2] The status-failure test failed before the write: fixed in ecd21c087 (fails the status call after the write and asserts the file was there).
- [P2] Exact-path check removed and a folder at the named path staged descendants: fixed in ecd21c087.
- [P2] A link beside a real task folder: fixed in ecd21c087.
- [P2] Failing-run evidence for the tests added there: recorded on 9d71fbbca in 41bb4d3e0.
- [P3] `-uall` and literal pathspecs, success reporting for a moved-HEAD rejected commit, folder exclusion: implementation choices recorded above with reasons; they satisfy criteria 1, 7 and 9.
#238026 hit its model usage limit during the fourth round; review continued in #242338.

Review, #242338 (anthropic/claude-sonnet-5-5), range 459213ab..af536c09 (src aad5ff9de..ecd21c087): NEEDS CHANGES
- [P2] `git rev-parse HEAD` before every write failed in a repository with no commit yet: fixed in 41bb4d3e0.
- [P2] No test showed that cleanup ignores the caller signal: fixed in 41bb4d3e0 (two abort tests and a mock that rejects aborted git calls).
- [P2] Failing-run evidence for the tests added in ecd21c087: fixed in 41bb4d3e0 (run on 9d71fbbca: 7 of 97 fail, each named).
- [P3] Commit-ID lookup failure after a kept commit: fixed in 41bb4d3e0.
- [P3] Attachment no-change message: fixed in 41bb4d3e0 (`WriteRequest.empty`).
- [P3] Timeout mutant named exactly: fixed in 41bb4d3e0.
- [P3] Restore error masking, undo-before-mkdir test gap, real git in argument tests: no change, non-blocking.

Review follow-up, #242338, range af536c09..6c297327 (src ecd21c087..41bb4d3e0): APPROVED
- No P0 to P2 findings. P3 A (link-choice test order), B (HEAD read errors treated as no commit yet) and the earlier P3s stay non-blocking. P3 C and D were closed by the runs in the P3 hand checks section above.
Decisions: the write-path choices listed above (literal and -uall pathspecs, moved-HEAD success, folder exclusion, encoded link, name rules, non-regular target refusal, two Stryker disable directives) stay, because the approved criteria require a safe write that changes nothing on failure, a Markdown link, and no write outside `assets/`.

## Merge of main before resubmission, #231993

The first submit of `6c29732` passed landing audit #243833 (criteria 1-13 met) and was not landed because main had moved and the `src` pointer conflicted (main is `52b0222c`, src `f6cbe4ce`). Main also added `data/agents/assist/workspace/.ultimate/skills/meal-log/`.

Resolution: in the src worktree, merged src main `e65a2767f` (includes `f6cbe4ce`) into the branch: src tip `726b92087`. In the parent worktree, merged `main` and set the `src` pointer to `726b92087`: parent tip `67df892b`. No conflicts beyond the `src` pointer; main changed nothing under `extensions/backlog/`.

Checks after the merge at src `726b92087`: `pnpm test --run extensions/backlog/` at 04:35:51: 169 passed in 8 files; `pnpm exec vp check --no-fmt extensions/backlog` passed; `pnpm exec vp lint extensions/backlog/server.ts extensions/backlog/test/server.test.ts` passed. The task code and docs are unchanged from `41bb4d3e0`; the earlier failing runs and the mutation run still cover them.

Review follow-up, #242338, range 6c297327..67df892b (src 41bb4d3e0..726b92087): APPROVED
- The src merge parents are 41bb4d3e0 and e65a2767f (source main); git diff 41bb4d3e0..726b92087 under extensions/backlog is empty and the merge result is main plus the six task files.
- The parent merge parents are 6c297327 and 52b0222c (main); its src pointer is 726b92087, the task documents are unchanged from 6c297327, and the diff against main holds only data/agents/server/workspace/AGENTS.md, the two refine-task reference files and src.
- No new findings. The review of #242338 now covers parent 459213ab..67df892b and source aad5ff9de..726b92087.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-15T04:35:13Z

---

Landing audit #243833 checked 6c29732: passed.
- Criterion 1: met. Src commit 41bb4d3e0 records the passing run at 04:31:13 of `pnpm test --run extensions/backlog/`, 97 passed in `extensions/backlog/test/server.test.ts`, which holds `attaches a file from a linked worktree into the main checkout and leaves a pending change alone`. The test runs from a linked worktree with the scripted CLI and one pending ledger change, and asserts the stored bytes, the moved HEAD, the one-path commit and the pending change.
- Criterion 2: met. Test `keeps the case of an existing assets folder and takes the given name` gives `name: 'board.png'`, asserts `assets/work-1.2/board.png` holds the bytes and `readdir(assets)` is `['work-1.2']`. It passes in the 04:31:13 run recorded in 41bb4d3e0.
- Criterion 3: met. Test `answers attach and replace with the link relative to the ledger tasks folder` asserts both answers hold `../assets/work-1.2/board.png` and reads the stored file through `join(dir, 'tasks', '../assets/work-1.2/board.png')`. It passes in the 04:31:13 run recorded in 41bb4d3e0.
- Criterion 4: met. Test `refuses attach of an existing name, and detach or replace of a missing one` asserts each of the three messages, that the existing file keeps `Old.\n`, that HEAD did not move and that git status is clean. It passes in the 04:31:13 run recorded in 41bb4d3e0.
- Criterion 5: met. Test `detaches a file and commits only the deletion` asserts the file is gone (ENOENT), absent from `git ls-files`, the commit holds only the `D` path, and the subject is `Ledger: detach WORK-1.2 - board.png`. It passes in the 04:31:13 run recorded in 41bb4d3e0.
- Criterion 6: met. Test `replaces an existing file by its default name and commits the new bytes` asserts `readdir(folder)` is `['board.png']`, the bytes are `New.\n`, the commit holds that one path and the subject is `Ledger: replace WORK-1.2 - board.png`. It passes in the 04:31:13 run recorded in 41bb4d3e0.
- Criterion 7: met. Tests `refuses a replace with the same bytes and changes nothing`, `refuses to change a file that has an uncommitted change` and `puts the file back when git cannot commit a replace`, with `puts the file back when git cannot commit a detach`, `removes a new file and its folder when git cannot commit an attach` and `keeps an existing assets folder and its files when git cannot commit an attach`, assert the message, the restored folder state and an unmoved HEAD. All pass in the 04:31:13 run recorded in 41bb4d3e0.
- Criterion 8: met. Test `refuses every attachment operation for an unknown task and for an archived task` runs attach, detach and replace against WORK-9 and WORK-1.3, asserts `Task WORK-9 is not in the ledger.` and `Task WORK-1.3 is archived.`, and asserts no assets folder, an unmoved HEAD and a clean status. It passes in the 04:31:13 run recorded in 41bb4d3e0.
- Criterion 9: met. Test `refuses an attachment name with a path separator or ".." and writes nothing outside the ledger` names `../keep.png`, `folder/board.png`, `folder\\board.png`, `..`, `a..b` and `bad\0name.png`, asserts the message, asserts the outside folder keeps `keep.png`, and asserts no assets folder and an unmoved HEAD. It passes in the 04:31:13 run recorded in 41bb4d3e0.
- Criterion 10: met. Test `names attach, detach and replace with their fields in the tool help` asserts the description holds `attach {id, file, name?}`, `detach {id, name}` and `replace {id, file, name?}`, and the action enum and field descriptions name the three actions. The other tests run each action through the tool. It passes in the 04:31:13 run recorded in 41bb4d3e0.
- Criterion 11: met. I read `extensions/backlog/README.md` and `extensions/backlog/skills/ledger/SKILL.md` at 41bb4d3e0. Each names `attach`, `detach`, `replace`, `assets/<task id>/` and the relative link `../assets/<task id>/<name>`. The skill's image step names `attach`, and the README section `Writing through the tool` tells an attachment write (no task field, no CLI for the file) from a CLI task write.
- Criterion 12: met. I read `data/agents/server/workspace/AGENTS.md`, `data/shared/skills/refine-task/references/ledger-write.md` and `visuals.md` at tip 6c297327, and `extensions/backlog/skills/refine-task/references/ledger-write.md` and `visuals.md` at 41bb4d3e0. Each names `attach`, and none tells an agent to copy a file by hand. The rule that the criterion calls the rule at line 153 is the `backlog` write rule, now at line 159 of the workspace file.
- Criterion 13: met. The existing test `writes a task created in a linked worktree into the main checkout, committed on its branch` passes in the 04:31:13 branch run recorded in 41bb4d3e0. Src commit 7c06ee72e records its passing run on base revision aad5ff9de (1 passed of 47 in the file).
- Criterion 14: met. The Review sections cover up to the tip: `Review, #242338` range `459213ab..af536c09` and `Review follow-up, #242338` range `af536c09..6c297327` (src `ecd21c087..41bb4d3e0`), which returned APPROVED with no P0 to P2 findings. Every earlier P0 to P2 finding names `fixed in <commit>` with commits in the range to the tip: 7c06ee72e, bc1f77349, 9d71fbbca, ecd21c087 and 41bb4d3e0. The one `no change` result is a P3 note.

---

author: landing-audit
created: 2026-12-15T04:37:59Z

---

Landing audit #243833 checked 67df892: blocked.
- Criterion 1: met. Kept from this conversation's verdict at 6c297327 (landing audit #243833). I compared the test and server files: `git diff 41bb4d3e0..726b92087 -- extensions/backlog` is empty, so the test `attaches a file from a linked worktree into the main checkout and leaves a pending change alone` is unchanged. The new merge section of the task notes records the passing run at 726b92087 (169 passed in 8 files, 169 in the file at 97).
- Criterion 2: met. Kept from this conversation's verdict at 6c297327 (landing audit #243833). The test file is identical at 726b92087, and the test `keeps the case of an existing assets folder and takes the given name` still passes in the run recorded at 726b92087 in the merge section of the task notes.
- Criterion 3: met. Kept from this conversation's verdict at 6c297327 (landing audit #243833). The test file and server code are identical at 726b92087; the test `answers attach and replace with the link relative to the ledger tasks folder` passes in the run recorded at 726b92087.
- Criterion 4: met. Kept from this conversation's verdict at 6c297327 (landing audit #243833). The test file is identical at 726b92087, and the test `refuses attach of an existing name, and detach or replace of a missing one` passes in the run recorded at 726b92087.
- Criterion 5: met. Kept from this conversation's verdict at 6c297327 (landing audit #243833). The test file and server code are identical at 726b92087; the test `detaches a file and commits only the deletion` passes in the run recorded at 726b92087.
- Criterion 6: met. Kept from this conversation's verdict at 6c297327 (landing audit #243833). The test file and server code are identical at 726b92087; the test `replaces an existing file by its default name and commits the new bytes` passes in the run recorded at 726b92087.
- Criterion 7: met. Kept from this conversation's verdict at 6c297327 (landing audit #243833). The test file and server code are identical at 726b92087; the replace, pending-change and commit-failure tests named there pass in the run recorded at 726b92087.
- Criterion 8: met. Kept from this conversation's verdict at 6c297327 (landing audit #243833). The test file is identical at 726b92087; the test `refuses every attachment operation for an unknown task and for an archived task` passes in the run recorded at 726b92087.
- Criterion 9: met. Kept from this conversation's verdict at 6c297327 (landing audit #243833). The test file and server code are identical at 726b92087; the test `refuses an attachment name with a path separator or ".." and writes nothing outside the ledger` passes in the run recorded at 726b92087.
- Criterion 10: met. Kept from this conversation's verdict at 6c297327 (landing audit #243833). The test file and server code are identical at 726b92087; the help test and the tool-run tests pass in the run recorded at 726b92087.
- Criterion 11: met. Kept from this conversation's verdict at 6c297327 (landing audit #243833). `extensions/backlog/README.md` and `extensions/backlog/skills/ledger/SKILL.md` are identical at 726b92087 (`git diff 41bb4d3e0..726b92087 -- extensions/backlog` is empty).
- Criterion 12: met. Kept from this conversation's verdict at 6c297327 (landing audit #243833). The three parent data files are identical at 67df892b, and the two src reference files are identical at 726b92087.
- Criterion 13: met. Kept from this conversation's verdict at 6c297327 (landing audit #243833). The existing test `writes a task created in a linked worktree into the main checkout, committed on its branch` is unchanged and passes in the run recorded at 726b92087; src commit 7c06ee72e records its passing run on base aad5ff9de.
- Criterion 14: unmet. The last reviewed range is `Review follow-up, #242338, range af536c09..6c297327 (src ecd21c087..41bb4d3e0)`, which ends at the previous tip. The submitted tip is 67df892b. Commits follow the last reviewed tip: parent merge 67df892b, src merge 726b92087, and the src main tip e65a2767f that the merge brings in. No Review section in the task notes covers these commits.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as a510f27688584e63663f9389bb9a97176fd8601b on main (#30170), 7 commits.

The backlog tool now has attach, detach and replace for task note files. It writes one file in the ledger's assets/<task id>/ folder, commits that path in the checkout that holds the ledger, restores the folder and index when a write cannot commit, and answers attach and replace with the Markdown link. The workspace rule, both copies of the refine-task references, the extension README and the ledger skill name attach instead of a hand copy. The merge of main left the extension code, tests and docs unchanged from the reviewed content, and the task notes record a passing run at src 726b92087 (169 passed in 8 files) with checks and lint passing. The review ranges now end at the submitted tip through the follow-up record for 6c297327..67df892b. Three P3 limits stay recorded as non-blocking: a link-order test dependency, HEAD read errors treated as an empty repository, and no fault-injection test between the two folder creations.
<!-- SECTION:FINAL_SUMMARY:END -->
