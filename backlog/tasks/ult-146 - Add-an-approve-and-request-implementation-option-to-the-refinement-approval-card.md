---
id: ULT-146
title: >-
  Add an approve-and-request-implementation option to the refinement approval
  card
status: Done
assignee: []
created_date: '2026-12-17T01:27:43Z'
updated_date: '2026-12-17T12:14:39Z'
labels:
  - ledger
  - workflow
milestone: m-6
dependencies: []
priority: medium
type: feature
ordinal: 179000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
User's words: "we added a approve and implement here option on refinement, I want another one that is approve and request implementation that start the implementation branch or sends a message to the supercoordinator to start it"

The refinement approval card today offers `Approve` and `Approve and implement here`. This idea adds an option that records the approval, starts the implementation branch, or sends a message to the supercoordinator to start it.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The refinement approval card offers a fourth option, `Approve and request implementation`, after `Approve and implement here` and before `Change`, and describes its two paths. Check: read `extensions/backlog/skills/refine-task/SKILL.md` Step 7; the option list has four entries and the new option states that it records the approval, starts the implementation branch when this branch can, and asks its starter otherwise.
- [x] #2 On `Approve and request implementation`, the refinement skill writes the plan, criteria and notes with the status `To implement`, as for **Approve**. Check: read `extensions/backlog/skills/refine-task/SKILL.md` Step 8 and `references/ledger-write.md`; both state that write for the option.
- [x] #3 The refinement skill chooses the implementation branch's folder from the task's Files list and the project's instructions: the folder whose repository holds the files the task changes, or the folder that contains them when the work spans repositories. It passes the folder as `path` to the `branch` tool and names it in the request to its starter. Check: read `extensions/backlog/skills/refine-task/SKILL.md` Step 8 and `references/ledger-write.md`; both state the folder choice and both places that carry it.
- [x] #4 On `Approve and request implementation`, the refinement skill starts the implementation branch with the `branch` tool when it is offered: the prompt `Start work on ledger task ULT-n.` and `settings: {task: 'ULT-n'}`. It reports the new branch and concludes. When the `branch` tool is not offered or the call fails, the skill concludes with a message to its starter that asks it to start the implementation branch with the `branch` tool, `settings: {task: 'ULT-n'}` and the chosen folder, and names the task ID; the branch does not retry. Check: read Step 8 of `extensions/backlog/skills/refine-task/SKILL.md` and `references/ledger-write.md`; both state the start and the request to the starter.
- [x] #5 The Backlog README states the option, the `To implement` write, the folder choice and both paths: the branch starts the implementation branch with `settings: {task}` and the folder when it can, and asks its starter otherwise. Check: read the refinement sections of `extensions/backlog/README.md`; they hold these statements.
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

The refinement approval card offers `Approve` and `Approve and implement here`. With `Approve`, the refinement branch records the approval and concludes. The implementation branch starts later, from the Backlog board or through @ultimate. The card has no option that records the approval and requests the implementation branch.

**Why:** "we added a approve and implement here option on refinement, I want another one that is approve and request implementation that start the implementation branch or sends a message to the supercoordinator to start it". Success: the approval card offers `Approve and request implementation`. On the click, the refinement branch records the approval and starts the implementation branch when it can; when it cannot, it asks its starter to start it.

### Outcome

The `refine-task` skill and the Backlog README offer a fourth option on the refinement approval card, `Approve and request implementation`. It records the approval and starts the implementation branch in the folder the work belongs to, when the branch can. Otherwise, it asks the branch's starter to start it.

### Approach

The approval card and its options are text in `extensions/backlog/skills/refine-task/SKILL.md` Step 7. The change adds the option and the behavior in that skill and in the README that documents it:

