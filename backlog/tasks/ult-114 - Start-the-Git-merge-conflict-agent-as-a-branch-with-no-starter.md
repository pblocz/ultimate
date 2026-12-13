---
id: ULT-114
title: Start the Git merge-conflict agent as a branch with no starter
status: To implement
assignee: []
created_date: '2026-12-13T17:37:24Z'
updated_date: '2026-12-13T19:12:31Z'
labels:
  - git
  - coding-workflow
milestone: m-1
dependencies: []
priority: medium
type: feature
ordinal: 140000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Create a task for me to have the git extension merge conflict agents starting as proper branches. I think when they were created, they were created as side chats, as as just conversations with their own work tree, but now we have the capability of creating unparented branches. So we should use that."

What the code does now: `mergeRepo` in `extensions/project-git/sync.ts` starts the agent on a conflict with `subagents.createChild`, `owner: { kind: 'ownerless' }`, `label: 'chat'`, then `workspaces.create` for its worktree. That conversation is not a lineage branch: it has no `lineage.branch` document, no row in the project tree, no lander, and no landing mark. ULT-29 criterion 7 records this shape.

The capability the user names is ULT-64.2: `startBranch` in `extensions/coding-workflow/start.ts` starts a branch with no `starter`, written as a branch of the project's root, and it needs no standing coordinator.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `startBranch` takes `isolated: true` and refuses when no worktree can be made: it rejects with `Worktree isolation is not available` and creates no conversation. Check: one fast test in `extensions/coding-workflow/test/` with no isolation provider: the call rejects with that text, and no new conversation exists.
- [ ] #2 `startBranch` starts a branch of the project's root, with the given title and with the conversation that the `coding-workflow.branch-starter` point names as its starter. Check: one fast test in `extensions/coding-workflow/test/` over the extension harness: the new conversation holds a `lineage.branch` document that names the project root, its title is the given one, and its starter record names that conversation.
- [ ] #3 A `startBranch` call without the new arguments behaves as today: it forks the named conversation or the project root, sends its text as the first input and returns the new id. Check: one fast test in `extensions/coding-workflow/test/` that runs the action with a starter and without one, written before the change and unchanged by it.
- [ ] #4 `merge` checks the offered tips and returns the merge prompt, the title and the folder, and creates no conversation. Check: one fast test in `extensions/project-git/test/sync.test.ts` with a host that provides neither subagents nor workspaces: the values match the offer, the prompt holds the Git details, and no conversation is created.
- [ ] #5 `merge` refuses a changed branch name, upstream or tips with `The Git refs changed. Run Sync again.` Check: one fast test in `extensions/project-git/test/sync.test.ts` with a changed name and unchanged tips, and with changed tips and unchanged names.
- [ ] #6 The dialog's Start a branch sends the start only after the check resolves, with the merge prompt, the title, the folder and `isolated: true`, and no `starter`, and opens the branch it returns. Check: one fast web test in `extensions/project-git/test/web/chip.test.ts`: the check is held pending, no start is sent until it resolves, the start carries those values, and the returned id opens.
- [ ] #7 A refusal from the check or from the start keeps the ask open with its reason and switches no conversation. Check: one fast web test with each refusal.
- [ ] #8 A second click on Start a branch while a call is pending sends nothing. Check: one fast web test that clicks the dialog's own button twice while the first call is pending.
- [ ] #9 The folder keeps the merge on the offered repository: the project root when it and the tracked folder share one Git directory, else the tracked folder. Check: one fast test in `extensions/project-git/test/sync.test.ts` with the same Git directory in both, and with different ones.
- [ ] #10 The documents state the new start path. Check: read `extensions/project-git/README.md` section "Sync and merge" and `extensions/coding-workflow/README.md`; the first says the dialog starts a branch through the coding workflow's start with a worktree, the second lists `title` and `isolated`.
- [ ] #11 The change passed a recorded code review. Check: the Review section in the task notes covers the tip to submit, and each P0 to P2 finding is fixed or has the user's decision.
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

