---
id: ULT-70
title: Add an attachment action to the backlog tool for task images
status: To refine
assignee: []
created_date: '2026-12-08T21:32:05Z'
updated_date: '2026-12-14T00:19:07Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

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
<!-- SECTION:NOTES:END -->