- **Step 7.** The option list has four entries: `Approve`, `Approve and implement here`, `Approve and request implementation` and `Change`. The new option states that it records the approval, starts an implementation branch for the task when this branch can, and asks this branch's starter to start it when this branch cannot.
- **The ledger write.** For this option, Step 8 and `references/ledger-write.md` write the plan, criteria and notes with the status `To implement`, as **Approve** does. That status makes the branch setting `{task}` select the implementation kind, and the start moves the task to `In progress`.
- **The folder.** The refinement branch chooses the implementation branch's folder from the task's Files list and the project's instructions: the folder whose repository holds the files the task changes. When the task changes files in more than one repository, it chooses the folder of the repository that contains the others. It passes that folder as `path` to the `branch` tool, and names it in the message to its starter. In this installation, a task that changes only Ultimate source uses `/repo/src`; a task that includes parent-repo files, such as context files, general documentation or data, uses `/repo`.
- **The start.** Step 8 tells the branch to start the implementation branch with the `branch` tool when it is offered: the chosen folder as `path`, the prompt `Start work on ledger task ULT-n.` and `settings: {task: 'ULT-n'}`, as the board's **Start branch** sends. It then reports the new branch and concludes. If the `branch` tool is not offered or the call fails, the branch concludes with a message to its starter. The message asks the starter to start the implementation branch with the `branch` tool, `settings: {task: 'ULT-n'}` and the chosen folder, and names the task ID. The branch does not retry.
- **The Backlog README.** It describes the option, its two paths, the `To implement` write, the folder choice and the start with `settings: {task}`.

### Scope

**Size:** documentation only, one branch. Changes in `extensions/backlog/` on `/repo/src`.

**Milestone:** m-6 Conversation improvements.

**Non-goals:**
- Do not change any code, tool, agent definition or branch start. In particular, do not load the `branch` tool for coordinator branches, and do not change the branch folder default.
- Do not change the `Approve` or `Approve and implement here` options.
- Do not change the `ledger` skill.
- Do not change the landing audit, the close after landing, or the Backlog board.

**Files:**
- `extensions/backlog/skills/refine-task/`: the fourth option, and the write, folder choice, start and request to the starter for it.
- `extensions/backlog/README.md`: the option, the folder choice, the branch start and the request to the starter.

### Decisions

1. How does `Approve and request implementation` start the implementation branch? The refinement branch starts it itself when it can. If it cannot, it asks its starter for it. [user, messages 2659 and 2666]
2. The option's label is `Approve and request implementation`, next to the other options on the approval card. [user]
3. Which folder does the implementation branch work in? The refinement branch decides from the task's Files list: `/repo/src` for built-in changes only, and the parent repository `/repo` when the work includes parent-repo context files or general documentation. [user, message 2670]
4. What does the task change? Documentation only: the `refine-task` skill and the Backlog README. The user rejected changes to the coordinator definition and the branch tool [message 2668], and changes to the `ledger` skill [messages 2672 and 2676]. Rejected: a dedicated `backlog` tool action, because `settings: {task}` already links the task [user, message 2664].

### Choices I made

- The ledger write for the option uses `To implement`, as **Approve** does. The branch setting needs that status to select the implementation kind, and the task is correct if the start does not happen.
- The start uses the board's text `Start work on ledger task ULT-n.` and `settings: {task: 'ULT-n'}`, so the implementation branch has the same first input as a board start.
- The skill states the folder rule in generic terms and points to the project's instructions for the folder names, as the built-in skills state rules in generic terms.
- The skill tells the branch to start the branch when the `branch` tool is offered, and to ask its starter when the tool is not offered or the call fails. The skill does not depend on the tools a branch has today.
- The fallback is the conclusion message to the starter; the branch does not retry.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #270686. Decision [user, message 2659]: the refinement branch starts the implementation branch itself when it can; if it cannot, it asks its starter for it. The user gave this as a free-text answer after the two mechanisms were shown: (a) the branch asks its starter to start the branch, or (b) the branch starts the branch itself.