A pull that does not fast-forward opens the Git dialog. **Start a branch** creates the merge conversation with `subagents.createChild`, then gives it a worktree with `workspaces.create`. The result is an ordinary chat: no `lineage.branch` document, no row in the project tree, no lander. It sits in the sidebar's Conversations list, and the dialog promises a branch that it does not start.

**Why:** "have the git extension merge conflict agents starting as proper branches ... now we have the capability of creating unparented branches. So we should use that." Success: the merge conversation is a branch of the project, like the ones the Branch pill starts.

### Outcome

**Start a branch** on a failed pull starts a branch of the project's root in place of the side chat it makes today. The branch works in a worktree of the tracked repository, and it takes the standing @ultimate conversation as its starter when one is bound.

### Approach

The Git dialog starts the branch from the browser through the same user-only `startBranch` action that the Backlog's Start branch dialog calls. `extensions/backlog/actions.tsx` imports `StartBranchAction` from `@ultimate/ext/coding-workflow/ui.tsx` and calls it with `api.action`; `extensions/project-git/web.tsx` does the same.

`merge` becomes a check. It keeps the offer's refs check and returns what the browser needs: the merge prompt, the title `<repository name> · merge <upstream>`, and the folder to start in. The dialog's Start a branch then calls `StartBranchAction` with the prompt, the folder, the title and `isolated: true`, and opens the branch it returns.

`startBranch` gains two optional arguments: `isolated` makes the start require a worktree, so it never falls back to the shared folder, and `title` names the branch. A call that gives neither behaves as today, so the Branch pill and the Backlog dialog do not change.

The folder is the tracked repository's folder, or the project root when the project root and the tracked folder share one Git directory. The project root is inside the tracked folder in a nested repository, such as this project's `/repo/src` inside `/repo`, and passing it then would isolate the wrong repository.

```mermaid
flowchart LR
  chip["Git chip: Start a branch"] --> check["project-git: merge check"]
  check -- "prompt, title, folder" --> page["project-git web: dialog"]
  page -- "startBranch, isolated: true" --> start["coding-workflow: startBranch action"]
  backlog["Backlog dialog"] --> start
  start --> fork["lineage: fork the project root"]
  start --> checkout["workspaces: worktree of the repository"]
```

Two consequences the user accepted: the durable rule of one merge branch for each pair of Git tips goes, and only the dialog's guard against a second click stays; the check and the start are two calls, so a refs change between them is not caught.

The worktree creation itself is the existing `branch-start` isolation path, which `extensions/workspaces/test/` proves. No fast test can prove it here without spawning Git, so the criteria prove that the dialog asks for a worktree and that the start refuses without one.

### Scope

**Size:** one branch, `extensions/coding-workflow` and `extensions/project-git`.

**Non-goals:**
- Do not refactor the other branch starts (the Branch pill, the Backlog dialog, the `branch` tool). That is a later task.
- Do not change how the Branch pill or the Backlog dialog start a branch.
- Do not change the dialog's text, the Sync button, the tracked repositories or the push rule.
- Do not change what the merge agent does in Git: fetch and merge the upstream, never rebase, resolve only the safe conflicts, ask the user about the rest, run the checks, land with `workspace submit`.
- Do not start a merge in the shared folder when the worktree cannot be made.
- Do not keep a durable record of started merges.

**Files:**
- `extensions/coding-workflow/refs.ts`: the two new arguments and their text.
- `extensions/coding-workflow/start.ts`: pass them on.
- `extensions/coding-workflow/test/`: the fast tests.
- `extensions/coding-workflow/README.md`: the arguments.
- `extensions/project-git/sync.ts`: the merge check.
- `extensions/project-git/refs.ts`: the merge action's result.
- `extensions/project-git/server.ts`: the merge action and its documents.
- `extensions/project-git/web.tsx`: the dialog's two calls.
- `extensions/project-git/test/sync.test.ts` and `extensions/project-git/test/web/chip.test.ts`: the tests.
- `extensions/project-git/README.md`: the "Sync and merge" section.