Facts checked in the code: the approval card and its options are text in `extensions/backlog/skills/refine-task/SKILL.md` Step 7, not code. `conclude {text, wake: true}` (`extensions/lineage/conclude.ts`) wakes the recorded starter (`Started.by`) and sends nothing when the branch has no starter. `LineageApi.start` (`extensions/lineage/api.ts`, `extensions/lineage/server.ts`) is the one start; the `branch` tool forks the caller, and the user action `startBranch` forks the named starter else conversation 1 and asks the `lineage.branch-starter` point for the starter. The `backlog` tool's `implement {id}` action (`extensions/backlog/server.ts`) is the same-branch path. `parseBranchTask` accepts `To implement` and yields `kind: 'implementation'`; the `start-task` reactor moves the task to `In progress` after the forked branch's `coding-workflow.branch-started` event. The board's Start branch dialog sends `Start work on ledger task ULT-n.` with `settings: {task: id}` and no `starter`.

Refinement in progress, #270686. Decision [user, message 2659]: the refinement branch starts the implementation branch itself when it can; if it cannot, it asks its starter for it. Decision [user, message 2666]: the behavior goes in the skill; the coordinator definition as it is today does not constrain the design. User rejected a dedicated `backlog` tool action [message 2664]: the branch settings `{task}` already link the task and move it to `In progress`, and the start belongs to starting a branch.

Fact checked in the code and in this branch's own tools: a coordinator branch is not offered the deferred `branch` tool today. `configureCoordinator` (`extensions/lineage/branch.ts`) loads only `conclude` for a branch, and `definitionAgent` loads a deferred tool only when the definition names it; the `coordinator` definition names none. `branch-work` says: "If `branch` is not offered, do not try to start one." The `branch` tool forks its caller, records the caller as the new branch's starter, and uses the project root as the folder unless `path` is given (`branchTool`, `branchFolder`).

Draft fix [agent, message 2670 context, not a user decision]: `extensions/lineage/agents/coordinator.md` loads `branch` (`deferredTools: [branch]`); `branchTool` uses the caller branch's folder when `path` is omitted; the `refine-task` skill starts the branch with the prompt `Start work on ledger task ULT-n.` and `settings: {task: 'ULT-n'}` after the `To implement` approval write, and concludes with a request to its starter when the tool is not offered or the call fails.

Refinement in progress, #270686. Independent refinement review (`refinement-review`, no blocking findings) and its results:
- Evidence gap, minor: the branch-`branch`-call with `settings: {task}` on a `To implement` task has no fast test; the prior criteria only checked skill text. Fixed: added a criterion for one fast test in `extensions/backlog/test/` over lineage and backlog, a preserved-behavior check that passes on the base revision.
- Evidence gap, minor: the offered-tools check was vague. Fixed: the criterion names the branch conversation's agent offered tools list.
- Evidence gap, minor: the review criterion is a process step. No change: the `refine-task` skill requires the review criterion word for word for a task that changes source, and the landing audit checks it.
- Documentation gap, the user's attention: the rule that a branch starts another only on a user's card, and that the new branch's starter is the calling branch, was in no design page. Fixed: added `docs/architecture/conversations-and-branches.md` to the Files list with a criterion in its `How a branch starts` section.
- Documentation gap: the lineage README folder paragraph says "without it, the project root" and would become false. Fixed: the README criterion names the `Where a branch runs` section and the coordinator text.
- Gap, the user's attention: who receives the landing, conclusion and user-input notes of the implementation branch. Fixed in the draft: the Approach and Choices state that they go to the refinement branch (its starter), and questions still post to @ultimate. The starter stays the caller of `branch`; the user declined to choose the starter in message 2666.
- Gap, the user's attention: which branches get the `branch` tool. Fixed: a Choice states that every coordinator branch loads `branch`, and `branch-work` limits its use to a user's card request.
- Gap, minor: the success conclusion could read as a request to the starter. Fixed: the success criterion and the skill say the success report is not a request; the @ultimate rule applies to the fallback request.
- Gap, minor: the fork source is the refinement branch. No change: the reviewer settled it; the branch model context resets as for any branch, and the effect on the starter is stated.
- Answered: concluding the refinement branch stops no new branch; user and project `coordinator.md` overlays add to `deferredTools` and keep `branch`. Recorded, no change.
- Too much: Approach internals (`configureCoordinator`, the branch document). Fixed: the Approach now states the behavior and the names other files depend on.
- Too much: criteria 1 to 3 overlap. No change: each covers one behavior (the option, the write and start, the fallback).
- Too much: the review criterion. No change: required by the `refine-task` skill for a source change.