**Related tasks:**
- ULT-65 Record who started a branch, such as the user from the Branch pill or the Board: it later records starts that are not from the pill, which includes this one. No order between the two.

### Decisions

1. The merge conversation becomes a branch in place of a side chat. [user]
2. The Git dialog starts it through the existing user-only `startBranch` action from browser code, as the Backlog dialog does, not through a new service. [user]
3. The other branch starts are refactored later, in a task of their own; this one leaves them as they are. [user]
4. One merge branch for each pair of Git tips is dropped; only the dialog's guard against a second click stays. [user]
5. The check and the start are two calls, so a refs change between them is not caught. [user]

### Choices I made

- `merge` returns the prompt, the title and the folder rather than the Git facts, so the prompt is built once, on the server.
- `isolated` and `title` are optional, so the Branch pill and the Backlog dialog keep their calls and their behavior.
- The folder rule stays on the server, in `merge`, because it needs the project root and its Git directory.
- The new dependency is one browser import from `project-git` to `coding-workflow/ui.tsx`, the same import the Backlog has; `project-git` no longer needs `subagents` for the merge.
- A tracked folder that is a linked worktree of a listed repository is refused, because the start accepts only a folder inside the project or a listed folder. It works today, and this task does not keep that case.
- The architecture page is not changed: the start boundary and the pattern its callers use stay as they are.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #187003. The user said that the rejections recorded in ULT-29 ("a new start-branch API in `extensions/coding-workflow`", "a bare fork through `LineageApi.branch`") do not apply here: ULT-29 was written before a branch could start in any folder and without a parent (message 2065). The boundary where the Git extension reaches the branch start is therefore open, and refinement chose it without a question. Draft choice: `extensions/coding-workflow/api.ts` gains one branch-start service, and the action behind the Branch pill moves onto the same function, so the Git chip and the pill run one implementation. The alternative, `project-git` calling `LineageApi.branch` with the `branchFolder` and `configureCoordinator` helpers that coding-workflow already exports, writes the start order a second time and can drift from the pill.

Refinement in progress, #187003. Refinement review (subagent 188410) found five minor evidence gaps; all are fixed in the draft. (1) The criterion that the start makes a branch now runs the service over the extension harness, so it proves a real `lineage.branch` document and first input, not only a stand-in's arguments. (2) The refusal criterion drops "the lineage fork is not called": a fork that rolls back satisfies "no branch exists", so the check reads the branch state. (3) The dialog's failure line needs no criterion: `extensions/project-git/test/web/chip.test.ts` already proves that a rejected merge keeps the ask open with its reason. The new refusal criterion is the missing-service text. (4) The Branch pill's criterion gives the action the arguments the pill gives, with a starter and without one. (5) The one-branch-per-pair-of-tips criterion adds a retry after the request was recorded and a fresh sync for new tips.

Refinement in progress, #187003. The other review findings are settled. Answered by the code, so the draft changed: the Branch pill forks the conversation it names as `starter`, and only a call without one forks the project root (`extensions/coding-workflow/start.ts`), so the preserved-behavior criterion says both; a branch has no starter when @ultimate is not bound (`extensions/supercoordinator/server.ts`), so the Outcome says "when one is bound". No change, with the source: the refs check stays before the start, because `readRepo` and `tipsAt` against the offer cover the branch, the upstream and HEAD, and the created worktree takes its target and base from that checkout; the comparison of the created workspace goes, because the worktree is made inside the fork and cannot be undone. No change: a request record saved by the old shape cannot be reached, because a merge needs an in-memory offer that a restart drops, and a one-off migration gets no test. Settled without a user question, in the draft as choices: a checkout whose preparation fails after the fork is the normal branch state, where the branch keeps the error and its next tool call retries it (`extensions/workspaces/README.md`); and a project that opens in a subfolder of the tracked repository keeps working, because the start then gets the project root, which resolves to the same checkout, and `branchFolder` refuses a folder above the project root. Removed as too much: the single-function instruction, the document version and the `submitted` flag. Added to the Files list and to the documents criterion: `docs/architecture/conversations-and-branches.md`, because a second caller of the branch start changes a module boundary.

Refinement in progress, #187003. The user asked whether the server-side start already exists, so that the merge composes it and `coding-workflow` keeps no change. It exists: `LineageApi.branch` (`extensions/lineage/api.ts`) forks and schedules the prompt, and `extensions/coding-workflow/branch.ts` exports `branchFolder`, `coordinatorOf` and `configureCoordinator`, which `branchTool` and the `startBranch` action already compose. But composing them from `project-git` fails `pnpm check`: with a throwaway import of `@ultimate/ext/coding-workflow/branch.ts` in `extensions/project-git/`, `pnpm lint` reported `ultimate(api-only-imports): project-git imports coding-workflow/branch.ts at runtime; reach coding-workflow through its api.ts ...`. `host.invoke` is no way around it: it refuses user-only actions, and `startBranch` is one (`server/extensions.ts`). The throwaway file is deleted and the checkout is clean. So the draft returns to one service in `coding-workflow/api.ts`, with the action and the service on one start, which is the smallest change that passes the checks.

Refinement in progress, #187003. Second refinement review (subagent, same model) read the version that composed the exported helpers. Its findings, all resolved: (1) the branch-shape check now runs the extension harness with workspaces disabled, so it reads a real `lineage.branch` document, the title and the first input, instead of a stand-in's arguments. (2) The refusal check reads that no branch document exists after the call, not only the error. (3) The subfolder check reads the folder the start receives; one `cwd` flows to the fork and to the isolation inside the start, so the two cannot differ. (4) The retry check loses the in-process cache and keeps the record, so it proves the durable request record. (5) The import boundary blocks the helper composition, so the contract returns, with the lint output in the note above. (6) A record written before the change now carries no branch marker, so the merge starts a new branch instead of opening the old side chat. (7) The refs check stays before the start, and the created workspace is not compared, because the worktree is made inside the fork and cannot be undone; the pre-check covers the branch, the upstream and HEAD. (8) The start sends the first input itself, as the pill's start does, so the branch opens with it. (9) Lineage shortens a title past 60 characters for every branch; the merge keeps its title and accepts that rule. (10) The fork takes the coordinator's model and thinking; the Approach says so. Removed as too much: naming the refs helpers, and demanding the same helper names in both documents.

Refinement in progress, #187003. User decision, relayed from #189577 (message 2084): the draft with a new `coding-workflow.branch-start` service is not approved. The user's words: "Since this is something that is already being done, let's go with that for now and then we can revisit it later and refactor all of them." The pattern that is already being done is the Backlog's Start branch dialog: `extensions/backlog/actions.tsx` imports `StartBranchAction` from `@ultimate/ext/coding-workflow/ui.tsx` and calls it with `api.action` from browser code. The Git dialog is browser code too (`extensions/project-git/web.tsx`), so it uses the same action. The draft now: `project-git`'s `merge` becomes a check that returns the merge prompt, the title and the folder; the dialog's Start a branch calls `merge` and then `StartBranchAction` with the prompt, the folder, the title and `isolated: true`; `coding-workflow` only adds two optional arguments to the existing action, `isolated` (through `branchRequirement`) and `title` (through `LineageApi.branch`), with no new service and no new token. Accepted consequences that the draft states: the durable rule of one merge agent for each pair of Git tips goes, and only the dialog's guard against a second click stays; the check and the start are two calls, so a refs change between them is not caught. The refactor of all branch starts (the pill, the Backlog dialog, the `branch` tool and this one) is out of scope, and no task is filed for it without the user's approval.