Refinement in progress, #270686. Correction [user, message 2668]: the task is documentation only. The user rejected the earlier draft fixes in `extensions/lineage/agents/coordinator.md` and `extensions/lineage/branch.ts`, and the design page change. The behavior is documented in the skills: the refinement branch starts the implementation branch itself when it can, and asks its starter when it cannot. The draft keeps only the `refine-task` skill, `references/ledger-write.md`, the `ledger` skill and the Backlog README. The earlier draft fixes and the independent review findings about code, the coordinator definition, the folder and the architecture page no longer apply. This replaces the draft fix in the note before the review note.

Refinement in progress, #270686. Decision [user, message 2670]: when the implementation branch starts, the refinement branch decides the folder or repository it starts in. The folder follows the task's Files list and the project instructions: if the work is only in built-in (`/repo/src`) changes, the branch starts in `/repo/src`; if it includes context files or general documentation from the parent repository, the branch starts in the parent repository (`/repo`), which holds `/repo/src`. The refinement passes that folder as `path` to the `branch` tool and names it in the request to its starter. This stays documentation only; the generic skill rule points to the project instructions for the folder names. Draft fix [agent, not a user decision]: Step 8 and `references/ledger-write.md` add the folder choice; the ledger skill and the Backlog README name it.

Refinement in progress, #270686. Correction [user, messages 2672 and 2676]: remove `extensions/backlog/skills/ledger/SKILL.md` from the Files list. The `ledger` skill is about how the ledger works and must not repeat or couple the branch refinement and implementation options. The draft changes the `refine-task` skill (Step 7, Step 8 and `references/ledger-write.md`) and the Backlog README only; the README documents the `refine-task` skill that the extension ships and is kept unless the user removes it. Criteria for the `ledger` skill are removed; the README criterion now covers the option, the write, the folder choice and both paths.

Approved by the user on 2026-12-17 in #270686.

Rejected: the branch always asks its starter to start the implementation branch: the user wants the branch to start it itself when it can, and to ask its starter only when it cannot (message 2659).
Rejected: a dedicated `backlog` tool action to start the implementation branch: `settings: {task}` already links the task and moves it to `In progress`, and the start belongs to the `branch` tool (message 2664).
Rejected: changes to the coordinator definition, the `branch` tool, the branch folder default and the design page: the task is documentation only (message 2668).
Rejected: a change to the `ledger` skill: the ledger skill is about how the ledger works and must not repeat the branch refinement and implementation options (messages 2672 and 2676).
Rejected: keeping the supercoordinator as the implementation branch's starter as an explicit rule: the user declined to choose the starter (message 2666); the skill starts the branch with the `branch` tool.

Refinement review report shown with the approved draft: Independent review skipped. The change is small: documentation text in one extension, and the behavior is settled by the user's decisions. The earlier review covered the withdrawn code draft; its findings about the coordinator definition, the folder default, the architecture page and the fast tests no longer apply.

Documentation check: The behavior, including the folder choice, is documented in the `refine-task` skill and the Backlog README, each in the Files list with a criterion. The folder names and the repository rule stay in the project instructions. The change adds no code, so no design or architecture page becomes false.

Implementation evidence, #274705, commit 7f8f6607b3e1c742f4d2809f4128566dd1904413:
- Criterion 1 (fourth option on the approval card): extensions/backlog/skills/refine-task/SKILL.md Step 7 lists four options, Approve, Approve and implement here, Approve and request implementation, and Change. The new option states that it records the plan, criteria and review report, moves the task to To implement, starts an implementation branch for the task when this branch can, and asks this branch's starter to start it when this branch cannot.
- Criterion 2 (To implement write): SKILL.md Step 8 and references/ledger-write.md both state that for Approve and request implementation the skill writes the plan, criteria and notes with status To implement, as Approve does. ledger-write.md lists the option in its status bullet.
- Criterion 3 (folder choice): SKILL.md Step 8 and references/ledger-write.md both state the choice from the task's Files list and the project's instructions (the folder whose repository holds the files the task changes, or the folder that contains them when the work spans repositories), passing it as path to the branch tool and naming the chosen folder in the request to the starter.
- Criterion 4 (start or request to starter): SKILL.md Step 8 and references/ledger-write.md both state that the skill starts the implementation branch with the branch tool when it is offered, with the prompt 'Start work on ledger task ULT-n.' and settings {task: 'ULT-n'}, reports the new branch and concludes. When the branch tool is not offered or the call fails, the skill concludes with a message to its starter that asks it to start the implementation branch with the branch tool, settings {task: 'ULT-n'} and the chosen folder, names the task ID, and does not retry.
- Criterion 5 (Backlog README): the 'Refining an idea into a task' section of extensions/backlog/README.md states the option, the To implement write, the folder choice, and both paths, the branch tool start with settings {task} and the chosen folder, and the request to the starter otherwise.

Checks: documentation only. The diff changes 3 files with 8 insertions and 2 deletions. No test asserts the skill text (searching test/, extensions/ and docs/ for refine-task finds only unrelated uses). Targeted code check and tests: not run, no source file changed.
Mutation: not run, no source file changed.
Review: not run, the branch changes no source file.
Divergence: None.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-17T12:09:36Z

---

Landing audit #274856 checked 7f8f660: passed.
- Criterion 1: met. SKILL.md Step 7 of commit 7f8f660 asks with four options: Approve, Approve and implement here, Approve and request implementation, Change. The new option records the plan, criteria and review report, moves the task to To implement, starts an implementation branch when this branch can, and asks this branch's starter when it cannot.
- Criterion 2: met. SKILL.md Step 8 states the write of plan, criteria and notes with the status To implement for Approve and request implementation, as Approve does. references/ledger-write.md adds the option to its To implement status bullet and repeats the write in its own bullet.
- Criterion 3: met. Step 8 of SKILL.md and references/ledger-write.md both choose the folder from the task's Files list and the project instructions, pass it as path to the branch tool, and name it in the message to the starter.
- Criterion 4: met. Step 8 and references/ledger-write.md both state the start with the branch tool, the prompt Start work on ledger task ULT-n. and settings {task: 'ULT-n'}, the report and conclude, and the fallback message to the starter that names the task ID and the folder with no retry.
- Criterion 5: met. The 'Refining an idea into a task' section of extensions/backlog/README.md holds a new paragraph with the option, the To implement write, the folder choice, the branch tool start with path and settings {task}, and the request to the starter.
- Criterion 6 (not in the task): met. git diff --name-only ulti-agent-main...7f8f660 lists only three Markdown files, so no source file changed. The task notes hold 'Review: not run, the branch changes no source file.'

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as a311027474f16be3e85f0a727079133423428d3b on ulti-agent-main (#24069), 2 commits.

The branch adds a fourth refinement approval option, Approve and request implementation. The refine-task skill Step 7 lists the option, and Step 8 plus references/ledger-write.md write the task with status To implement, choose the implementation branch folder from the task's Files list and the project instructions, and then either start the branch with the branch tool or ask the starter to start it. The Backlog README states the option, the write, the folder choice and both paths. The change is documentation only: three Markdown files changed, no source file changed, and no tests or mutation check were needed.
<!-- SECTION:FINAL_SUMMARY:END -->