Refinement in progress, #187003. Third refinement review (subagent, same model) read the browser-reuse draft. Findings and results: (1) the checks could pass without a successful start that combines the worktree, the root fork and the starter. Fixed: criterion 2 reads the stored branch, its title and the starter record that the `coding-workflow.branch-starter` point names; criterion 1 reads the worktree requirement; the worktree creation itself is the existing `branch-start` isolation path, which `extensions/workspaces/test/` proves, and a fast test cannot prove it without spawning Git. (2) The refusal check could pass with an ordinary conversation left behind. Fixed: criterion 1 reads that no conversation exists. (3) The stale-refs check could pass while the branch or upstream name comparison was dropped. Fixed: criterion 5 covers a changed name with unchanged tips and changed tips with unchanged names. (4) The dialog check must prove the order of the two calls. Fixed: criterion 6 holds the check pending and reads that no start is sent before it resolves, and that no `starter` is sent. (5) The dialog refusals and a repeated click need their own checks. Fixed: criteria 7 and 8, the repeat click through the dialog's own button. (6) Gap the reviewer answered, and it changes the folder rule: the project root must replace the tracked folder only when both are one Git directory. A tracked parent repository with the project inside a submodule has the project root inside the tracked folder but a different repository, and this project has exactly that pair (`/repo` and `/repo/src`). Fixed: criterion 9 and the Approach compare the Git directory. (7) Known limit recorded as a choice: a tracked folder that is a linked worktree of a listed repository is refused, because `branchFolder` accepts only a folder inside the project or a listed folder, while `workspaces` accepts it today. (8) Removed as too much: the internal `branchRequirement` call, and the exact fixtures and test counts.

Approved by the user on 2026-12-13 in #187003.

Rejected: a new `coding-workflow.branch-start` service that `project-git` calls, with the action moved onto one shared start: the user chose the browser pattern that the Backlog dialog already uses, and wants all the branch starts refactored later, outside this task.
Rejected: composing `coding-workflow`'s exported helpers (`branchFolder`, `coordinatorOf`, `configureCoordinator`) from `project-git`: `ultimate/api-only-imports` fails a runtime import of `coding-workflow/branch.ts` (`pnpm lint`, #187003).
Rejected: a bare fork through `LineageApi.branch` from `project-git`: it inherits @ultimate's instructions, records no starter and cannot ask the user, and the same import rule blocks the helpers that fix that.
Rejected: a message to the standing agent, which starts the branch with the `branch` tool: ULT-29 rejected it, because the extension starts the branch itself.

Refinement review: three reviews ran with `openai-codex/gpt-6.2-sol`, one for each shape the draft took, and the approved draft applies the third. Findings and results:
- A successful start was not read from stored state: fixed in criterion 2, which reads the branch document, its title and its starter record. The worktree itself is the existing `branch-start` isolation path, proven in `extensions/workspaces/test/`; no fast test can prove it here without spawning Git.
- The refusal check could pass with an ordinary conversation left behind: fixed in criterion 1, which reads that no conversation exists.
- The stale-refs check could pass with the name comparison dropped: fixed in criterion 5, which covers a changed name and changed tips.
- The dialog check did not prove the order of the two calls: fixed in criterion 6, which holds the check pending.
- The dialog refusals and a repeated click had no check: fixed in criteria 7 and 8, the repeat click through the dialog's own button.
- The project root could replace the wrong repository: answered by the code, and it changed the folder rule, because this project tracks the parent `/repo` while the project opens in the submodule `/repo/src`. Fixed in criterion 9 and the Approach, which compare the Git directory.
- A tracked folder that is a linked worktree of a listed repository: settled as a stated limit in the choices, because the start accepts only a folder inside the project or a listed folder.
- Removed as too much: the internal requirement call, the exact fixtures and the test counts.
<!-- SECTION:NOTES:END -->
